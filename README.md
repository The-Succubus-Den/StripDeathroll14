# StripDeathroll14

<img src="images/icon.png" width="96">

A host helper for Strip Deathroll at FFXIV venues: it keeps the turn order, calls each player to roll, catches wrong rolls, and tracks pieces and round history.

`/sdr` · Dalamud API 15 · .NET 10

> **No support will be provided. This software is to be used as is, without warranty of any kind.**

## Screenshots

These images are **mock-ups** (HTML rendered to PNG). They are not real in-game captures and do not show the actual FFXIV client UI.

| | |
| --- | --- |
| ![Setup mock-up](docs/screenshots/01-setup-venue-players.png) | **Setup** — Game tab with the Venue dropdown open (*Private room (yell)* / *Public (party/alliance)*) and four players seated round the circle, *Start round* ready. |
| ![Your turn mock-up](docs/screenshots/02-turns-roll-for-me.png) | **Your turn** — Public venue: the highest opening `/dice party` roll started, *Roll for me* shows `/dice party 412`, the reminder counts down with *Pause* next to it, and the call waits for *Post*. |
| ![Wrong roll mock-up](docs/screenshots/03-wrong-roll-alert.png) | **Wrong roll** — a bare `/random` when `/random 532` was due: a red callout in the window that says what became of the reroll call (here Auto-post sent it), the same `[Deathroll]` line in Echo, and *Accept 57* / *Ask for reroll*. |
| ![Who strips mock-up](docs/screenshots/04-who-strips.png) | **Who strips?** — a 69 wins the round; the winner picks a player (themselves included) and one chip per piece still worn, then *Confirm*. |
| ![History mock-up](docs/screenshots/05-history.png) | **History** — *Export CSV* and *Clear history*, a row to add a missed roll, the tally over every game, then *Game 2* in play (round 3's rolls with edit and delete buttons, earlier rounds closed under their result) and the finished *Game 1* closed. |
| ![Messages mock-up](docs/screenshots/06-rules-and-ad.png) | **Messages** — scrolled past the rules and ad texts (posted line by line to Say, in the chat) to the game lines: the *Placeholders* section open with all eight `{keys}`, and each line with its keys, a filled-in example and *Default* (the *Call* line reworded). |
| ![Settings and world markers mock-up](docs/screenshots/07-settings-world-markers.png) | **Settings** — Reminder (channel, quiet time, the toast and the 10 s Echo follow-ups), World markers with *Pillar opacity*, Window (frosted glass) and Debug; beside it an illustrated stand-in for the rings and pillars of light KosDraw draws in the game world. |
| ![Auto-post and reminders mock-up](docs/screenshots/08-auto-post-reminders.png) | **Auto-post and reminders** — Auto-post on with *Strip* unticked (*5 of 6 lines*): the win and the next call went out, the strip line waits for *Post*. The player up has not rolled: the first reminder went to chat with a *Waiting on* toast (illustrated) and the later ones to Echo, and their seat ripples. |

## Mock-up video

A short **mock-up** walkthrough (not real gameplay) cross-fades through setup, your turn, a wrong-roll alert, *Who strips?*, Auto-post with its line checklist and a reminder, the History tab, the Settings tab with a world-marker stand-in and the Messages tab with its placeholders, with bottom captions. The gold **Mock-up** label stays visible for the whole clip.

- [mockup-walkthrough.mp4](docs/videos/mockup-walkthrough.mp4) (H.264, 1280×720, ~15 s)
- [mockup-walkthrough.gif](docs/videos/mockup-walkthrough.gif) (preview)

## What it does

- **Private or Public** — a dropdown. Private room: calls go to `/y` and players roll `/random N`. Public: calls go to `/p` (or `/a` when you are in an alliance) and players roll `/dice party N` / `/dice alliance N`, so the rolls stay in the group. Group-chat rolls require host confirmation in either mode.
- **Calls in** — where your calls and results go: *Venue default* (as above), Say, Yell, Party or Alliance. Alliance is always `/a`, which the game only accepts while you are in an alliance; the window warns when you are not.
- **Player list** — add everyone in your party or alliance (cross-world parties included) with one button, add yourself with *Add me*, add the player you have targeted with *Add target*, or type names in as `Forename Surname`. Their order *is* the turn order and the plugin never reorders it. *Clear players* (Ctrl+click) empties the list; a round in play stops. Someone removed (or cleared) and listed again in the same game comes back as they left: the pieces they lost stay lost and their wins stay counted, so an out player stays out.
- **Circle** — the Game tab seats the players round a circle, in turn order clockwise from the top: the player to roll is green with a pulsing ring, a green arrow points to whoever is up after them, the opener/starter is yellow, out players are dimmed, and each seat shows the pieces still worn as dots and the last roll. Drag a seat onto another to move that player there (the others shift round); right-click a seat to move it one place, remove it (hold Ctrl) or, in debug mode, roll for a dummy. Removing whoever is up passes the turn to the next player, to the same number, and calls them; removing the last player still owing an opening roll starts the turns; removing the round's winner before the pick, or leaving fewer than two, stops the round and drops its unposted lines. Once the game is over it stays over, whoever is removed.
- **Opening roll (round 1)** — *Start round* proposes "everyone roll /random". When every active player has rolled, the highest is highlighted in yellow and goes first with a fresh `/random`; the turn then goes clockwise from them. The player next to roll is highlighted in green. Each seat shows the player's most recent roll in any round (hover the seat for the round and note). A tie for first goes to whoever sits first counting clockwise from the top and is flagged, so you can restart the round for a roll-off.
- **Turn calls** — it proposes `Name, roll /random` for the starter, then `Name, roll /random N`, where N is the previous player's roll, round the circle. *Rewind to previous call* posts the last call again (no rolls change); it works only while the turns are on (never to the winner of a round waiting for its pick) and is hidden once the game is over. Restarting a later round proposes the starter's fresh call in place of any older one.
- **Alerts** — a roll with the wrong number (`out of 999` when 532 was expected), a roll out of turn, a second opening roll, or a non-bare opening roll prints a `[Deathroll]` line in Echo and shows in red in the window. A wrong number also proposes one call to that player naming the right roll (`Name, that was out of 999 - please roll /random 532`), once per turn: a second wrong roll in the same turn only alerts. Fixing a roll, or adding, removing or moving a player, does not make it a new turn (nor, in the opening, another player's wrong roll in between); the turn moving on, a restart or a new round does. A wrong-number roll in the turns waits for you: *Accept* counts it anyway, *Ask for reroll* sends them that wrong-roll call in the call channel straight away, even with Auto-post off (and even if the automatic one already went). The alert says what became of that call: it went to chat, it waits for *Post*, or it was discarded unposted (it is not proposed again that turn; *Ask for reroll* sends one). In the opening each player's reroll call waits beside the others and the round-start line instead of replacing them. A waiting reroll call is taken back out once the player no longer owes it (they rolled right, the roll was settled or deleted, the turn moved, or they left), and reworded if an edit changed the roll due. Fixing a roll or a player list change that leaves the turn as it was keeps the alert; a wrong roll still waiting after a fix is alerted again, without a new call. The alert clears once the roll is settled, and every alert clears when the next round or a new game starts.
- **Round end** — a 0, 1, 69 or 666 wins the round (`/random` rolls from 0). The window asks *Who strips?* from the active players, the winner included, and which piece comes off: top, bottom or shoes, from what they still wear. At no pieces they are out. The next round has no opening roll: it resumes with the next active player clockwise from the winner, who rolls a fresh `/random` and is called at once (shown as *started*). *Restart round* restarts the round in play under the same round number, dropping its rolls: in round 1 everyone rolls to open again; from round 2 the player next to the previous winner starts again with a fresh `/random` (if the winner has left, the player who sat next to them). One player left is game over.
- **History** — one section per game (*Game 1*, *Game 2*, …; the game in play open, earlier ones closed with their round count and top winner), and inside it one section per round, newest first, headed by the winner, winning roll, who stripped, which piece and what is left; inside, every roll of that round with who rolled, the number, the range and what became of it (opening, counted, out of turn, wrong number, accepted, winning roll). Wins per player are in each seat's tooltip. *Export CSV* saves every game to a file you choose (one line per roll, plus each round's result: game, round, player, roll, out of, note, who stripped, piece, pieces left). A **Tally** at the top totals every game in the history per player: games played, games won (last one standing), rounds won, pieces lost and times out; *New game* keeps it running. *Clear history* (Ctrl+click) deletes the past games and the tally, and this game's rounds too once the game is over (or nobody listed has played in it, which also puts the round number back to 0) — while the game is going its results are where the players' pieces come from, so they stay; numbering then starts again at Game 1.
- **Fixing rolls** — once a round has started (*Edit rolls* on the Game tab opens it), the History tab lets you change a roll of the round in play (number and range), delete one (Ctrl+click), or add a roll the plugin missed for any active player. After a change the round is worked out again from its start over its rolls in order, with your accepts and any players added, removed or moved during the round redone at the point you made them, so the turn, the number to roll and a win follow the fix; a roll that no longer counts (after the win) stays listed so a second fix can bring it back. If the turn moved, the new call or win line is proposed. Earlier rounds cannot be changed.
- **New game** — Ctrl+click for a clean slate: everyone back to 3 pieces, round 1 again, alerts and unposted lines cleared. The game so far moves to the History tab as *Game N*. The players stay.
- **Reminder** — off by default. When on, after a set quiet time (15–120 s, default 30) it posts `Reminder: Name, it's your turn - roll /random N`, or names everyone still missing an opening roll, **once** in the reminder channel (Venue default, Say, Yell, Party or Alliance), shows you the game's own toast at the top of the screen (`Waiting on Name`, or everyone still missing an opening roll) and ripples that player's circle in the window and their ring in the world. After that, the same wait's reminders go to your own Echo only, **every 10 s** with the same ripple and no limit, until the player rolls or you enter their roll yourself. When the next player is up (or the next opening roll comes in) their first reminder goes to the channel again. The Game tab counts down the seconds to the next one and shows where it goes, whether or not the call itself was posted, at any point in the game. Not while a wrong roll is waiting for you to *Accept* it or for the reroll, *Ask for reroll* included. A fix or a player list change that leaves the turn as it was is the same wait, so its first reminder never goes to chat twice (nor after a wrong roll that was deleted). **Pause** next to the countdown holds the timer, through turn changes too, until you press *Resume* (this session only). **Only remind me** prints the reminder to your own Echo and sends nothing (the toast and ripples still show). With *Reduce motion* on in Dalamud, or the markers' motion off, the ripple is a still ring that fades.
- **Debug mode** — for trying it out alone in game. *Add dummy* adds stand-in players (Dummy Alpha to Dummy Xray, up to 24); right-click a dummy's seat for *Roll for this dummy* or *Make this dummy roll a 1*, which roll for it through the same path as a chat roll. While it is on, every call, result, reminder and rules/ad line prints to Echo instead of chat; *Roll for me* still really rolls. It lasts for the session, and turning it off removes the dummies the same way as removing a player by hand (a dummy who was up passes the turn on, with its call).
- **Messages** — the rules and ad, two saved texts (*Default* restores the shipped wording) posted one chat line per text line (up to 10) to Say, Yell or Party; and the wording of every game line the plugin posts (round start, call, win, strip, out, game over, both reminders and the wrong-roll call). Words in `{braces}` such as `{name}` and `{roll}` are filled in (a *Placeholders* section lists all eight, `{name}` `{names}` `{roll}` `{number}` `{max}` `{round}` `{piece}` `{left}`, with what fills each; each line names the ones it uses, and hovering them explains them), each line shows a filled-in example (red if it could not be sent), and a blank line uses the default.
- **Roll for me** — when it is your roll, one press (or `/sdr roll` from a hotbar macro) sends the right command: a fresh `/random` for the opening roll or when you start the turns, otherwise `/random N` to the previous roll (`/dice party|alliance` in Public). The button shows the command it will send; a second press for the same turn within 10 s is ignored, so a double press never rolls twice.

### What it is not meant to do

- **It does not roll for anyone but you,** and it rolls for you only when you press *Roll for me* or run `/sdr roll`.
- **It does not post on its own unless you turn on Auto-post.** By default every call and result waits in the window for *Post*; with Auto-post on you can still hold back chosen kinds of line (see Settings). A newer call replaces one you have not posted, but the lines of one event stay together: after a pick, the win (if not posted yet, without its "who strips?"), who lost what, and the next call or game-over line wait as one batch.
- **It does not choose who strips or what comes off.** That is the winner's call; you pick both in the window.
- **It does not handle bets or gil.**

## How it works

Rolls are read from chat (`IChatGui.ChatMessage`, nothing is hidden). Game `RandomNumber` lines are accepted automatically. `/dice`-shaped Party, Cross-world Party and Alliance text is unverified: the Game tab shows it for the host to check and explicitly confirm or discard before it changes the game. Players can type identical text, so confirmation is a host decision, not proof of authenticity. Up to 24 unverified rolls can wait; extra ones must be entered manually through History. Only listed players can be considered.

Everything posted goes through one queue, sent with `UIModule.ProcessChatBoxEntry` (no hooks, no signatures of its own), one at a time, a random 2 to 5 s apart: you set the lower and upper limit with *between lines* next to Auto-post (default 2-4 s), and each gap is picked at random between them, to the millisecond. Only while logged in. Roll commands, calls, reminders and rules/ad lines all share it, so they can never be sent closer together; at most 12 lines can wait, and a line that is already waiting is not queued again. Every posted line is checked to be one line, under 400 bytes and not a command, and, since you can word every one of them, run through the game's own text sanitiser and dropped, never altered, if it would change it. Player names are validated before they are used in a line.

## Commands

| Command | Effect |
| --- | --- |
| `/sdr` | Open or close the window. |
| `/sdr roll` | Make your correct roll now (same as *Roll for me*); otherwise a `[Deathroll] It is not your roll.` alert in Echo and the window. |

## Settings

- **Venue** — Private room (yell) or Public (party/alliance).
- **Calls in** — Venue default, Say, Yell, Party or Alliance.
- **Auto-post** — off by default; on posts calls and results as they happen. The button next to it (*All lines* / *N of 6 lines*) picks which lines it sends: round start, call, win, strip (and strip-out), game over, wrong roll. An unticked line waits in the window for *Post* instead; the ticked ones still go, so unticking one kind never holds back another (untick *Strip* and, after a pick, the strip line waits while the next call goes). A win you hold back is yours to announce: once the pick is made it is not caught up in front of the strip line. Reminders have their own switch; *Ask for reroll* always sends.
- **Messages** — the rules and ad texts and the channel they go to (Say, Yell, Party), and the game lines' wording.
- **Reminder** (Settings tab) — on/off (off by default), seconds of quiet before a wait's first reminder (15–120; the rest are 10 s apart), the channel for each wait's first reminder (Venue default, Say, Yell, Party or Alliance; saved Say/Party choices carry over), or only to your own Echo.
- **Look** — the window uses MaterialKos (Material 3 colours) with night-blue surfaces, crimson and gold, and rounder windows and frames. It follows your Dalamud theme's light or dark choice and keeps its background transparency. **Frosted glass** (Settings → Window, off by default) blurs whatever is behind the window, the game and other windows, tinted night blue, using Dalamud's own blur; the window turns slightly see-through for it (at most 85% opaque) and gets no blur while dragged out of the game window. There is no other style setting while this look is being tested.
- **World markers** (Settings tab, on by default) — rings under the listed players in the game world, drawn by [KosDraw](https://github.com/priestkos/KosDraw) in the same colours. A pillar of light rises from the ring of whoever is up (crimson, tall, with the number to roll), who is next (white), who started the turns (gold, short) and the round winner (gold, tall). **Pillar opacity** (0–100%, default 40%) sets how see-through the pillars are; 100% is the original brightness, 0% hides them and keeps the rings. A gold ring marks an owed opening roll, a thin ring everyone else, nothing once out. Players never stand in a perfect circle, so **Move the rings** puts a handle in each ring while the window is open: drag it to place the ring on the ground under the mouse, right-click to let it follow its player again (*Rings follow the players* resets them all; changing zone or logging out does too). A placed ring shows even when its player is away. **Animate the markers** (on by default) adds motion that says what just happened: a light circling the ring of whoever is up, a ripple from each roll (gold for a winning roll, grey for one that did not count) and a light running along an arch from the roller to the next player. Off, the marks stand still; they also stand still while Dalamud's **Reduce motion** setting is on. **ImGui** draws over everything; **GPU** uses KosDraw's Direct3D path, so rings fade behind scenery and stay off the game's UI, and any part that fails switches itself off and falls back to ImGui. In debug mode the dummy players stand in a ring round you.
- **Debug mode** (Settings tab) — session only, never saved. While it is on, the Settings tab also shows the KosLib gallery (every component in every preset).

## Build

Requires the .NET 10 SDK and the Dalamud dev distribution
(`%APPDATA%\XIVLauncher\addon\Hooks\dev`, or `DALAMUD_HOME`). The shared UI pieces come from the
[KosLib](https://github.com/priestkos/KosLib) submodule and the world markers from the
[KosDraw](https://github.com/priestkos/KosDraw) submodule, so clone with `git clone --recurse-submodules`
(or run `git submodule update --init` in an existing clone). Each hour the Library pins workflow moves both pins to
their library's latest `main` once the build and tests pass, or opens an issue if they don't.

```
dotnet build -c Debug      # load bin/Debug/StripDeathroll14.dll as a dev plugin
dotnet build -c Release    # zip in bin/Release/StripDeathroll14/latest.zip
```

## Install

Add `https://raw.githubusercontent.com/priestkos/PlogonYes/main/pluginmaster.json` under `/xlsettings` → Experimental → Custom Plugin Repositories, then install **StripDeathroll14** from `/xlplugins`.

## Install (dev plugin)

1. `/xlsettings` → Experimental → Dev Plugin Locations → add `bin\Debug\StripDeathroll14.dll`.
2. `/xlplugins` → Dev Tools → enable **StripDeathroll14**.
3. `/sdr` opens the window.

## Tests

`StripDeathroll14.Tests` (xUnit) compiles `Game.cs` with no Dalamud and covers the roll parsers, name matching (party-slot and cross-world glyphs), name validation, the highest opening roll starting without reordering the list, later rounds resuming after the winner (out players skipped), ties, the starter's fresh `/random`, wrong-number and out-of-turn rolls, the 0/1/69/666 endings, picking a piece (and the winner picking themselves), three pieces to out and game over, the per-round roll log and its notes, dummy players, the reminder's waiting list and clock (interval, reset on progress, follow-ups every 10 s with no limit, pause and resume, first reminder of a wait to chat and the rest to Echo), the wrong-roll call (once per turn, through edits and seat changes; once per player in the opening) and its line, the reminder-channel migration, removing and moving players mid-round, the posted lines and commands (and the host's own wording for them), the world markers' roles and motion cues (new rolls and the turn's hand-over, each reported once), restarting a round under the same number (round 1 reopens, later rounds go back to the player after the winner), editing, deleting and replaying a round's rolls (accepts kept, rolls after a win kept as void), clearing the players, games kept by New game and clearing them, the running tally across games, the CSV export (quoting and spreadsheet-formula guard), pinned enum numbers, and a 2,000-game random-play sweep that asserts every game finishes. It also compiles `Host.cs`, the call logic (what each event posts, Auto-post and the held kinds, the wrong-roll call, Ask for reroll, the alert), and drives it through 4,000 random hosted games of 250 steps (rolls right and wrong, missed rolls added, accepts, rerolls, picks, restarts, players added, removed, moved and cleared, dummies added and removed, roll edits and deletes, Post and Discard, Auto-post switched mid-game, New game and Clear history at any point), checking after every step that the game state is sound, that every player's pieces and wins match the game's results (players leaving and coming back included), that no player gets a second wrong-roll call in a turn, that the alert's word on that call is true, that listing or moving a player never moves the turn or its reminder wait, that Auto-post never sends a held kind, that every call it sends is for whoever is up with their roll, that nothing waiting for *Post* is stale, that the restart rule holds, and that re-running the round (an edit to the same number) lands exactly where live play did.

```
dotnet test StripDeathroll14.Tests    # 88 tests
```

## Limits

- **Not verified in game.** This description comes from the code and the offline tests, not from a live client.
- **English client only.** The roll regexes match the English messages, so on JP, DE or FR clients no roll is recognised and the game never moves on; nothing is posted wrongly.
- **Not verified in game:** the chat type a `/dice alliance` line arrives with, and alliance detection in a live alliance. Both come from reading Dalamud and other plugins' code. If either is wrong, those rolls are not read and the turn waits.
- **`/random` is visible to nearby players** in the /say radius. That is how the game works; Public mode asks for `/dice` so rolls stay in the group.
- **A `/dice` roll can be faked.** Group-chat text cannot be authenticated, so it no longer advances the game automatically. The host must check and confirm each candidate, or discard it; alternatively use the game system `/random` rolls. Confirmation does not itself prove the roll is genuine.
- **Only round 1 has an opening roll.** From round 2 the turn resumes with the player after the last winner; press *Start round* for an opening roll instead.
- **Session only.** Players and every game in the history are cleared by a plugin reload (export the CSV first to keep them); settings and the rules and ad texts are saved.
- **Add target needs a player targeted**, and only adds them; it reads the game's current target, nothing else.
- **Echo alerts need the Echo chat filter ticked** in your chat log tab; the alert also shows in the window.
- **The text check on every posted line uses the game's sanitiser with a guessed flag set** (letters, numbers, symbols, CJK). A line it would change is dropped with an alert, never sent altered.

## Layout

```
Game.cs            pure rules: players, opening, turns, endings, piece picks, history and roll log, reminder clock, parsers, lines
Plugin.cs          chat reading, the send queue, party, target and Add me import, reminders (toast, ripple), debug rolls
Host.cs            the call logic: what each event posts, Auto-post and held kinds, the wrong-roll call, Ask for reroll, the alert
MainWindow.cs      Game / History / Messages / Settings tabs
MainWindow.Circle.cs   the players' circle on the Game tab (seats, turn arrow, drag to reseat, seat menu)
MainWindow.Style.cs    phase label and colour for the status card
WorldMarkers.cs    the KosDraw rings, pillars of light and motion under the players
Configuration.cs   saved settings and texts
KosLib/            submodule: shared cards, section headers, toggles and presets (github.com/priestkos/KosLib), compiled in from KosLib/src
KosDraw/           submodule: world-space drawing, ImGui or Direct3D (github.com/priestkos/KosDraw)
StripDeathroll14.Tests/   xUnit tests over Game.cs and Host.cs
docs/              mock-up screenshots and walkthrough video
images/            icon.svg (source) and icon.png (manifest icon)
.github/workflows/ build.yml (build + tests on every push), release.yml (tests, build, release on main),
                   library-pins.yml (hourly submodule pins), mirror-to-org.yml (copies main to the organisation mirror),
                   org-release.yml (republishes releases; runs only in the mirror)
```
