using System.Numerics;
using Dalamud.Game.Chat;
using Dalamud.Game.ClientState.Objects.SubKinds;
using Dalamud.Game.Command;
using Dalamud.Game.Gui.Toast;
using Dalamud.Game.Text;
using Dalamud.Game.Text.SeStringHandling;
using Dalamud.Game.Text.SeStringHandling.Payloads;
using Dalamud.Bindings.ImGui;
using Dalamud.Interface.Utility;
using Dalamud.Interface.Utility.Raii;
using Dalamud.Interface.Windowing;
using Dalamud.Plugin;
using Dalamud.Plugin.Services;
using FFXIVClientStructs.FFXIV.Client.System.String;
using FFXIVClientStructs.FFXIV.Client.UI;
using FFXIVClientStructs.FFXIV.Client.UI.Info;
using KosDraw;

namespace StripDeathroll14;

public sealed class Plugin : IDalamudPlugin
{
    private const string CommandName = "/sdr";

    // What the game's own sanitiser may keep; a free-text line it would change is dropped, never sent altered.
    private const AllowedEntities TextEntities = AllowedEntities.UppercaseLetters | AllowedEntities.LowercaseLetters |
        AllowedEntities.Numbers | AllowedEntities.SpecialCharacters | AllowedEntities.CharacterList |
        AllowedEntities.OtherCharacters | AllowedEntities.Payloads | AllowedEntities.Unknown9 | AllowedEntities.CJK;

    private readonly IDalamudPluginInterface pluginInterface;
    private readonly ICommandManager commandManager;
    private readonly IChatGui chatGui;
    private readonly IClientState clientState;
    private readonly IPlayerState playerState;
    private readonly IFramework framework;
    private readonly IPartyList partyList;
    private readonly ITargetManager targetManager;
    private readonly IObjectTable objects;
    private readonly IGameGui gameGui;
    private readonly IToastGui toastGui;
    private readonly KosOverlay overlay;
    private readonly WorldMarkers markers = new();
    private readonly List<(Player Player, Vector3 At)> seen = []; // filled on the framework thread, drawn in Draw
    private readonly Dictionary<Player, Vector3> spots = []; // rings placed by hand; both threads are the main thread
    private readonly ReminderClock reminder = new();
    private readonly HashSet<string> nudged = []; // who the last reminder was for, and when: their circles ripple briefly
    private long nudgeAt = long.MinValue;

    /// <summary>How long a reminder's ripple on the player's circle (window and world) runs.</summary>
    public const float NudgeSeconds = 1.6f;
    private readonly WindowSystem windowSystem = new("StripDeathroll14");
    private readonly MainWindow window;
    private readonly Outbox outbox = new();
    private const int RollRepeatMs = 10_000;
    private (int, Phase, int?) lastRollKey;
    private long lastRollAt;

    public Configuration Config { get; }
    public DeathrollGame Game { get; } = new();

    /// <summary>The call logic (what each event posts, Auto-post, the wrong-roll call, the alert); pure, so it is tested.</summary>
    public GameHost Host { get; }

    /// <summary>Lines waiting for the host's Post press: everything with Auto-post off, the held kinds with it on.</summary>
    public List<string> Proposed => Host.Proposed;

    public string? LastAlert => Host.LastAlert;
    public int Queued => outbox.Count;
    public int RemindersSent => reminder.Sent;
    public int? ReminderSecondsLeft => reminder.SecondsLeft(Environment.TickCount64);

    /// <summary>Where the next reminder goes: the reminder channel for a wait's first, Echo after that (or always, with Only remind me).</summary>
    public string NextReminderTo => Config.ReminderOnlyMe || !reminder.NextGoesToChat ? "Echo" : ReminderPrefix;

    public string ReminderPrefix => Lines.CallPrefix(Config.ReminderCallChannel, Config.Venue, InAlliance);

    /// <summary>Session only: holds the reminder clock (and its countdown) until resumed.</summary>
    public bool ReminderPaused
    {
        get => reminder.Paused;
        set { if (value) reminder.Pause(Environment.TickCount64); else reminder.Resume(Environment.TickCount64); }
    }

    /// <summary>Session only: dummy players, and every post goes to Echo instead of chat.</summary>
    public bool DebugMode { get; private set; }

    public Plugin(
        IDalamudPluginInterface pluginInterface,
        ICommandManager commandManager,
        IChatGui chatGui,
        IClientState clientState,
        IPlayerState playerState,
        IFramework framework,
        IPartyList partyList,
        ITargetManager targetManager,
        IObjectTable objects,
        IGameGui gameGui,
        IToastGui toastGui,
        IPluginLog log)
    {
        this.pluginInterface = pluginInterface;
        this.commandManager = commandManager;
        this.chatGui = chatGui;
        this.clientState = clientState;
        this.playerState = playerState;
        this.framework = framework;
        this.partyList = partyList;
        this.targetManager = targetManager;
        this.objects = objects;
        this.gameGui = gameGui;
        this.toastGui = toastGui;
        overlay = new KosOverlay(pluginInterface.UiBuilder, log); // the GPU path is created lazily, only if switched on

        Config = pluginInterface.GetPluginConfig() as Configuration ?? new Configuration();
        Config.Normalize();
        Host = new GameHost(Game,
            () => new HostSettings(Config.AutoPost, Config.HeldFromAutoPost, Config.Messages, Config.Venue, Config.CallChannel, InAlliance),
            Enqueue,
            text => chatGui.Print(new XivChatEntry { Type = XivChatType.Echo, Message = $"[Deathroll] {text}" }));

        KosLib.Kos.Mono = pluginInterface.UiBuilder.MonoFontHandle; // section tags; Dalamud owns the handle
        window = new MainWindow(this);
        windowSystem.AddWindow(window);

        pluginInterface.UiBuilder.Draw += OnDraw;
        pluginInterface.UiBuilder.OpenMainUi += window.Toggle;
        pluginInterface.UiBuilder.OpenConfigUi += window.Toggle;
        chatGui.ChatMessage += OnChatMessage;
        clientState.Logout += OnLogout;
        clientState.TerritoryChanged += OnTerritoryChanged;
        framework.Update += OnUpdate;

        commandManager.AddHandler(CommandName, new CommandInfo((_, args) =>
        {
            if (args.Trim().Equals("roll", StringComparison.OrdinalIgnoreCase)) RollForMe();
            else window.Toggle();
        })
        {
            HelpMessage = "Open the Strip Deathroll window. /sdr roll makes your correct roll (for a hotbar macro).",
        });
    }

    public void Dispose()
    {
        commandManager.RemoveHandler(CommandName);
        framework.Update -= OnUpdate;
        clientState.Logout -= OnLogout;
        clientState.TerritoryChanged -= OnTerritoryChanged;
        chatGui.ChatMessage -= OnChatMessage;
        pluginInterface.UiBuilder.OpenConfigUi -= window.Toggle;
        pluginInterface.UiBuilder.OpenMainUi -= window.Toggle;
        pluginInterface.UiBuilder.Draw -= OnDraw;
        windowSystem.RemoveAllWindows();
        overlay.Dispose();
        KosLib.Kos.Mono = null; // not disposed: the handle is Dalamud's
    }

    public void SaveConfig() => pluginInterface.SavePluginConfig(Config);

    public string MyName => playerState.CharacterName;
    public bool InAlliance => partyList.IsAlliance;
    public string RollCommand(int? n) => Lines.RollCommand(Config.Venue, InAlliance, n);
    public string CallPrefix => Lines.CallPrefix(Config.CallChannel, Config.Venue, InAlliance);

    // ---- host actions (all from button presses) ----

    public void StartRound() => Host.StartRound();

    /// <summary>A clean slate: the game reset, plus the window's leftovers from the last one (alert, unposted lines, roll guard).</summary>
    public void NewGame()
    {
        Host.NewGame();
        lastRollKey = default;
        lastRollAt = 0;
    }

    /// <summary>Empties the player list (and their hand-placed rings); the round in play stops.</summary>
    public void ClearPlayers()
    {
        Host.ClearPlayers();
        spots.Clear();
    }

    /// <summary>Takes a player off the list (and their placed ring); the call follows if the game moved.</summary>
    public void RemovePlayer(Player p)
    {
        Host.RemovePlayer(p);
        spots.Remove(p);
    }

    public bool EditRoll(int index, int value, int? max) => Host.EditRoll(index, value, max);
    public bool DeleteRoll(int index) => Host.DeleteRoll(index);
    public string AddRoll(Player p, int value, int? max) => Host.AddRoll(p, value, max);
    public void Pick(Player target, Piece piece) => Host.Pick(target, piece);
    public void AcceptPending() => Host.AcceptPending();
    public void AskForReroll() => Host.AskForReroll();
    public void CallCurrent() => Host.CallCurrent();

    /// <summary>Your roll right now: a fresh /random for the opening or when you start the turns, else the previous roll; null when it is not your roll.</summary>
    public string? MyRoll => Game.Find(MyName) is { Out: false } me &&
        (Game.Phase == Phase.Opening && me.Opening is null || Game.Phase == Phase.Turns && Game.Current == me)
            ? RollCommand(Game.Phase == Phase.Opening ? null : Game.Limit)
            : null;

    /// <summary>Sends your roll once per game state; a second press within 10 s of the same state is refused, never queued.</summary>
    public void RollForMe()
    {
        if (MyRoll is not { } cmd) { Alert("It is not your roll."); return; }
        var key = (Game.Round, Game.Phase, Game.Limit);
        var now = Environment.TickCount64;
        if (key == lastRollKey && now - lastRollAt < RollRepeatMs) return;
        lastRollKey = key;
        lastRollAt = now;
        if (!outbox.Add(null, cmd, false)) Alert($"Not sent (already waiting, or too much queued): {cmd}");
    }

    public void PostProposed() => Host.PostProposed();

    public void PostText(string text)
    {
        foreach (var line in Lines.TextLines(text)) Enqueue(Lines.TextPrefix(Config.TextChannel), line);
    }

    public int AddGroup()
    {
        var names = new List<string>();
        foreach (var m in partyList) names.Add(m.Name.TextValue);
        for (var i = 0; i < 20; i++)
        {
            var addr = partyList.GetAllianceMemberAddress(i);
            if (addr != 0 && partyList.CreateAllianceMemberReference(addr) is { } m) names.Add(m.Name.TextValue);
        }

        AddCrossWorldParty(names);
        if (names.Count == 0 && MyName.Length > 0) names.Add(MyName);
        return names.Count(n => Game.Add(n)); // Add validates each name and skips duplicates
    }

    /// <summary>Adds you (the logged-in character); returns a note for the window.</summary>
    public string AddMe()
    {
        var name = MyName;
        if (name.Length == 0) return "Not logged in.";
        return Game.Add(name) ? $"Added {name}." : $"{name} is already listed.";
    }

    /// <summary>Adds your current in-game target; returns a note for the window.</summary>
    public string AddTarget()
    {
        if (targetManager.Target is not IPlayerCharacter pc) return "Target a player first.";
        var name = pc.Name.TextValue;
        return Game.Add(name) ? $"Added {name}." : $"{name} is already listed.";
    }

    public void SetDebugMode(bool on)
    {
        DebugMode = on;
        if (on) return;
        foreach (var d in Game.Players.Where(p => p.IsDummy).ToList()) spots.Remove(d);
        Host.RemoveDummies(); // dummies never reach a real game; the call follows if one was up
    }

    /// <summary>Debug mode: rolls for a dummy as if it came from chat. one = force a 1 to end the round.</summary>
    public void SimulateRoll(Player dummy, bool one)
    {
        if (!DebugMode || !dummy.IsDummy) return;
        int? max = Game.Phase == Phase.Opening ? null : Game.Limit;
        var value = one ? 1 : Random.Shared.Next(0, (max ?? DeathrollGame.OpeningMax) + 1);
        chatGui.Print(new XivChatEntry { Type = XivChatType.Echo, Message = $"[Deathroll debug] {dummy.Name} rolls {value} (out of {max ?? DeathrollGame.OpeningMax})" });
        Host.Receive(dummy, value, max);
    }

    // A cross-world party is not in IPartyList; read the local group from the cross-realm proxy (read-only).
    private static unsafe void AddCrossWorldParty(List<string> names)
    {
        if (!InfoProxyCrossRealm.IsCrossRealmParty()) return;
        var count = InfoProxyCrossRealm.GetPartyMemberCount();
        for (uint i = 0; i < count; i++)
        {
            var m = InfoProxyCrossRealm.GetGroupMember(i);
            if (m != null) names.Add(m->NameString);
        }
    }

    // ---- chat and tick ----

    // Every posted line is host-worded now (templates, rules, ad), so each one gets the game-sanitiser check before sending.
    private void Enqueue(string prefix, string line)
    {
        if (DebugMode)
        {
            chatGui.Print(new XivChatEntry { Type = XivChatType.Echo, Message = $"[Deathroll debug, not sent] {prefix} {line}" });
            return;
        }

        if (!Lines.IsSendable(line)) Alert($"Not sent (too long, starts with /, or has a line break): {line}");
        else if (!outbox.Add(prefix, line, true)) Alert($"Not sent (already waiting, or {Outbox.MaxWaiting} lines queued): {line}");
    }

    private void Alert(string text) => Host.Alert(text);

    private void OnChatMessage(IHandleableChatMessage message)
    {
        ParsedRoll? roll;
        string? name;
        if (message.LogKind == XivChatType.RandomNumber)
        {
            roll = Rolls.ParseRandom(message.Message.TextValue);
            name = roll is null ? null : roll.Value.Name is null ? MyName : PlayerName(message.Message) ?? roll.Value.Name;
        }
        else if (message.LogKind == XivChatType.Party || message.LogKind == XivChatType.CrossParty || message.LogKind == XivChatType.Alliance)
        {
            roll = Rolls.ParseDice(message.Message.TextValue);
            name = roll is null ? null : PlayerName(message.Sender) ?? message.Sender.TextValue;
        }
        else
        {
            return;
        }

        if (roll is not { } r || name is null) return;
        Host.ReceiveChat(Game.Find(name), r.Value, r.Max, message.LogKind == XivChatType.RandomNumber);
    }

    private void Remind()
    {
        var names = Game.Waiting.Select(p => p.Name).ToList();
        if (names.Count == 0) return;
        var opening = Game.Phase == Phase.Opening;
        var line = Lines.Reminder(names, RollCommand(opening ? null : Game.Limit), opening, Config.Messages);
        // A wait's first reminder goes to the reminder channel (and the host gets a toast); the same wait's further ones,
        // 10 s apart, go to the host's Echo only. Every one ripples the waiting players' circles.
        var first = reminder.LastWentToChat;
        if (Config.ReminderOnlyMe || !first) chatGui.Print(new XivChatEntry { Type = XivChatType.Echo, Message = $"[Deathroll] {line}" });
        else Enqueue(ReminderPrefix, line);
        if (first) toastGui.ShowNormal(Lines.WaitingOn(names), new ToastOptions { Position = ToastPosition.Top });
        var now = Environment.TickCount64;
        nudged.Clear();
        nudged.UnionWith(names);
        nudgeAt = now;
        markers.Nudge(names, now / 1000.0);
    }

    /// <summary>
    /// 0 to 1 through the ripple on this player's circle from the last reminder, or null: none running, or they are no
    /// longer awaited (they rolled, or the host entered their roll).
    /// </summary>
    public float? Nudge(Player p)
    {
        var t = (Environment.TickCount64 - nudgeAt) / 1000f / NudgeSeconds;
        if (t is < 0 or >= 1 || !nudged.Contains(p.Name) || !Game.Waiting.Contains(p)) return null;
        return t;
    }

    private static string? PlayerName(SeString s) => s.Payloads.OfType<PlayerPayload>().FirstOrDefault()?.PlayerName;

    private void OnLogout(int type, int code)
    {
        outbox.Clear();
        Host.Proposed.Clear();
        ResetRings();
    }

    private void OnTerritoryChanged(uint _) => ResetRings(); // placed spots belong to the zone they were placed in

    /// <summary>Session only: a drag handle sits in each ring, while the main window is open.</summary>
    public bool MovingRings { get; set; }
    public bool AnyRingPlaced => spots.Count > 0;
    public void ResetRings() => spots.Clear();

    /// <summary>Dalamud's Reduce motion setting: still marks and still KosLib controls while it is on.</summary>
    public bool ReduceMotion => pluginInterface.UiBuilder.ShouldUseReducedMotion;

    private void OnDraw()
    {
        KosLib.MaterialKos.Motion = !ReduceMotion;
        windowSystem.Draw();
        if (!Config.WorldMarkers || seen.Count == 0)
        {
            markers.Skip(Game);
            return;
        }
        overlay.UseGpu = Config.WorldMarkersGpu;
        overlay.Draw(s => markers.Build(s, Game, seen, Environment.TickCount64 / 1000.0, Config.WorldMarkersMotion && !ReduceMotion, Config.BeamOpacity / 100f));
        if (MovingRings && window.IsOpen) DrawRingHandles();
    }

    /// <summary>
    /// A small handle window in the middle of each ring: drag it to put the ring on the ground under the mouse,
    /// right-click it to let the ring follow its player again. Only the handles take the mouse; the rest reaches the game.
    /// </summary>
    private void DrawRingHandles()
    {
        var r = 14 * ImGuiHelpers.GlobalScale;
        const ImGuiWindowFlags flags = ImGuiWindowFlags.NoDecoration | ImGuiWindowFlags.NoBackground | ImGuiWindowFlags.NoSavedSettings |
            ImGuiWindowFlags.NoMove | ImGuiWindowFlags.NoFocusOnAppearing | ImGuiWindowFlags.NoNav | ImGuiWindowFlags.NoDocking;
        using var pad = ImRaii.PushStyle(ImGuiStyleVar.WindowPadding, Vector2.Zero);
        using var min = ImRaii.PushStyle(ImGuiStyleVar.WindowMinSize, Vector2.One);
        foreach (var (p, at) in seen)
        {
            if (p.Out || !gameGui.WorldToScreen(at, out var px)) continue;
            ImGui.SetNextWindowPos(px - new Vector2(r));
            ImGui.SetNextWindowSize(new Vector2(2 * r));
            try
            {
                if (!ImGui.Begin($"##sdr-ring-{p.Name}", flags)) continue;
                ImGui.InvisibleButton("##drag", new Vector2(2 * r));
                var held = ImGui.IsItemActive();
                if (held || ImGui.IsItemHovered())
                {
                    ImGui.SetMouseCursor(ImGuiMouseCursor.ResizeAll);
                    if (!held) ImGui.SetTooltip($"{p.Name}: drag to move this ring{(spots.ContainsKey(p) ? "; right-click to follow the player again" : "")}.");
                }
                if (held && ImGui.IsMouseDragging(ImGuiMouseButton.Left) && gameGui.ScreenToWorld(ImGui.GetMousePos(), out var ground))
                    spots[p] = ground;
                if (ImGui.IsItemClicked(ImGuiMouseButton.Right)) spots.Remove(p);
                var draw = ImGui.GetWindowDrawList();
                draw.AddCircleFilled(px, r * 0.7f, 0x60000000);
                draw.AddCircle(px, r * 0.7f, held ? 0xFF6AC5FF : 0xFFFFFFFF, 0, 2 * ImGuiHelpers.GlobalScale);
            }
            finally
            {
                ImGui.End(); // Begin needs its End even when it returns false
            }
        }
    }

    /// <summary>One line for the settings: how many players the marks found, and the GPU path's state.</summary>
    public string WorldStatus
    {
        get
        {
            var line = $"{seen.Count} of {Game.Active.Count()} players found nearby.";
            if (Config.WorldMarkersGpu) line += $" GPU parts on: {overlay.GpuFeatures}.";
            return overlay.LastFault is { } f ? $"{line}\nLast GPU fault: {f}" : line;
        }
    }

    /// <summary>Where each listed player's ring goes: a spot placed by hand, else where they stand. Debug-mode dummies stand in a ring 4 m round you.</summary>
    private void FindPlayers()
    {
        seen.Clear();
        if (!Config.WorldMarkers || Game.Players.Count == 0 || objects.LocalPlayer is not { } me) return;
        var dummies = Game.Players.Count(p => p.IsDummy);
        var d = 0;
        foreach (var p in Game.Players)
        {
            if (p.IsDummy && !DebugMode) continue;
            if (spots.TryGetValue(p, out var spot)) seen.Add((p, spot)); // a placed ring shows even when its player is away
            if (!p.IsDummy) continue;
            var a = MathF.Tau * d++ / dummies; // counted for placed dummies too, so the others keep their places
            if (!spots.ContainsKey(p)) seen.Add((p, me.Position + new Vector3(MathF.Sin(a), 0, MathF.Cos(a)) * 4));
        }

        // One pass over the nearby players, each name read once. Exact names: the list holds plain "Forename Surname".
        // shortcut: two same-named players from different worlds nearby get one ring; match on world too if that matters.
        foreach (var o in objects.PlayerObjects)
        {
            var name = o.Name.TextValue;
            foreach (var p in Game.Players)
                if (!p.IsDummy && name.Equals(p.Name, StringComparison.OrdinalIgnoreCase) && !seen.Exists(s => s.Player == p))
                    seen.Add((p, o.Position));
        }
    }

    private void OnUpdate(IFramework _)
    {
        if (!clientState.IsLoggedIn) { seen.Clear(); return; }
        FindPlayers();
        var now = Environment.TickCount64;

        // Driven by the game state alone: an unposted call in the Post list must not hold reminders back mid-game.
        var waitKey = Config.ReminderEnabled ? Game.WaitingKey : null;
        if (reminder.Due(waitKey, now, Config.ReminderSeconds * 1000)) Remind();

        if (outbox.Take(now, Outbox.Gap(Random.Shared, Config.SendMinSeconds, Config.SendMaxSeconds)) is not { } next) return;
        var (prefix, text, freeText) = next;

        if (freeText && !IsClean(text))
        {
            Alert($"Not sent (the game would change some characters): {text}");
            return;
        }

        Send(prefix is null ? text : $"{prefix} {text}");
    }

    // Only plugin-composed text reaches here: a roll command, or a line checked by Lines.IsSendable behind a fixed prefix.
    private static unsafe bool Send(string text)
    {
        var ui = UIModule.Instance();
        if (ui == null) return false;
        var utf8 = Utf8String.FromString(text);
        ui->ProcessChatBoxEntry(utf8);
        utf8->Dtor(true);
        return true;
    }

    private static unsafe bool IsClean(string text)
    {
        var utf8 = Utf8String.FromString(text);
        utf8->SanitizeString(TextEntities);
        var clean = utf8->ToString() == text;
        utf8->Dtor(true);
        return clean;
    }
}
