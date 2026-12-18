// Copper Pipes phone (E-088, E-089, E-090, E-091): the board around your front, turned the way you sit at the table, and your
// three fittings on a brass tray (seen by nobody else). Tap a fitting to pick it; tap it again, swipe across it, or
// use the arrows to turn it, or tap it where it is shown on the map (E-151): it turns visibly, a sixth at a time, and the preview follows. The map shows the fitting
// on the cell your front faces, where your steam would go and how it would end, and what it does to other fronts
// there. One finger or two move the map (no zoom); a double tap switches to the whole board, and a tap there (or a
// double tap) back to the close-up around your front, which it centres again (E-094, E-103, E-109). Place puts the fitting on the board. Panning stays on
// the phone; every pick and turn tells the rules the selection (`select { id, rot }`, a quiet intent: no move), so
// that the table places it when the time runs out (E-113). Every colour is the player's chosen one (E-095).
import { esc, playerColor, useStyles } from "/shared/board-kit.js";
import { BOILER, CELLS, cellXY, fittingSVG, hexPoints, listOf, matchingFor, portXY, routePath } from "/games/copper-pipes/assets/geometry.js";

const R = 40;
const ROT = { south: 0, west: 90, north: 180, east: -90 };
const TURN_MS = 180;
/** A finger that moves less than this (px) is a tap; more, and it pans the map (E-094). */
const TAP_SLOP = 10;
/** Two taps this close in time (ms) and place (px) are a double tap, which switches the map's view (E-103). */
const DOUBLE_TAP_MS = 300, DOUBLE_TAP_PX = 30;
/** How long the map glides to a new middle or scale: ease-out, at once with reduced motion (E-103). */
const GLIDE_MS = 450;
/** How far the map's middle may move: the board's own extent. */
const SPAN = { x: 4 * Math.sqrt(3) * R, y: 6 * R };
const SAY = {
  running: (n) => `Your steam goes ${n} pipe${n === 1 ? "" : "s"} and waits.`,
  vented: () => "It vents at the rim: your front is out.",
  burst: () => "It bursts against another front: out, and half your pipe lost.",
  sealed: () => "Into the Boiler: your pipe counts double.",
};
const SAY_SURVIVAL = { ...SAY, burst: () => "It bursts against another front: your front is out.", sealed: () => "It runs into the Boiler: your front is out." };
const OTHER = { vented: "vents", burst: "bursts", sealed: "goes into the Boiler" };

export function mount(root, ctx) {
  useStyles("/games/copper-pipes/deck.css");
  const asset = (p) => ctx.assetUrl?.(p) ?? `/games/copper-pipes/assets/${p}`;
  root.innerHTML = `<div class="cpd">
    <div class="card cpd-status"><div class="cpd-head"><div class="display cpd-big"></div><div class="eyebrow cpd-sub"></div></div><div class="cpd-say"></div><div class="cpd-notice" hidden></div></div>
    <div class="cpd-mapbox"><svg class="cpd-map" viewBox="-150 -150 300 300" aria-hidden="true"><g class="cpd-turn"><g class="cpd-cells"></g><g class="cpd-tiles"></g><g class="cpd-trails"></g><g class="cpd-ghost"></g><g class="cpd-marks"></g></g></svg>
      <div class="cpd-hint" aria-hidden="true"></div></div>
    <div class="cpd-pile" hidden></div>
    <div class="cpd-tray" style="--brass:url('${asset("brass.webp")}')"></div>
    <div class="cpd-actions"><button type="button" class="cpd-left" aria-label="Turn left">⟲</button><button type="button" class="primary cpd-place">Place</button><button type="button" class="cpd-right" aria-label="Turn right">⟳</button></div>
  </div>`;
  const $ = (s) => root.querySelector(s);
  let view = null, info = null, picked = null, sending = false, whole = false, gone = false, told = false, tapped = false;
  /** Whether the player could choose at the last drawing (the game played, their front running, a fitting held). */
  let couldChoose = false;
  /** The number of your last placement seen, and whether the map glides back to your front at the next drawing. */
  let lastOwn = null, recentre = false;
  /** Sixths each fitting has been turned, counted on (so 5 → 6 turns forward, not back): its position is this mod 6. */
  const turned = new Map();
  const rotOf = (id) => (((turned.get(id) ?? 0) % 6) + 6) % 6;
  /** Where the map's middle is when moved by a finger or two (board units), or null: centred on your front. */
  let pinned = null;
  let settle = 0; // the timer that redraws the preview after a turn
  const off = new AbortController();
  const reduced = () => !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  // The colour each player chose in the lobby (the platform's playerColor), never the seat's default (E-095).
  const colorOf = (seat) => playerColor(info, seat);
  const mapTurn = () => -(ROT[info?.viewEdge] ?? 0); // as the player sees the board: their own edge at the bottom
  const spin = (id) => `transform:rotate(${60 * (turned.get(id) ?? 0)}deg)`;

  /** May the player pick and turn now (E-102): the game is played, their front runs, they hold a fitting. */
  const mayChooseIn = (v) => !!v && v.phase === "playing" && v.fronts[v.seat]?.status === "running" && v.hand.length > 0;
  /**
   * Tell the rules the selection (E-113): the whole of it, every time (the platform sends the newest one only, at most
   * every 100 ms). Shown on the phone at once, without waiting for the answer. Never on a mere redraw.
   */
  function tellSelection() {
    if (picked === null || !mayChooseIn(view)) return;
    ctx.send("select", { id: picked, rot: rotOf(picked) });
  }

  const preview = () => (picked === null || !view?.previews ? null : view.previews.find((p) => p.id === picked && p.rot === rotOf(picked)) ?? null);

  /** The map's middle and scale now. */
  function frame() {
    const me = view.fronts[view.seat];
    const far = whole || me.status !== "running";
    const scale = far ? 0.43 : 1;
    if (pinned) return { x: pinned.x, y: pinned.y, scale };
    const [x, y] = cellXY(far ? BOILER : me.cell, R);
    return { x, y, scale };
  }
  // The map's place is an SVG transform attribute, not a CSS transform: Safari places CSS transforms on SVG groups
  // about another origin, and the board then sat off centre and outside its frame (E-091). A glide is animated here.
  let shown = null, glideTo = null;
  function placeMap(glide = false) {
    const f = frame();
    $(".cpd-mapbox").dataset.view = `${Math.round(f.x)},${Math.round(f.y)}`;
    $(".cpd-mapbox").dataset.pinned = pinned ? "yes" : "no";
    if (!glide && glideTo && glideTo.x === f.x && glideTo.y === f.y && glideTo.scale === f.scale) return; // gliding there already
    if (!glide || reduced() || !shown) {
      glideTo = null;
      return setMap((shown = f));
    }
    const from = { ...shown }, t0 = performance.now();
    glideTo = f;
    const step = (now) => {
      if (gone || glideTo !== f) return;
      const k = Math.min(1, (now - t0) / GLIDE_MS), e = 1 - (1 - k) ** 3;
      shown = { x: from.x + (f.x - from.x) * e, y: from.y + (f.y - from.y) * e, scale: from.scale + (f.scale - from.scale) * e };
      setMap(shown);
      if (k < 1) requestAnimationFrame(step);
      else glideTo = null;
    };
    requestAnimationFrame(step);
  }
  function setMap(f) {
    $(".cpd-turn").setAttribute("transform", `rotate(${mapTurn()}) scale(${f.scale.toFixed(3)}) translate(${(-f.x).toFixed(1)} ${(-f.y).toFixed(1)})`);
  }

  function render() {
    const v = view;
    // Nothing to draw before the first view, or after the phone moved on (a placement answered late).
    if (!v || gone || !$(".cpd-big")) return;
    const me = v.fronts[v.seat];
    if (!me) return;
    const name = (x) => esc(v.names[x] ?? "?");
    if (picked !== null && !v.hand.includes(picked)) picked = null;
    // Choosing and turning work before your turn too (E-102): a fitting is picked as soon as the hand is shown, and
    // the pick and its turn are kept when the turn comes.
    const mayChoose = mayChooseIn(v);
    // What the rules would place now (E-113): their selection for this seat, else the first fitting, unturned.
    const own = v.selected && v.hand.includes(v.selected.id) ? v.selected : null;
    // When choosing begins, or the phone picks by itself, the rules are told if the phone shows something else. A pick
    // or turn on the tray while the table still chose who starts was shown but could not be sent (E-115).
    let check = mayChoose && !couldChoose;
    couldChoose = mayChoose;
    if (picked === null && mayChoose) {
      check = true;
      // The rules hold a selection this phone no longer knows (it was reloaded): show it as the rules will place it.
      // Else the default: the first fitting, as far as this phone has turned it (unturned unless turned before).
      picked = own ? own.id : v.hand[0];
      if (own && rotOf(own.id) !== own.rot) turned.set(own.id, own.rot);
    }
    if (check && picked !== null && !(picked === (own ? own.id : v.hand[0]) && rotOf(picked) === (own ? own.rot : 0))) tellSelection();
    // After your own placement the map goes back to the close-up on your front's next cell (E-102).
    if (v.last && v.last.seat === v.seat && v.last.no !== lastOwn) {
      if (lastOwn !== null && me.status === "running") {
        pinned = null;
        whole = false;
        recentre = true;
      }
      lastOwn = v.last.no;
    } else if (lastOwn === null) lastOwn = v.last?.seat === v.seat ? v.last.no : -1;
    const pts = (n) => `${n} point${n === 1 ? "" : "s"}`;
    // With teams: who your partner is and your team's points, then your own (E-092).
    const sub = v.teams && v.partner != null ? `Team with ${v.names[v.partner] ?? "?"} · ${pts(v.sideScores[v.seat])} · you ${v.scores[v.seat]}` : `${pts(v.scores[v.seat])} · pipe ${me.len}`;
    let big;
    // Several winners (a tie, E-094): "You and Bob win", "Bob, Alice and Mike win".
    const others = v.winners.filter((x) => x !== v.seat).map(name);
    if (v.phase === "over") big = v.winners.includes(v.seat) ? (others.length ? `You and ${listOf(others)} win` : "You win!") : `${listOf(others)} ${others.length === 1 ? "wins" : "win"}`;
    // Who starts (E-098): chosen on the board only; the phone just says what the table has chosen so far.
    else if (v.phase === "starter") big = "Who starts?";
    // The board is drawing who starts: the phone names nobody until the board's show has ended (E-101).
    else if (v.phase === "drawing") big = "Drawing who starts…";
    else if (me.status !== "running") big = me.status === "sealed" ? "Sealed in the Boiler" : me.status === "vented" ? "Your front vented" : "Your front burst";
    else if (v.myTurn) big = "Your turn";
    else if (!v.hand.length) big = "No fittings left";
    else big = `${name(v.turn)} is placing`;
    $(".cpd-big").innerHTML = big;
    $(".cpd-sub").textContent = sub;
    $(".cpd-status").classList.toggle("go", !!v.myTurn);
    const pv = preview();
    const mine = pv?.moves.find((m) => m.seat === v.seat);
    const say = v.mode === "survival" ? SAY_SURVIVAL : SAY;
    const pushed = pv ? pv.moves.filter((m) => m.seat !== v.seat && m.end !== "running") : [];
    let words = "";
    if (mayChoose && mine) words = `${v.myTurn ? "" : "Now: "}${say[mine.end](mine.path.length)}${pushed.map((m) => ` ${v.names[m.seat]} ${OTHER[m.end]}.`).join("")}`;
    else if (v.phase === "starter") words = `${v.starter?.pick != null ? `${v.starter.pick === v.seat ? "You start" : `${v.names[v.starter.pick] ?? "?"} starts`}` : "A random draw"}: the table chooses on the board (tap a player's plate there), then presses Start.`;
    else if (v.phase === "drawing") words = "The board draws who starts: watch the plates light up.";
    else if (me.status === "running" && v.phase === "playing") words = v.hand.length ? "Your fittings wait on the tray." : v.pile === 0 ? "" : "Your turns pass until the game ends.";
    $(".cpd-say").textContent = words;
    // Teams ticked with 2, 3, 5 or 7 players: told once at the start (a toast), and in the status until everyone has
    // placed a fitting (E-092).
    if (v.notice && !told) {
      told = true;
      if (v.moveNo < v.order.length) ctx.toast?.(`${v.notice}.`);
    }
    $(".cpd-notice").hidden = !(v.notice && v.moveNo < v.order.length);
    $(".cpd-notice").textContent = v.notice ? `${v.notice}.` : "";
    $(".cpd-say").className = `cpd-say ${mayChoose && mine ? mine.end : ""}`;
    // Fewer fittings than the hand size while still in play: the pile is empty, which is a rule (E-094), so say so.
    const size = v.handSize ?? 3;
    // With no fitting at all the same is said (E-101): the turns pass until fittings come back.
    const short = v.phase === "playing" && me.status === "running" && v.pile === 0 && v.hand.length < size;
    const holding = v.hand.length === 0 ? "no fitting" : v.hand.length === 1 ? "one fitting" : "two fittings";
    $(".cpd-pile").hidden = !short;
    $(".cpd-pile").textContent = short ? `The pile is empty: you hold ${holding}, not ${size}, until a front goes out and its fittings go back to the pile.${v.hand.length ? "" : " Your turns pass meanwhile."}` : "";

    // The whole board, moved and turned so that your front (or the middle you chose) is in the middle.
    let cells = "", tiles = "";
    CELLS.forEach((_, c) => {
      const [x, y] = cellXY(c, R);
      if (c === BOILER && v.boiler !== false) cells += `<circle class="cpd-boiler" cx="${x}" cy="${y}" r="${R * 0.92}"/><circle class="cpd-dial" cx="${x}" cy="${y}" r="${R * 0.45}"/>`;
      else cells += `<polygon class="cpd-cell${c === me.cell && me.status === "running" ? " target" : ""}" points="${hexPoints(R * 0.96, x, y)}"/>`;
      const p = v.board[c];
      if (p) tiles += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})">${fittingSVG(matchingFor(p.id, p.rot), R)}</g>`;
    });
    $(".cpd-cells").innerHTML = cells;
    $(".cpd-tiles").innerHTML = tiles;
    // Your partner's pipe gets a dashed outline in their colour (public: every pipe is on the board; E-092).
    const partner = v.teams ? v.partner : null;
    $(".cpd-trails").innerHTML = v.order
      .filter((x) => v.fronts[x].trail.length)
      .map((x) => `${x === partner ? `<path class="cpd-partner" d="${routePath(v.fronts[x].trail, R)}" style="--c:${colorOf(x)}"/>` : ""}<path class="cpd-trail" d="${routePath(v.fronts[x].trail, R)}" style="--c:${colorOf(x)}"/>`)
      .join("");
    // The fitting you hold, on your cell (drawn unturned and turned by a transform, so that a turn can be seen), and
    // where your steam (and any other front there) would go.
    let ghost = "";
    if (mayChoose && picked !== null) {
      const [x, y] = cellXY(me.cell, R);
      ghost += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><g class="cpd-held cpd-spin" style="${spin(picked)};--c:${colorOf(v.seat)}">${fittingSVG(matchingFor(picked, 0), R)}</g></g>`;
      // Your route in your colour; an outline says how it ends (red: out at the rim or in a burst, green: the Boiler).
      if (mine?.path.length) ghost += `<path class="cpd-route-end ${mine.end}" d="${routePath(mine.path, R)}"/><path class="cpd-route mine ${mine.end}" d="${routePath(mine.path, R)}" style="--c:${colorOf(v.seat)}"/>`;
      for (const m of pushed) if (m.path.length) ghost += `<path class="cpd-route other" d="${routePath(m.path, R)}" style="--c:${colorOf(m.seat)}"/>`;
    }
    $(".cpd-ghost").innerHTML = ghost;
    let marks = "";
    for (const x of v.order) {
      const f = v.fronts[x];
      if (f.status !== "running") continue;
      const [cx, cy] = cellXY(f.cell, R), [px, py] = portXY(f.side, R);
      marks += `<circle class="cpd-front${x === v.seat ? " me" : ""}" cx="${(cx + px).toFixed(1)}" cy="${(cy + py).toFixed(1)}" r="${x === v.seat ? 9 : 7}" style="--c:${colorOf(x)}"/>`;
    }
    $(".cpd-marks").innerHTML = marks;
    // What a tap on the map does now, until the player has tried it once.
    $(".cpd-hint").textContent = me.status !== "running" ? "" : whole ? "Tap for the close-up" : "Double-tap for the whole board";
    $(".cpd-hint").hidden = tapped || me.status !== "running";
    $(".cpd-mapbox").dataset.whole = whole || me.status !== "running" ? "yes" : "no";
    placeMap(recentre);
    recentre = false;

    // The tray: each fitting as it would be placed, and as you see the board.
    const tray = v.hand
      .map((id) => `<button type="button" class="cpd-fit${id === picked ? " on" : ""}" data-id="${id}" aria-label="Fitting, turned ${rotOf(id)} times"><svg viewBox="-46 -46 92 92"><g transform="rotate(${mapTurn()})"><g class="cpd-spin" style="${spin(id)}">${fittingSVG(matchingFor(id, 0), 42)}</g></g></svg></button>`)
      .join("");
    // No fitting to show: one short line in place of the tray (E-101), so the map gets the room. A front out of play says
    // how it ended and its points (in Last front running, after how many moves); a running front at the end its points.
    const out = me.status !== "running" || v.phase === "over";
    const ENDED = { sealed: "Sealed in the Boiler", vented: "Vented at the rim", burst: "Burst", running: "Still running at the end" };
    const moves = (n) => `${n} move${n === 1 ? "" : "s"}`;
    const line = v.mode === "survival" && v.order.length > 1 && me.status !== "running" ? `${ENDED[me.status]}: out after ${moves(me.outAt ?? v.moveNo)}` : `${ENDED[me.status]}: ${pts(v.scores[v.seat])}`;
    $(".cpd-tray").classList.toggle("line", !tray);
    $(".cpd").classList.toggle("cpd-out", out && !tray);
    $(".cpd-tray").innerHTML = tray || `<div class="cpd-empty">${out ? esc(line) : me.status === "running" && v.phase === "playing" ? "No fittings left" : ""}</div>`;
    // Only Place waits for your turn (E-102).
    $(".cpd-place").disabled = !(v.myTurn && picked !== null && !sending);
    $(".cpd-place").textContent = v.myTurn ? "Place" : "Wait for your turn";
    $(".cpd-left").disabled = $(".cpd-right").disabled = picked === null || !mayChoose;
    $(".cpd-actions").hidden = !mayChoose;
  }

  /** Turn the picked fitting: it turns on the tray and on the map; the preview follows once the turn is done. */
  function turnPicked(by) {
    if (picked === null) return;
    turned.set(picked, (turned.get(picked) ?? 0) + by);
    tellSelection();
    ctx.vibrate?.(8);
    for (const el of root.querySelectorAll(`.cpd-fit[data-id="${picked}"] .cpd-spin, .cpd-held`)) el.style.transform = `rotate(${60 * turned.get(picked)}deg)`;
    const fit = root.querySelector(`.cpd-fit[data-id="${picked}"]`);
    fit?.setAttribute("aria-label", `Fitting, turned ${rotOf(picked)} times`);
    for (const el of root.querySelectorAll(".cpd-route")) el.remove();
    clearTimeout(settle);
    settle = setTimeout(render, reduced() ? 0 : TURN_MS + 20);
  }

  // Swipe across the picked fitting to turn it: a sixth for every 40 px, to the right clockwise.
  // It ends when the pointer goes up: a mouse moving on afterwards turns nothing (E-115). A click after a swipe that
  // turned it (also one that came back to where it began) is no tap.
  let swipe = null, swiped = false;
  // One finger or two on the map move it (no zoom): the board follows the fingers' middle (E-090, E-094). A finger
  // that comes down and up again without moving more than TAP_SLOP is a tap, which never moves the map; once it has
  // moved that far it pans, and lifting it is no tap. A second finger also makes it no tap.
  const touches = new Map();
  let pan = null, gesture = null, lastTap = null, swallow = null;
  const map = $(".cpd-map");
  root.addEventListener("pointerdown", (e) => {
    const fit = e.target.closest(".cpd-fit");
    swipe = fit ? { id: Number(fit.dataset.id), x: e.clientX, done: 0, moved: false } : null;
    swiped = false;
    if (e.target.closest(".cpd-map") && (e.pointerType !== "mouse" || e.button === 0)) {
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try { map.setPointerCapture?.(e.pointerId); } catch {}
      // A tap on the fitting you hold, on its cell in the close-up, turns it (Klaus, E-151), as a tap on the tray does.
      const held = !whole && picked !== null && !!root.querySelector(".cpd-held") && !!e.target.closest(".cpd-held, .cpd-cell.target");
      if (touches.size === 1) gesture = { x: e.clientX, y: e.clientY, moved: false, fingers: 1, held };
      else if (gesture) gesture.fingers = Math.max(gesture.fingers, touches.size);
      pan = gesture?.moved || touches.size > 1 ? { at: middle(), from: frame() } : null;
    }
  }, { signal: off.signal });
  root.addEventListener("pointermove", (e) => {
    if (touches.has(e.pointerId)) {
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (gesture && !gesture.moved && touches.size === 1 && Math.hypot(e.clientX - gesture.x, e.clientY - gesture.y) >= TAP_SLOP) {
        // The finger has gone far enough to be a drag: the map follows it from where it came down.
        gesture.moved = true;
        pan = { at: { x: gesture.x, y: gesture.y }, from: frame() };
      }
      if (touches.size > 1 && gesture) gesture.moved = true;
      if (pan) movePan();
      return;
    }
    if (!swipe || swipe.id !== picked) return;
    const steps = Math.trunc((e.clientX - swipe.x) / 40);
    if (steps !== swipe.done) {
      turnPicked(steps - swipe.done);
      swipe.done = steps;
      swipe.moved = true;
    }
  }, { signal: off.signal });
  const lift = (e) => {
    swiped = !!swipe?.moved;
    swipe = null;
    if (!touches.delete(e.pointerId)) return;
    // The fingers left on the map go on moving it from where they are.
    pan = touches.size && gesture?.moved ? { at: middle(), from: frame() } : null;
    if (touches.size) return;
    const tap = gesture && !gesture.moved && gesture.fingers === 1 && e.type === "pointerup";
    const at = gesture;
    gesture = null;
    if (!tap) return void (lastTap = null);
    const now = performance.now();
    const near = (p) => p && now - p.t <= DOUBLE_TAP_MS && Math.hypot(at.x - p.x, at.y - p.y) <= DOUBLE_TAP_PX;
    // On the held fitting a tap turns it at once; a quick second tap there takes that turn back and switches the view,
    // so a double tap means the whole board everywhere (E-103, E-151).
    if (at.held) {
      if (near(lastTap) && lastTap.held) {
        lastTap = null;
        turnPicked(-1);
        return void tapMap();
      }
      turnPicked(1);
      return void (lastTap = { t: now, x: at.x, y: at.y, held: true });
    }
    // The second tap of a double tap whose first tap already brought the close-up back: nothing more.
    if (near(swallow)) return void ((swallow = null), (lastTap = null));
    swallow = null;
    // From the whole board a single tap brings the close-up back (E-109); the second tap of a double tap is then
    // swallowed, so a double tap does the same.
    if (whole && view?.fronts?.[view.seat]?.status === "running") {
      lastTap = null;
      swallow = { t: now, x: at.x, y: at.y };
      return void tapMap();
    }
    // From the close-up only a double tap switches (E-103): two taps within 300 ms, close together.
    if (near(lastTap)) {
      lastTap = null;
      tapMap();
    } else lastTap = { t: now, x: at.x, y: at.y };
  };
  root.addEventListener("pointerup", lift, { signal: off.signal });
  root.addEventListener("pointercancel", lift, { signal: off.signal });
  function middle() {
    const all = [...touches.values()];
    return { x: all.reduce((n, p) => n + p.x, 0) / all.length, y: all.reduce((n, p) => n + p.y, 0) / all.length };
  }
  /**
   * A tap on the map (E-094): the close-up becomes the whole board, and the whole board the close-up around your front,
   * centred on its cell again. The map takes no other taps (a fitting always goes on the cell your front faces). With
   * your front out of play the map shows the whole board; a tap there only centres it again.
   */
  function tapMap() {
    const me = view?.fronts?.[view.seat];
    if (!me) return;
    tapped = true;
    if (me.status === "running") whole = !whole;
    pinned = null;
    placeMap(true);
    render();
  }
  function movePan() {
    const now = middle();
    const k = 300 / map.getBoundingClientRect().width / pan.from.scale; // screen px → board units
    const dx = (now.x - pan.at.x) * k, dy = (now.y - pan.at.y) * k;
    // The map is turned: turn the fingers' movement back into the board's directions.
    const a = (-mapTurn() * Math.PI) / 180;
    const bx = dx * Math.cos(a) - dy * Math.sin(a), by = dx * Math.sin(a) + dy * Math.cos(a);
    const clamp = (v, m) => Math.max(-m, Math.min(m, v));
    pinned = { x: clamp(pan.from.x - bx, SPAN.x), y: clamp(pan.from.y - by, SPAN.y) };
    glideTo = null;
    placeMap();
  }

  root.addEventListener("click", async (e) => {
    const fit = e.target.closest(".cpd-fit");
    if (fit) {
      if (swiped) return void (swiped = false); // the swipe turned it already
      const id = Number(fit.dataset.id);
      if (id === picked) turnPicked(1);
      else {
        picked = id;
        tellSelection();
        render();
      }
      return;
    }
    if (e.target.closest(".cpd-left")) return turnPicked(-1);
    if (e.target.closest(".cpd-right")) return turnPicked(1);
    if (e.target.closest(".cpd-place") && view?.myTurn && picked !== null && !sending) {
      clearTimeout(settle);
      sending = true;
      render();
      const r = await ctx.send("place", { id: picked, rot: rotOf(picked), move: view.moveNo });
      sending = false;
      if (r?.ok) ctx.vibrate?.(30);
      render();
    }
  }, { signal: off.signal });

  return {
    update(v, _events, i) {
      view = v;
      info = i;
      render();
    },
    destroy() {
      gone = true;
      clearTimeout(settle);
      off.abort();
    },
  };
}
