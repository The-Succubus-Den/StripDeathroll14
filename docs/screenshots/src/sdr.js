// Builds the StripDeathroll14 mock-up scenes from the window code (MainWindow.cs, MainWindow.Circle.cs, Host.cs,
// WorldMarkers.cs). Every screenshot page and the walkthrough call SDR.mount(name, host) so both show the same thing.
// One table across the scenes: seats 1-4 = Wol Adventurer (you, the host), Wol Companion, Wol Wanderer, Wol Traveller.
// Game 2 is the game in play in scenes 02-05 and 08; Game 1 is the finished game the History tab keeps.
(() => {
  const C = {
    text: "#dde2f1", faint: "#bec6dc", button: "#653c39", frame: "#303540", primary: "#ffb3ad", tertiary: "#e8c08d",
    onSurface: "#dde2f1", outline: "#8891a5",
    // Dalamud ImGuiColors the window uses for meaning
    green: "#00cc22", yellow: "#ffff66", red: "#ff0000", blue: "#0099ff", grey: "#b3b3b3", orange: "#ffb500",
  };
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const ICON = {
    check: "\u2713", redo: "\u21bb", play: "\u25b6", pause: "\u275a\u275a", dice: "\u2684", horn: "\u25c4", broom: "\u2738", plus: "+",
    cross: "\u2316", users: "\u2687", user: "\u263a", userSlash: "\u2298", plane: "\u27a4", times: "\u2715", undo: "\u21b6",
    tasks: "\u2630", edit: "\u270e", pen: "\u270e", trash: "\u2716", export: "\u21e9",
  };

  const btn = (label, kind, icon, off) => `<span class="mb ${kind}${off ? " disabled" : ""}${label ? "" : " icon-only"}">${icon ? `<span class="ic">${ICON[icon]}</span>` : ""}${esc(label)}</span>`;
  const sw = (label, on, off) => `<span class="sw ${on ? "on" : "off"}${off ? " disabled" : ""}"><span class="track"><span class="thumb"></span></span>${esc(label)}</span>`;
  const chip = (label, on) => `<span class="chip${on ? " on" : ""}">${on ? "\u2713 " : ""}${esc(label)}</span>`;
  const combo = (value, label, w, popup) => `<span class="frame combo" style="width:${w}px">${esc(value)}</span>${label ? `<span>${esc(label)}</span>` : ""}${popup || ""}`;
  const check = (label, on) => `<div class="cb"><span class="box">${on ? "\u2714" : ""}</span>${esc(label)}</div>`;
  const dis = (s) => `<div class="t dis">${esc(s)}</div>`;
  const t = (s, cls) => `<div class="t${cls ? " " + cls : ""}">${esc(s)}</div>`;
  const row = (...xs) => `<div class="row">${xs.join("")}</div>`;
  const help = `<span class="help">(?)</span>`;
  const badge = (s, c) => `<span class="badge" style="background:${c}">${esc(s)}</span>`;
  const card = (edge, inner) => `<div class="card" style="--edge:${edge};border-color:${edge}73">${inner}</div>`;
  const callout = (s, c) => `<div class="kcallout" style="border-color:${c};color:${c}">${esc(s)}</div>`;
  const section = (title, num) => `<div class="sec"><span class="dia"></span>${num ? `<span class="num">${num}</span><span class="slash"> / </span>` : ""}<span class="title">${esc(title.toUpperCase())}</span><span class="rule"></span></div>`;
  const tabs = (on) => `<div class="tabs">${["Game", "History", "Messages", "Settings"].map((n) => `<span class="tab${n === on ? " on" : ""}">${n}</span>`).join("")}</div>`;
  const drag = (lo, hi, label) => `<span class="frame center" style="width:56px">${lo} s</span><span class="frame center" style="width:56px;margin-left:-4px">${hi} s</span><span>${label}</span>`;
  const slider = (v, min, max, w, label, fmt) => {
    const x = 2 + ((v - min) / (max - min)) * (w - 16); // grab position from the value and the code's range
    return `<span class="frame center" style="width:${w}px"><span class="grab" style="left:${x}px"></span><span>${fmt ? fmt(v) : v}</span></span><span>${esc(label)}</span>`;
  };
  const input = (value, hint, w) => `<span class="frame" style="width:${w}px${value !== "" ? "" : ";color:#bec6dcc7"}">${esc(value !== "" ? value : hint || "")}</span>`;
  const hdr = (open, s, indent) => `<div class="chdr"${indent ? ` style="margin-left:${indent}px"` : ""}><span class="arr">${open ? "\u25bc" : "\u25b6"}</span><span>${esc(s)}</span></div>`;

  // The window: 800 wide so the Game tab's button rows fit on one line (they do not wrap in the code). opts.scroll
  // shows the tab scrolled down by that many pixels (ImGui scrolls the tab bar with the content), with its scrollbar.
  const WIN = { top: 56, width: 800, height: 620 };
  const win = (tab, body, opts = {}) => {
    const w = opts.width || WIN.width, h = opts.height || WIN.height, top = opts.top || WIN.top;
    const inner = `${tabs(tab)}${body}`;
    const sb = opts.scroll ? `<div class="vscroll"><div class="grab"></div></div>` : ""; // sized in mount() from the content
    return `<div class="mk-window" style="top:${top}px;left:${1268 - w}px;width:${w}px;height:${h}px;${opts.style || ""}">` +
      `<div class="mk-title"><span class="tri">\u25bc</span><span>Strip Deathroll</span><span class="x">\u2715</span></div>` +
      `<div class="mk-body${opts.scroll ? " scrolled" : ""}"${opts.scroll ? ` data-scroll="${opts.scroll}"` : ""}><div class="mk-content">${inner}</div>${sb}</div></div>`;
  };

  const PLAYERS = ["Wol Adventurer", "Wol Companion", "Wol Wanderer", "Wol Traveller"];
  const KINDS = ["Round start", "Call (whose turn, what to roll)", "Win", "Strip, and strip-out", "Game over", "Wrong roll"];

  // MainWindow.cs DrawGame: Venue and Calls in, then Auto-post, its line-kinds button, the gap range and the hint.
  const venueRow = (venue, calls, popup) => row(combo(venue === "private" ? "Private room (yell)" : "Public (party/alliance)", "Venue", 200, popup), combo(calls, "Calls in", 150));
  const autoRow = (venue, auto, held = []) => {
    const sent = KINDS.length - held.length;
    return row(sw("Auto-post", auto), btn(sent === KINDS.length ? "All lines" : `${sent} of ${KINDS.length} lines`, "text", "tasks", !auto),
      drag(2, 4, "between lines"),
      `<span class="dis">${venue === "private" ? "Calls go to /y; players roll /random [N]." : "Calls go to /p; players roll /dice party [N]."}</span>`);
  };
  // The checklist the line-kinds button opens (DrawAutoPostKinds); held = the unticked kinds.
  const kindsPopup = (held) => `<div class="popup kinds" style="left:96px;top:24px;padding:6px 8px">` +
    dis("Auto-post sends the ticked lines; the others wait for Post.") + KINDS.map((k) => check(k, !held.includes(k))).join("") +
    dis("Reminders have their own switch in Settings. Ask for reroll always sends.") + `</div>`;
  // Start/Restart round, Roll for me, Rewind to previous call (not once the game is over), Edit rolls, New game.
  const actionRow = (phase, myRoll) => row(
    phase === "Setup" ? btn("Start round", "filled", "play") : btn("Restart round", "outlined", "redo", phase === "Pick" || phase === "GameOver"),
    btn(myRoll ? `Roll for me: ${myRoll}` : "Roll for me", "filled", "dice", !myRoll),
    phase === "GameOver" ? "" : btn("Rewind to previous call", "tonal", "horn", phase !== "Turns"),
    btn("Edit rolls", "text", "edit", !(phase === "Opening" || phase === "Turns" || phase === "Pick")),
    btn("New game", "text", "broom"));
  const status = (phase, color, text, extra) => card(color, row(badge(phase, color), `<span>${esc(text)}</span>`, ...(extra || [])));
  const reminder = (secs, to) => [`<span class="dis">Reminder in ${secs} s, to ${to}.</span>`, btn("Pause", "text", "pause")];
  const proposed = (prefix, lines) => card(C.blue, t(`To post in ${prefix}:`) + lines.map((l) => `<div class="t">\u2022  ${esc(l)}</div>`).join("") +
    row(btn("Post", "filled", "plane"), btn("Discard", "text", "times")));
  const addRow = (note, any = true) => row(input("", "Forename Surname", 180), btn("Add", "tonal", "plus"), btn("Add me", "tonal", "user"),
    btn("Add target", "tonal", "cross"), btn("Add party/alliance", "tonal", "users"), btn("Clear players", "text", "userSlash", !any)) +
    (note ? dis(note) : "") + dis("Clockwise from the top. Drag a seat to move it; right-click for more.");

  // ---- the circle (MainWindow.Circle.cs DrawCircle), drawn into an SVG once the space it gets is known ----
  const measure = (() => { const c = document.createElement("canvas").getContext("2d"); c.font = '13px "Segoe UI", system-ui, sans-serif'; return (s) => c.measureText(s).width; })();
  const circleSlot = (g) => `<div class="circle" data-g='${JSON.stringify(g).replace(/'/g, "&#39;")}'></div>`;

  function drawCircle(el) {
    const g = JSON.parse(el.dataset.g);
    const body = el.closest(".mk-body");
    const line = 17, W = el.getBoundingClientRect().width;
    const availY = body.getBoundingClientRect().bottom - 8 - el.getBoundingClientRect().top;
    const height = Math.max(240, Math.min(W, availY - 4));
    const n = g.players.length;
    const cx = W / 2, cy = height / 2;
    const labelW = Math.max(...g.players.map((p) => measure(p.name)));
    const node = Math.min(20, Math.max(11, 160 / n));
    const ring = Math.max(40, Math.min(W / 2 - labelW - node - 10, height / 2 - node - 2 * line - 8));
    const dir = (i, k = 0) => { const a = -Math.PI / 2 + 2 * Math.PI * (i + k) / n; return [Math.cos(a), Math.sin(a)]; };
    const seat = (i) => { const [x, y] = dir(i); return [cx + x * ring, cy + y * ring]; };
    const tri = (tip, d, size, col) => { const s = [-d[1] * size * 0.6, d[0] * size * 0.6]; const b = [tip[0] - d[0] * size, tip[1] - d[1] * size];
      return `<polygon points="${tip} ${b[0] + s[0]},${b[1] + s[1]} ${b[0] - s[0]},${b[1] - s[1]}" fill="${col}"/>`; };
    const txt = (x, y, s, col, anchor) => `<text x="${x}" y="${y}" fill="${col}" dominant-baseline="text-before-edge"${anchor ? ` text-anchor="${anchor}"` : ""}>${esc(s)}</text>`;
    const idx = (name) => g.players.findIndex((p) => p.name === name);
    const cur = idx(g.current), next = idx(g.next), starter = idx(g.starter);
    let svg = `<circle cx="${cx}" cy="${cy}" r="${ring}" fill="none" stroke="${C.faint}" stroke-width="1.5"/>`;
    for (let i = 0; i < n; i++) { const [x, y] = dir(i, 0.5); svg += tri([cx + x * ring, cy + y * ring], [-y, x], 5, C.faint); }
    if (cur >= 0 && next >= 0) {
      const a = seat(cur), b = seat(next), len = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
      const tip = [b[0] - d[0] * (node + 3), b[1] - d[1] * (node + 3)];
      svg += `<line x1="${a[0] + d[0] * (node + 3)}" y1="${a[1] + d[1] * (node + 3)}" x2="${tip[0]}" y2="${tip[1]}" stroke="${C.green}" stroke-width="2.5"/>` + tri(tip, d, 8, C.green);
    }
    g.players.forEach((p, i) => {
      const [x, y] = seat(i), isCur = i === cur, isStart = i === starter, out = p.lives === 0;
      if (isCur) svg += `<circle class="pulse" data-node="${node}" cx="${x}" cy="${y}" r="${node + 4}" fill="none" stroke="${C.green}" stroke-width="2"/>`;
      // DrawNudge: a reminder just went out for this player, two amber rings spread from the seat (shown at t = 0.35)
      if (g.nudge === p.name) for (let k = 0; k < 2; k++) {
        const u = (0.35 - k * 0.3) / 0.7;
        svg += `<circle class="nudge" data-node="${node}" data-k="${k}" cx="${x}" cy="${y}" r="${node + 3 + 16 * u}" fill="none" stroke="${C.orange}" stroke-opacity="${0.85 * (1 - u)}" stroke-width="2"/>`;
      }
      svg += `<circle cx="${x}" cy="${y}" r="${node}" fill="${out ? C.frame : isCur ? C.green : isStart ? C.yellow : C.button}"/>`;
      if (i === next) svg += `<circle cx="${x}" cy="${y}" r="${node}" fill="none" stroke="${C.green}" stroke-width="2"/>`;
      svg += txt(x, y - line / 2, i + 1, isCur || isStart ? "#000" : out ? C.faint : C.text, "middle");
      const [dx, dy] = dir(i), name = p.name, dot = 3, dotsW = out ? 0 : 3 * 3 * dot;
      const sub = out ? "out" : p.last != null ? String(p.last) : "";
      const w = Math.max(measure(name), dotsW + measure(sub));
      const ax = cx + dx * (ring + node + 6), ay = cy + dy * (ring + node + 6);
      const lx = dx > 0.3 ? ax : dx < -0.3 ? ax - w : ax - w / 2;
      const ly = dy < -0.3 ? ay - 2 * line : dy > 0.3 ? ay : ay - line;
      const col = out ? C.faint : isCur ? C.green : isStart ? C.yellow : C.text;
      svg += txt(lx, ly, name, col);
      if (!out) for (let k = 0; k < 3; k++) {
        const px = lx + dot + k * 3 * dot, py = ly + line * 1.5;
        svg += k < p.lives ? `<circle cx="${px}" cy="${py}" r="${dot}" fill="${col}"/>` : `<circle cx="${px}" cy="${py}" r="${dot}" fill="none" stroke="${C.faint}" stroke-width="1"/>`;
      }
      svg += txt(lx + dotsW, ly + line, sub, C.faint);
    });
    const mid = [[g.round > 0 ? `Round ${g.round}` : "Not started", C.text]];
    const first = (s) => s.split(" ")[0];
    if (g.phase === "Turns" && g.current) mid.push([`${first(g.current)} to roll`, C.green]);
    if (g.phase === "Turns") mid.push([g.limit != null ? `up to ${g.limit}` : "fresh roll", C.faint]);
    else if (g.phase === "Pick") mid.push([`${first(g.winner)} won`, C.yellow]);
    let top = cy - mid.length * line / 2;
    for (const [s, col] of mid) { svg += txt(cx, top, s, col, "middle"); top += line; }
    el.innerHTML = `<svg width="${W}" height="${height}" style="display:block;font:13px 'Segoe UI',system-ui,sans-serif">${svg}</svg>`;
  }

  // ---- world markers stand-in (WorldMarkers.cs Build): rings, pillars of light and labels in the dark KosMos scheme ----
  // Pillar opacity (Settings, default 40%) scales both pillar layers: 0.16 and 0.4 times the setting (WorldMarkers.cs Beacon).
  function world(x, y, w, h, marks, beam) {
    const grad = (id, col) => `<linearGradient id="${id}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${col}" stop-opacity="1"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient>`;
    let s = `<div class="world" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px"><div class="note">In the game world (illustrated stand-in for what KosDraw draws)</div><svg width="${w}" height="${h}" style="position:absolute;inset:0;font:13px 'Segoe UI',sans-serif"><defs>` +
      marks.map((m, i) => grad(`pl${i}`, m.color)).join("") + `</defs>`;
    const k = beam / 0.4; // the stand-in's layers are drawn for the 40% default
    marks.forEach((m, i) => {
      const rx = 40, ry = 13;
      if (m.pillar && beam > 0) { const ph = m.tall ? 250 : 140; // Beacon: a soft wide glow round a brighter core
        s += `<rect x="${m.x - rx * 0.85}" y="${m.y - ph}" width="${rx * 1.7}" height="${ph}" fill="url(#pl${i})" opacity="${0.22 * k}"/><rect x="${m.x - 9}" y="${m.y - ph}" width="18" height="${ph}" fill="url(#pl${i})" opacity="${0.55 * k}"/>`; }
      s += `<ellipse cx="${m.x}" cy="${m.y}" rx="${rx}" ry="${ry}" fill="none" stroke="${m.color}" stroke-opacity="${m.alpha || 0.9}" stroke-width="${m.thin ? 2 : 5}"/>`;
      if (m.gleam) s += `<ellipse class="gleam" cx="${m.x}" cy="${m.y}" rx="${rx + 6}" ry="${ry + 3}" fill="none" stroke="${C.onSurface}" stroke-width="3" pathLength="100" stroke-dasharray="14 86" stroke-dashoffset="0"/>`;
      if (m.ripple) s += `<ellipse class="ripple" cx="${m.x}" cy="${m.y}" rx="${rx * 1.5}" ry="${ry * 1.5}" fill="none" stroke="${m.ripple}" stroke-width="2" stroke-opacity="0.55"/>`;
      s += `<ellipse cx="${m.x}" cy="${m.y - 34}" rx="9" ry="30" fill="#1a1f29" opacity="0.9"/><circle cx="${m.x}" cy="${m.y - 72}" r="8" fill="#1a1f29" opacity="0.9"/>`;
      if (m.label) s += `<text x="${m.x}" y="${m.y - 92}" fill="${m.color}" text-anchor="middle" font-weight="600">${esc(m.label)}</text>`;
      s += `<text x="${m.x}" y="${m.y + 34}" fill="#cfd5e2" text-anchor="middle" font-size="12">${esc(m.name)}</text>`;
    });
    if (marks.arch) { const [a, b] = marks.arch, d = `M ${a.x} ${a.y - 4} Q ${(a.x + b.x) / 2} ${Math.min(a.y, b.y) - 150} ${b.x} ${b.y - 4}`;
      s += `<path d="${d}" fill="none" stroke="${C.primary}" stroke-opacity="0.18" stroke-width="2"/>` +
        `<path class="arch" d="${d}" fill="none" stroke="${C.primary}" stroke-opacity="0.95" stroke-width="4" stroke-linecap="round" pathLength="100" stroke-dasharray="16 84" stroke-dashoffset="-55"/>`; }
    return s + `</svg></div>`;
  }

  const chat = (lines) => `<div class="chat-panel" style="width:420px">${lines.map(([cls, s]) => `<div class="chat-line ${cls}">${esc(s)}</div>`).join("")}</div>`;
  // The game's own toast at the top of the screen (IToastGui.ShowNormal, ToastPosition.Top): an illustrated stand-in.
  const toast = (s) => `<div class="toast">${esc(s)}</div>`;
  const P = (name, lives, last) => ({ name, lives, last });

  // ---- scenes ----
  const S = {};

  // 01: setup, Private room (the default venue), four players in, the Venue dropdown open.
  S.setup = () => win("Game",
    venueRow("private", "Venue default", `<div class="popup" style="left:0;top:24px;width:200px"><div class="sel">Private room (yell)</div><div>Public (party/alliance)</div></div>`) +
    autoRow("private", false) +
    status("Setup", C.grey, "Add at least 2 players, then Start round.") +
    actionRow("Setup", null) + section("Players") + addRow("Added 4 player(s).") +
    circleSlot({ round: 0, phase: "Setup", players: PLAYERS.map((n) => P(n, 3, null)) }));

  // 02: Public, round 1. Opening rolls 640 / 233 / 95 / 871: Traveller (highest) started with a fresh /dice party and
  // rolled 412, so it is your turn to /dice party 412; Companion is next. Reminder on: this wait's first goes to /p.
  S.turns = () => win("Game",
    venueRow("public", "Venue default") + autoRow("public", false) +
    card(C.green, row(badge("Turns", C.green), "<span>Round 1: next to roll is Wol Adventurer - /dice party 412.</span>", ...reminder(18, "/p")) +
      t("Highest opening: Wol Traveller (871).", "yellow")) +
    actionRow("Turns", "/dice party 412") +
    proposed("/p", ["Wol Adventurer, roll /dice party 412"]) +
    section("Players") + addRow("") +
    circleSlot({ round: 1, phase: "Turns", current: "Wol Adventurer", next: "Wol Companion", starter: "Wol Traveller", limit: 412,
      players: [P("Wol Adventurer", 3, 640), P("Wol Companion", 3, 233), P("Wol Wanderer", 3, 95), P("Wol Traveller", 3, 412)] }));

  // 03: Private room, round 2. Traveller won round 1 (Wanderer lost their top), so Adventurer started round 2 with
  // a fresh /random and rolled 532; Companion then rolled a bare /random: 57 out of 999, a wrong number. Auto-post is
  // on, so the once-per-turn reroll call went to chat and the alert says so (Host.cs PendingAlert, CallNote).
  const wrongAlert = "Wol Companion rolled 57 out of 999, expected /random 532. Their reroll call went to chat. Accept counts it anyway.";
  S.wrong = () => win("Game",
    venueRow("private", "Venue default") + autoRow("private", true) +
    card(C.green, row(badge("Turns", C.green), "<span>Round 2: next to roll is Wol Companion - /random 532.</span>") +
      t("Started by Wol Adventurer (next after last round's winner).", "yellow") + callout(wrongAlert, C.red) +
      row(btn("Accept 57", "filled", "check"), btn("Ask for reroll", "tonal", "redo"))) +
    actionRow("Turns", null) +
    section("Players") + addRow("") +
    circleSlot({ round: 2, phase: "Turns", current: "Wol Companion", next: "Wol Wanderer", starter: "Wol Adventurer", limit: 532,
      players: [P("Wol Adventurer", 3, 532), P("Wol Companion", 3, 57), P("Wol Wanderer", 2, 12), P("Wol Traveller", 3, 1)] }));

  // 04: Private room, round 2: Companion rerolled 205, Wanderer rolled 69 and won; Wanderer picks Companion's top.
  S.pick = () => win("Game",
    venueRow("private", "Venue default") + autoRow("private", false) +
    card(C.yellow, row(badge("Pick", C.yellow), "<span>Round 2: Wol Wanderer rolled 69 and wins. Who strips, and what?</span>") +
      row(combo("Wol Companion", "Who strips?", 220), chip("Top", true), chip("Bottom", false), chip("Shoes", false), btn("Confirm", "filled", "check"))) +
    actionRow("Pick", null) +
    proposed("/y", ["Wol Wanderer rolled 69 and wins round 2! Wol Wanderer, who strips?"]) +
    section("Players") + addRow("") +
    circleSlot({ round: 2, phase: "Pick", current: "Wol Wanderer", next: "Wol Traveller", starter: "Wol Adventurer", winner: "Wol Wanderer",
      players: [P("Wol Adventurer", 3, 532), P("Wol Companion", 3, 205), P("Wol Wanderer", 2, 69), P("Wol Traveller", 3, 1)] }));

  // ---- History (MainWindow.cs DrawHistory): Game 1 finished (kept by New game), Game 2 in play = scenes 03, 04, 08 ----
  const R = (round, winner, roll, target, piece, left) => ({ round, winner, roll, target, piece, left });
  const A = "Wol Adventurer", Co = "Wol Companion", Wa = "Wol Wanderer", Tr = "Wol Traveller";
  const GAME1 = { number: 1, champion: Co, players: PLAYERS, history: [
    R(1, Tr, 1, A, "top", 2), R(2, Co, 69, Wa, "top", 2), R(3, Tr, 0, A, "bottom", 1), R(4, A, 666, Wa, "bottom", 1),
    R(5, Co, 1, A, "shoes", 0), R(6, Tr, 69, Wa, "shoes", 0), R(7, Co, 0, Tr, "top", 2), R(8, Tr, 1, Co, "top", 2),
    R(9, Co, 69, Tr, "bottom", 1), R(10, Co, 1, Tr, "shoes", 0)] };
  const GAME2 = { number: 2, champion: null, players: PLAYERS, history: [R(1, Tr, 1, Wa, "top", 2), R(2, Wa, 69, Co, "top", 2)] };
  // Tally.Build (Game.cs): per player over every game; sorted by games won, rounds won, fewest pieces lost, name.
  const tally = (games) => {
    const rows = new Map();
    for (const g of games) {
      for (const n of g.players) { const r = rows.get(n) || { games: 0, won: 0, rounds: 0, lost: 0, out: 0 }; r.games++; if (g.champion === n) r.won++; rows.set(n, r); }
      for (const h of g.history) { rows.get(h.winner).rounds++; const t2 = rows.get(h.target); t2.lost++; if (h.left <= 0) t2.out++; }
    }
    return [...rows].sort(([a, x], [b, y]) => y.won - x.won || y.rounds - x.rounds || x.lost - y.lost || a.localeCompare(b));
  };
  const roundTitle = (h) => `Round ${h.round}: ${h.winner} won with ${h.roll}; ${h.target} lost their ${h.piece} (${h.left > 0 ? `${h.left} left` : "out"})`;
  const NOTE = { counted: "dis", opening: "dis", "wrong number (not counted unless accepted)": "orange", "winning roll": "green" };
  const rolls = (rows, editable) => `<table class="rolls"><tr><th>Player</th><th style="width:${editable ? 70 : 40}px">Roll</th><th style="width:${editable ? 70 : 50}px">Out of</th><th>Note</th>${editable ? `<th style="width:121px"></th>` : ""}</tr>` +
    rows.map(([p, v, m, n]) => `<tr><td>${p}</td><td>${v}</td><td>${m}</td><td class="${NOTE[n]}">${n}</td>${editable ? `<td>${btn("", "text", "pen")}${btn("", "text", "trash")}</td>` : ""}</tr>`).join("") + `</table>`;
  S.history = () => {
    const games = [GAME1, GAME2];
    const most = (g) => { const c = {}; g.history.forEach((h) => (c[h.winner] = (c[h.winner] || 0) + 1)); const [n, k] = Object.entries(c).sort((a, b) => b[1] - a[1])[0]; return `${n} (${k})`; };
    const tl = tally(games);
    return win("History",
      row(btn("Export CSV", "tonal", "export"), btn("Clear history", "text", "trash")) +
      section("Round 3: add a missed roll") +
      row(combo("Wol Companion", "", 180), "<span>rolled</span>", input("0", "", 70), "<span>out of</span>", input("450", "", 70), btn("Add roll", "tonal", "plus")) +
      hdr(true, `Tally: ${games.length} games, ${games.filter((g) => g.champion).length} finished`) +
      `<table class="rolls tally"><tr><th>Player</th><th>Games</th><th>Won</th><th>Rounds won</th><th>Pieces lost</th><th>Out</th></tr>` +
      tl.map(([n, r]) => `<tr><td>${n}</td><td>${r.games}</td><td>${r.won}</td><td>${r.rounds}</td><td>${r.lost}</td><td>${r.out}</td></tr>`).join("") + `</table>` +
      hdr(true, "Game 2 (this game)") +
      `<div style="margin-left:21px">` +
      hdr(true, "Round 3 (in play)") + rolls([[Tr, 777, 999, "counted"], [A, 450, 777, "counted"]], true) +
      hdr(false, roundTitle(GAME2.history[1])) + hdr(false, roundTitle(GAME2.history[0])) + `</div>` +
      hdr(false, `Game 1: ${GAME1.history.length} rounds won, most wins ${most(GAME1)}`));
  };

  // 06: Messages, scrolled down to the game lines: the Placeholders section open, the Call line reworded by the host.
  // (Rules and Ad sit above, each a 110 px text box with Post and Default.) Examples use the code's own sample names.
  const RULES = "Strip Deathroll! Everyone rolls /random or /dice to start; highest goes first, then clockwise.\nOn your turn, roll /random or /dice up to the number the player before you rolled.\nRoll a 0, 1, 69 or 666 to win the round - then you pick who strips.\nEveryone has 3 pieces. Lose all 3 and you are out!";
  const PLACEHOLDERS = [
    ["{name}", "the player the line is about: who is called, who won, who strips, who rolled wrong"],
    ["{names}", "everyone still to roll the opening, comma-separated (the first 6, then \"and N more\")"],
    ["{roll}", "the roll to type: /random, /dice party or /dice alliance, with the number once there is one (/random 412)"],
    ["{number}", "the number rolled: the winning roll, or the wrong roll"],
    ["{max}", "what the wrong roll was out of (999 in \"out of 999\")"],
    ["{round}", "the round number"],
    ["{piece}", "the piece taken off, in lower case (top, shoes)"],
    ["{left}", "pieces still on, with the word (2 pieces, 1 piece)"],
  ];
  const msg = (label, keys, value, example) => row(`<span>${esc(label)}</span>`, `<span class="dis">${esc(keys)}</span>`) +
    row(input(value, "", 650), btn("Default", "text", "undo", !value)) + dis(`e.g. ${example}`);
  S.messages = () => win("Messages",
    row(combo("Say", "Post to", 160)) + dis("One chat line per text line, up to 10, 2-4 s apart.") +
    section("Rules") + `<div class="multi">${esc(RULES)}</div>` + row(btn("Post rules", "tonal", "horn"), btn("Default", "text", "undo")) +
    section("Ad") + `<div class="multi">Strip Deathroll starting soon! Ask to join the game.</div>` + row(btn("Post ad", "tonal", "horn"), btn("Default", "text", "undo")) +
    section("Game lines") + dis("What the plugin posts during a game. Words in {braces} are filled in; a blank line uses the default.") +
    hdr(true, "Placeholders") +
    dis("Type them exactly, braces and lower case. Each line lists the ones it fills, next to its name;\nany other {word} is posted as typed. The rules and ad have none.") +
    PLACEHOLDERS.map(([k, m]) => `<div class="t ph"><span class="bul">\u2022</span><span class="yellow">${esc(k)}</span> ${esc(m)}</div>`).join("") +
    msg("Round start", "{round} {roll}", "", "Strip Deathroll round 3! Everyone roll /random - highest goes first.") +
    msg("Call", "{name} {roll}", "{name}, you're up - {roll}", "Ann Lee, you're up - /random 412") +
    msg("Win", "{name} {number} {round}", "", "Ann Lee rolled 69 and wins round 3! Ann Lee, who strips?") +
    msg("Win, posted with the pick", "{name} {number} {round}", "", "Ann Lee rolled 69 and wins round 3!") +
    msg("Strip", "{name} {piece} {left}", "", "Bo Ray loses their top! 2 pieces left.") +
    msg("Strip, out", "{name} {piece}", "", "Bo Ray loses their shoes, the last piece, and is out!") +
    msg("Game over", "{name}", "", "Ann Lee is the last one standing and wins Strip Deathroll!") +
    msg("Reminder, turn", "{name} {roll}", "", "Reminder: Ann Lee, it's your turn - roll /random 412") +
    msg("Reminder, opening", "{names} {roll}", "", "Still waiting on Ann Lee, Bo Ray: roll /random to start the round.") +
    msg("Wrong roll (once per turn)", "{name} {number} {max} {roll}", "", "Ann Lee, that was out of 999 - please roll /random 532"),
    { scroll: "@Game lines" }); // the top of the view is the Game lines section
  S.turnsChat = () => chat([["party", "(Wol Adventurer) Strip Deathroll round 1! Everyone roll /dice party - highest goes first."],
    ["party", "(Wol Adventurer) Random! 640"], ["party", "(Wol Companion) Random! 233"], ["party", "(Wol Wanderer) Random! 95"],
    ["party", "(Wol Traveller) Random! 871"], ["party", "(Wol Adventurer) Wol Traveller, roll /dice party"], ["party", "(Wol Traveller) Random! 412"]]);
  S.wrongChat = () => chat([["yell", "Wol Adventurer: Wol Traveller rolled 1 and wins round 1!"], ["yell", "Wol Adventurer: Wol Wanderer loses their top! 2 pieces left."],
    ["yell", "Wol Adventurer: Wol Adventurer, roll /random"], ["random", "Random! You roll a 532."], ["yell", "Wol Adventurer: Wol Companion, roll /random 532"],
    ["random", "Random! Wol Companion rolls a 57."], ["echo", `[Deathroll] ${wrongAlert}`],
    ["yell", "Wol Adventurer: Wol Companion, that was out of 999 - please roll /random 532"]]);
  S.pickChat = () => chat([["yell", "Wol Adventurer: Wol Companion, that was out of 999 - please roll /random 532"], ["random", "Random! Wol Companion rolls a 205 (out of 532)."],
    ["yell", "Wol Adventurer: Wol Wanderer, roll /random 205"], ["random", "Random! Wol Wanderer rolls a 69 (out of 205)."]]);
  S.messagesChat = () => chat(RULES.split("\n").map((l) => ["say", `Wol Adventurer: ${l}`]));

  // 07: Settings, with the world markers of scene 02's state (you up for 412, Companion next, Traveller started).
  S.settings = () => win("Settings",
    section("Reminder", "01") + row(sw("Remind whoever has not rolled", true)) + row(slider(30, 15, 120, 200, "Seconds of quiet")) +
    row(sw("Only remind me (Echo, sends nothing)", false)) + row(combo("Venue default", "Remind in", 150), `<span class="dis">now /p</span>`) +
    dis("After that long with no roll, the reminder line (Messages tab) is posted once in this channel, you get a\n\"Waiting on ...\" toast and the player's circle ripples. Then every 10 s it goes to your Echo only (with the ripple)\nuntil they roll or you enter their roll. The next player's first reminder goes to the channel again.\nNot while a wrong roll waits for you. Pause it from the Game tab.") +
    section("World markers", "02") + row(sw("Mark the players in the world", true)) +
    row(`<span class="seg"><span class="on">ImGui</span><span>GPU</span></span>`, help) + row(sw("Animate the markers", true), help) +
    row(slider(40, 0, 100, 200, "Pillar opacity", (v) => `${v}%`), help) +
    row(sw("Move the rings", false), btn("Rings follow the players", "text", "undo", true)) +
    dis("While on (and this window is open), drag the handle in a ring to put it where you want; right-click a\nhandle to let that ring follow its player again. Placed rings stay put until you change zone.") +
    dis("Pillars of light: crimson, tall, with the number to roll: whoever is up. White: next. Gold, tall: won the round.\nGold, short: started the turns. Gold ring: owes an opening roll. Thin ring: everyone else. Out: nothing.") +
    dis("4 of 4 players found nearby.") +
    section("Window", "03") + row(sw("Frosted glass", false), help) +
    section("Debug", "04") + row(sw("Debug mode (this session only)", false)) +
    dis("Adds an Add dummy button; right-click a dummy's seat to make it roll, so you can play a whole game alone.\nWhile it is on, calls, results, reminders and the rules/ad print to Echo instead of chat; Roll for me still rolls.\nTurning it off removes the dummies."),
    { scroll: "end", style: "font-size:12.5px" });
  S.world = () => {
    const m = [
      { name: "Wol Adventurer", x: 100, y: 480, color: C.primary, pillar: true, tall: true, gleam: true, label: "Roll 412" },
      { name: "Wol Companion", x: 270, y: 520, color: C.onSurface, pillar: true, alpha: 0.8, label: "Next" },
      { name: "Wol Wanderer", x: 200, y: 360, color: C.outline, thin: true, alpha: 0.6 },
      { name: "Wol Traveller", x: 345, y: 385, color: C.tertiary, pillar: true, alpha: 0.7, label: "Started", ripple: C.primary },
    ];
    m.arch = [m[3], m[0]]; // the hand-over pulse from Traveller (who just rolled 412) to you
    return world(24, 60, 420, 560, m, 0.4);
  };

  // 08: Private room, round 3 of Game 2. Auto-post is on with Strip unticked: after the pick it sent the win and the
  // next call, and the strip line waits for Post. Traveller has not rolled for 30 s: the first reminder went to /y with
  // the "Waiting on" toast, the later ones go to Echo every 10 s, and each one ripples Traveller's seat.
  const HELD = ["Strip, and strip-out"];
  const autoGame = (popup) => win("Game",
    venueRow("private", "Venue default") +
    `<div class="row">${sw("Auto-post", true)}${btn("5 of 6 lines", "text", "tasks")}${drag(2, 4, "between lines")}<span class="dis">Calls go to /y; players roll /random [N].</span>${popup ? kindsPopup(HELD) : ""}</div>` +
    card(C.green, row(badge("Turns", C.green), "<span>Round 3: next to roll is Wol Traveller - /random.</span>", ...reminder(4, "Echo")) +
      t("Started by Wol Traveller (next after last round's winner).", "yellow")) +
    actionRow("Turns", null) +
    proposed("/y", ["Wol Companion loses their top! 2 pieces left."]) +
    section("Players") + addRow("") +
    circleSlot({ round: 3, phase: "Turns", current: "Wol Traveller", next: "Wol Adventurer", starter: "Wol Traveller", nudge: "Wol Traveller",
      players: [P("Wol Adventurer", 3, 532), P("Wol Companion", 2, 205), P("Wol Wanderer", 2, 69), P("Wol Traveller", 3, 1)] }));
  S.autopost = () => autoGame(false);
  S.autopostKinds = () => autoGame(true);
  S.autopostChat = () => chat([["random", "Random! Wol Wanderer rolls a 69 (out of 205)."],
    ["yell", "Wol Adventurer: Wol Wanderer rolled 69 and wins round 2! Wol Wanderer, who strips?"],
    ["yell", "Wol Adventurer: Wol Traveller, roll /random"],
    ["yell", "Wol Adventurer: Reminder: Wol Traveller, it's your turn - roll /random"],
    ["echo", "[Deathroll] Reminder: Wol Traveller, it's your turn - roll /random"],
    ["echo", "[Deathroll] Reminder: Wol Traveller, it's your turn - roll /random"]]);
  S.autopostToast = () => toast("Waiting on Wol Traveller");

  window.SDR = {
    build: (name) => S[name](),
    // host: element to fill; circles are laid out once the window is in the page, like ImGui's avail region.
    // Every string mounted here is built above from static scene data; nothing comes from outside the page.
    mount(names, host = document.body) {
      const wrap = document.createElement("div");
      wrap.innerHTML = names.map((n) => S[n]()).join("");
      while (wrap.firstChild) host.appendChild(wrap.firstChild);
      // a scrolled tab: shift the content up ("end" = to the bottom) and size the scrollbar grab from the content height
      host.querySelectorAll(".mk-body.scrolled").forEach((b) => {
        const c = b.querySelector(".mk-content"), view = b.clientHeight, full = c.scrollHeight + 16;
        const at = (title) => [...c.querySelectorAll(".sec")].find((e) => e.textContent === title.toUpperCase());
        const sc = b.dataset.scroll;
        const y = sc === "end" ? full - view : sc[0] === "@" ? at(sc.slice(1)).getBoundingClientRect().top - c.getBoundingClientRect().top - 2 : +sc;
        c.style.marginTop = `${-y}px`;
        const g = b.querySelector(".vscroll .grab");
        g.style.top = `${(100 * y) / full}%`;
        g.style.height = `${(100 * view) / full}%`;
      });
      host.querySelectorAll(".circle").forEach(drawCircle);
    },
    // walkthrough motion: the seat pulse (MainWindow.Circle.cs: node + 4 + 2 sin(4t)), the reminder ripple (1.6 s,
    // Plugin.NudgeSeconds), the gleam (2.5 s lap), roll ripples (1.2 s) and the hand-over pulse (0.9 s) from WorldMarkers.cs
    animate(root, t) {
      root.querySelectorAll(".pulse").forEach((c) => c.setAttribute("r", +c.dataset.node + 4 + 2 * Math.sin(t * 4)));
      root.querySelectorAll(".nudge").forEach((c) => {
        const u = ((t % 1.6) / 1.6 - +c.dataset.k * 0.3) / 0.7;
        c.setAttribute("stroke-opacity", u < 0 || u > 1 ? 0 : 0.85 * (1 - u));
        c.setAttribute("r", +c.dataset.node + 3 + 16 * Math.min(1, Math.max(0, u)));
      });
      root.querySelectorAll(".gleam").forEach((e) => e.setAttribute("stroke-dashoffset", -((t % 2.5) / 2.5) * 100));
      root.querySelectorAll(".ripple").forEach((e) => { const u = (t % 1.2) / 1.2; e.setAttribute("rx", 40 * (1 + 1.5 * u)); e.setAttribute("ry", 13 * (1 + 1.5 * u)); e.setAttribute("stroke-opacity", 0.9 * (1 - u)); });
      root.querySelectorAll(".arch").forEach((e) => { const u = (t % 1.8) / 0.9; e.style.opacity = u <= 1 ? 1 : 0; e.setAttribute("stroke-dashoffset", -u * 84); });
    },
  };
})();
