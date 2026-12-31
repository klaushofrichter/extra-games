// Leeward's board: the growing map in the middle, the tile to lay and the pile on the left, the houses' points on the right.
import { esc, localFrame, playerColor, remainingMs, seatPlates, touchScroll, useStyles } from "/shared/board-kit.js";
import { banner, FLIGHT, mapView } from "./assets/mapview.js";
import { tileUrl } from "./assets/shape.js";
import { barPlace, spotFor } from "./assets/bar.js";
import { otherOf, tileOf } from "./assets/carry.js";
import { tileSign } from "./assets/sign.js";
import { counters, tilesSheet } from "./assets/left.js";
import { oneWay } from "./assets/about.js";
import { before, BEGINS_MS, lightSteps } from "./assets/begin.js";
import { celebrate, SHOW, winnersOf } from "./assets/winner.js";
import { BOARD_STEPS, bounds, fit, foldWidth, whole } from "./assets/fit.js";
import { CUES, inView, LARGE, LARGE_CLOCK } from "./assets/guests.js";
import { flagsOf, fullNote, longPress, mod4, paidNote, passWord, placeOf, plantButtons, plantMarks, ranked, shortWay, story } from "./assets/told.js";
import { beach, cue, loadSounds } from "./assets/sounds.js";

const TILT = 7; // degrees
const OUT = 24; // px
const RIM = 130; // px, as deep as the players' boxes stand at the board's edge

export function mount(root, ctx) {
  useStyles("/games/leeward/assets/map.css");
  useStyles("/games/leeward/board.css");
  root.insertAdjacentHTML("beforeend", `<div class="cq-back"></div><div class="cq-board"><div class="cq-map"></div>
    <section class="cq-panel cq-hand"><div class="cq-who"></div><button type="button" class="cq-again" hidden>See the winner again</button><div class="cq-tilebox"></div><div class="cq-pile"><button type="button" class="cq-other" hidden></button><button type="button" class="cq-count" disabled><b></b><span></span></button></div><i class="cq-rest"></i><div class="cq-round"></div><div class="cq-clock"></div></section>
    <section class="cq-panel cq-houses"></section>
    ${["west", "east"].map((s) => `<div class="cq-spin cq-${s}"><button type="button" data-spin="-1" aria-label="Turn the map to the left">⟲</button><button type="button" data-spin="1" aria-label="Turn the map to the right">⟳</button><button type="button" data-near hidden><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6.2"/><path d="M14.8 14.8 21 21M7 10h6"/><path class="cq-plus" d="M10 7v6"/></svg></button></div>`).join("")}
    <section class="cq-panel cq-log"><h3>Story</h3><div class="cq-lines"></div></section>
    <div class="cq-bar" hidden></div></div><div class="cq-upper"></div>`);
  const upper = root.lastElementChild, box = upper.previousElementSibling, back = box.previousElementSibling, $ = (s) => box.querySelector(s), mapEl = $(".cq-map"), bar = $(".cq-bar");
  const off = new AbortController(); // takes the listeners outside the board's own elements off again
  let view = null, info = null, handTurn = 0, handTile = null, until = 0, first = true, own = null, light = null, loose = null, party = null, shown = null;
  const mine = () => !!view && info.controlSeats.includes(view.turn);
  const act = (name, payload) => ctx.act(view.turn, name, payload);
  /** The map's quarter turns as this board's own side sees them: the corner arrows turn the panels, never the map (E-284). */
  const seenTurn = () => quarter() - Math.round(info.rotation / 90);

  const land = mapView(mapEl, {
    color: (seat) => playerColor(info, seat),
    onLook: () => placeBar(),
    miniHost: box,
    layer: box,
    hand: $(".cq-tilebox"),
    onGrab: grab,
    onSight: (what) => { if (what === "gull") return gulls(1.5); for (const [name, at] of LARGE[what]?.cues ?? CUES[what] ?? []) cue(info, name, at); },
    view: inSight,
    onHold(on) { if (!on && view) lie(); drawBar(); },
    onPlace(x, y) {
      if (!mine() || view.phase !== "lay") return;
      const p = view.places.find((q) => q.x === x && q.y === y);
      if (!p) return;
      const here = view.aim && view.aim.x === x && view.aim.y === y;
      if (here) return tapped(p);
      act("aim", { x, y, turn: p.turns.includes(view.aim?.turn) ? view.aim.turn : p.turns[0] });
    },
    // (a large guest of the sea says who it is; else the tile)
    onTile: (x, y, at) => (at && land.life()?.guestAt(...at) ? sign.tell(land.life().guestAt(...at)) : x === null || view?.phase === "start" ? sign.close() : sign.show(x, y, at)),
  });
  // A tap on the tile being tried turns it at once, two quick ones lay it as it lay before them (Klaus). Where that would end the turn without a
  // choice to take it back, only the button does, and shows itself.
  let tap = null; // the tap before: when, and how the tile lay
  function tapped(p) {
    const was = tap;
    tap = was && Date.now() - was.at < 300 ? null : { at: Date.now(), aim: view.aim, ends: view.ends };
    if (!tap) {
      if (!was.ends) return void act("lay", { ...was.aim, moves: view.moves });
      if (p.turns.length > 1) act("aim", was.aim);
      return void bar.animate([{ transform: `${bar.style.transform} scale(1)` }, { transform: `${bar.style.transform} scale(1.12)` }, { transform: `${bar.style.transform} scale(1)` }], { duration: 420, easing: "ease-in-out" });
    }
    if (p.turns.length > 1) act("aim", { ...view.aim, turn: p.turns[(p.turns.indexOf(view.aim.turn) + 1) % p.turns.length] });
  }
  /** The players' boxes, the panels and the buttons, as the board's side sees them: what is told or asked never lies on them. */
  function keepOut() { return [...root.querySelectorAll(".kit-plate, .cq-panel, .cq-spin, .cq-mini:not([hidden])")].map(lies).filter((r) => r.x1 > r.x0); }
  function lies(e) {
      const f = localFrame(box), m = box.getBoundingClientRect(), cx = m.left + m.width / 2, cy = m.top + m.height / 2;
      const r = e.getBoundingClientRect(), a = f(r.left - cx, r.top - cy), b = f(r.right - cx, r.bottom - cy), X = box.clientWidth / 2, Y = box.clientHeight / 2;
      return { x0: X + Math.min(a.x, b.x), y0: Y + Math.min(a.y, b.y), x1: X + Math.max(a.x, b.x), y1: Y + Math.max(a.y, b.y) };
  }
  /** Whether a place shows whole: under none of the boxes, windows and buttons, and at the end not in the outer rim either (E-331). */
  function inSight() {
    const covers = [...keepOut(), ...[...root.querySelectorAll(".cq-sign:not(.cq-gone), .cq-tally section"), ...document.querySelectorAll("#corners .corner, #lobby-button, #result-button, #stats-button, #flip-button, #settings-button, #tools-button")].map(lies).filter((r) => r.x1 > r.x0)];
    return (x, y) => { const p = land.onScreen(x, y); return inView({ x: mapEl.offsetLeft + p.x, y: mapEl.offsetTop + p.y, size: p.size }, covers, { w: box.clientWidth, h: box.clientHeight }, view?.phase === "over" ? RIM : 0); };
  }
  // The sign stands in a layer of its own, over the players' boxes: where it finds no other place it hides them for a moment (Klaus).
  const sign = tileSign(upper, { clear: keepOut, onClose: unmark, view: () => view, land, color: (seat) => playerColor(info, seat), place: (x, y) => { const p = land.onScreen(x, y); return { x: mapEl.offsetLeft + p.x, y: mapEl.offsetTop + p.y, size: p.size }; }, room: () => ({ x0: mapEl.offsetLeft + 6, y0: mapEl.offsetTop + 6, x1: mapEl.offsetLeft + mapEl.clientWidth - 6, y1: mapEl.offsetTop + mapEl.clientHeight - 6 }) });
  function grab(what, el) {
    return tileOf(what, el, { now: () => ({ view, mine: mine() }), act: (name, payload) => mine() && act(name, payload), home: $(".cq-tilebox"), box: $(".cq-hand"), lies: () => handTurn * 90 + TILT, tilt: TILT, turn: mod4((loose?.turn ?? handTurn) - seenTurn()), began: dropLoose, stay });
  }
  // Let go anywhere on the board, the tile lies there until it is taken again, from there or from the hand.
  function stay(img, turn, from) {
    loose = { img, turn: turn + seenTurn(), from, tile: view.tile, since: Date.now() };
    img.addEventListener("pointerdown", (e) => { const t = e.button ? null : grab("hand", img); if (t) land.carry(e, t); });
    setTimeout(tidy, 800);
    dim();
  }
  function dropLoose() { loose?.img.remove(); loose = null; dim(); }
  /** It goes when the turn is over or the tile was put on the map, e.g. on the phone (what comes in just after it was let go is older). */
  function tidy() {
    if (!loose) return;
    const a = view.aim, f = loose.from, young = Date.now() - loose.since < 700;
    if (!mine() || view.tile !== loose.tile) return dropLoose();
    // Taken up from where it was tried or laid, and the table still has it there: it is told that the tile lies beside the map.
    if (a && f && !loose.told && a.x === f.x && a.y === f.y && Date.now() - loose.since < 4000) { loose.told = true; loose.since = Date.now(); return void act("aim", {}); }
    if (!young && (a || view.phase !== "lay")) dropLoose();
  }
  const dim = () => { $(".cq-tilebox").classList.toggle("cq-laid", view.phase !== "lay" || !!view.aim || !!loose); land.hideAim(!!loose); };
  $(".cq-tilebox").addEventListener("pointerdown", (e) => { const t = e.button ? null : grab("hand", e.target); if (t) land.carry(e, t); });
  // A tap on it says what it is; a finger that moves takes it.
  $(".cq-tilebox").addEventListener("click", () => {
    if (!handTile || land.held() || view.phase === "over") return;
    sign.hand(handTile, handAt());
  });
  const handAt = () => { const r = lies($(".cq-tilebox")); return { x: (r.x0 + r.x1) / 2, y: (r.y0 + r.y1) / 2, size: r.x1 - r.x0 }; };

  // The tiles still to come, for everybody, when an AI player counts them (E-318).
  const sheet = tilesSheet(upper), counted = () => view.phase !== "over" && counters(info).length > 0;
  $(".cq-count").addEventListener("click", () => { if (!view || !counted()) return; sign.close(); sheet.show(view, info); });

  $(".cq-other").addEventListener("pointerdown", (e) => {
    const t = e.button || land.held() ? null : otherOf({ now: () => ({ view, mine: mine() }), act, home: $(".cq-other"), hand: $(".cq-tilebox"), turn: mod4(-seenTurn()), offer: land.offer });
    if (t) land.carry(e, t);
  });
  $(".cq-other").addEventListener("click", () => mine() && view.phase === "lay" && view.otherPlaces.length && !land.held() && act("swap", null));

  // ---------- turning the map: by these buttons only ----------
  // The table's board turns it for all who sit there and their phones; a remote board, or one without players, for itself.
  const shared = () => !info.remote && !info.over && view.phase !== "over" && info.controlSeats.length > 0;
  const quarter = () => own ?? view.quarter;
  box.addEventListener("click", (e) => {
    const b = e.target.closest("[data-spin]");
    if (!b || !view || light) return;
    const q = quarter() + Number(b.dataset.spin);
    if (shared()) { own = null; ctx.act(info.controlSeats[0], "spin", { quarter: q }); }
    else { own = q; stand.free(); lie(); lean(); }
  });

  // ---------- who begins: tap a seat, or leave it to chance ----------
  const canPick = () => view?.phase === "start" && !light && info.controlSeats.length > 0;
  const pick = (seat) => ctx.act(info.controlSeats[0], "pick", { seat });
  const onPlate = (e) => {
    const plate = view && !light && e.target.closest(".kit-plate");
    if (!plate) return;
    const seat = info.players.filter((p) => p.seat !== null && info.seatPositions[p.seat])[[...plate.parentElement.children].indexOf(plate)]?.seat;
    if (seat === undefined) return;
    if (view.phase !== "start") showFlags(seat);
    else if (canPick()) pick(view.pick === seat ? null : seat);
  };
  root.addEventListener("click", onPlate, { signal: off.signal });
  /** Chance: a light runs round the seats, slower and slower, and stops at the house that begins. */
  function runLight({ seat, chance }) {
    const seats = view.houses.map((h) => h.seat), n = seats.length, steps = lightSteps(n, seats.indexOf(seat), chance);
    light = { seat, at: chance ? seats[0] : seat, done: !chance };
    steps.forEach((wait, i) => timers.push(setTimeout(() => { light.at = seats[(i + 1) % n]; light.done = i + 1 === steps.length; if (info) light.done ? cue(info, "conch") : cue(info, "drip", 0, 0.7); plates(); }, wait)));
    const all = (steps.at(-1) ?? 0) + BEGINS_MS;
    timers.push(setTimeout(() => { const n = next; light = next = null; board.update(n.v, n.events, n.i); }, all));
    until = Date.now() + all;
  }
  /** The first turn, kept back until the light has stopped: its tile may lie on the map at once, where it fits in one way only (E-327). */
  let next = null;
  // ---------- how it looks and sounds here ----------
  const waves = beach();
  loadSounds();
  /** A gull calls, sometimes another answers; `after` seconds from now. */
  function gulls(after = 0) {
    const n = 1 + Math.floor(Math.random() * 3);
    cue(info, `gull${n}`, after + Math.random());
    if (Math.random() < 0.4) cue(info, `gull${(n % 3) + 1}`, after + 2 + Math.random() * 1.5, 0.6);
  }
  // Where no gulls are seen (a calm sea, or a painted one) one is heard now and then, if the waves are.
  const calls = setInterval(() => { if (info && info.prefs?.waves !== false && (info.prefs?.life === "calm" || !land.life()) && Math.random() < 0.4) gulls(); }, 30_000);
  const LOOKS = { light: "Light chart", chart: "Sea chart", dusk: "Chart at dusk", deck: "Ship's deck", night: "Deep blue" };
  function dress(i) {
    const p = i.prefs ?? {}, k = Math.min(2, Math.max(1, (box.getBoundingClientRect().width || 1920) / (Math.abs(i.rotation) === 90 ? 1080 : 1920) * (window.devicePixelRatio || 1)));
    back.className = `cq-back cq-${LOOKS[p.look] ? p.look : "chart"}`;
    land.setScene({ life: p.life !== "still", calm: p.life === "calm", edges: p.edges !== false, mist: p.mist !== false, res: k > 1.3 ? 256 : 192, detail: 96, sharp: k > 1.3 ? 1.5 : 1 });
    land.setTone({ light: 1, chart: 0.6, dusk: 0.25, deck: 0.45, night: 0.2 }[LOOKS[p.look] ? p.look : "chart"]);
    waves.set(i, p.waves !== false);
  }
  const timers = [];
  function plates() {
    root.classList.add("cq-boxes"); root.classList.toggle("cq-choosing", canPick());
    const at = light ? light.at : view.phase === "start" ? view.pick : view.turn;
    // The boxes stand a little nearer to the edge than the platform puts them, in line with the panels (Klaus).
    const near = Object.fromEntries(Object.entries(info.seatPositions).map(([s, p]) => [s, { ...p, x: p.x + (p.rot === 90 ? -OUT : p.rot === -90 || p.rot === 270 ? OUT : 0), y: p.y + (p.rot === 0 ? OUT : Math.abs(p.rot) === 180 ? -OUT : 0) }]));
    // Beside a side of the table where nobody sits the round arrows go to the edge themselves.
    const sits = (rot) => info.players.some((p) => p.seat !== null && info.seatPositions[p.seat] && mod4(Math.round(info.seatPositions[p.seat].rot / 90)) === rot);
    for (const [cls, own] of [[".cq-west", 1], [".cq-east", 3]]) $(cls).classList.toggle("cq-free", !sits(mod4(own + Math.round(info.rotation / 90))));
    seatPlates(root, { ...info, seatPositions: near }, (seat) => {
      const h = view.houses.find((x) => x.seat === seat);
      if (!h) return "";
      if (light ? light.done && at === seat : view.phase === "start" && at === seat) return `<span class="cq-first">begins</span>`;
      if (view.phase === "over" && winnersOf(view.houses).includes(h)) return `<span class="cq-first">wins</span> · ${h.score} points`;
      if (view.phase === "over") return `${h.score} points`; // (every flag has come home by then)
      return canPick() ? "Tap to begin" : `${h.score} points · ${h.left} ${h.left === 1 ? "flag" : "flags"}`;
    }, { active: at ?? -1 });
  }

  // ---------- the story: flags planted, points and what they were for ----------
  // A tap shows the place on the map, with the flags that stood there.
  $(".cq-lines").addEventListener("click", (e) => { const l = e.target.closest("[data-line]"); if (l) { sign.close(); unmark(); land.tell([view.log[Number(l.dataset.line)]]); } });
  function drawLog() {
    const el = $(".cq-lines"), html = story(view, (seat) => playerColor(info, seat), (p, name) => {
      if (p.points === undefined) return `${banner(playerColor(info, p.seat))}<span><strong>${name}</strong> ${esc(p.why)}</span>`;
      const [what, why] = esc(p.why).split(": ");
      return `<b>+${p.points}</b> <strong>${name}</strong><span><em>${what}</em> ${why}</span>`;
    }) || `<p>Flags, points and what they were for are told here.</p>`;
    if (el.dataset.html === html) return;
    el.innerHTML = html; el.dataset.html = html; el.scrollTop = 0;
    touchScroll(el);
  }
  // A tap on a player, in the list or on their box at the edge, shows their flags and what each holds now, at the end where
  // all of their points came from; until the next tap or tile, and during the
  // game for SHOW_MS at most (Klaus).
  const SHOW_MS = 10_000;
  let hiding = 0;
  function unmark() { clearTimeout(hiding); shown = null; land.pick(null); for (const e of box.querySelectorAll(".cq-house.shown")) e.classList.remove("shown"); }
  function showFlags(seat) {
    if (!view || view.phase === "start" || !view.houses.some((h) => h.seat === seat)) return;
    const again = shown === seat;
    sign.close(); unmark();
    if (again) return land.tell([]);
    const list = flagsOf(view, seat);
    shown = seat;
    box.querySelector(`.cq-house[data-seat="${seat}"]`)?.classList.add("shown");
    land.tell(list, { ms: 0, points: true });
    if (view.phase !== "over") land.pick({ seat, color: playerColor(info, seat), tiles: new Set(list.flatMap((p) => p.tiles)) });
    if (view.phase !== "over") hiding = setTimeout(() => { if (shown === seat) { unmark(); land.tell([]); } }, SHOW_MS);
  }
  $(".cq-houses").addEventListener("click", (e) => { const row = e.target.closest("[data-seat]"); if (row) showFlags(Number(row.dataset.seat)); });

  // ---------- a swipe across the table, for those who know: the large guests in turn (Klaus) ----------
  // It may end a little beside the panel, or on a tile that lies over it.
  $(".cq-hand").addEventListener("pointerdown", (e) => {
    if (e.button > 0 || e.target.closest(".cq-tilebox, .cq-other, .cq-again")) return;
    const began = Date.now(), up = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up);
      const r = $(".cq-houses").getBoundingClientRect(), { clientX: x, clientY: y } = ev;
      if (ev.type === "pointerup" && Date.now() - began < 8000 && x > r.left - 40 && x < r.right + 40 && y > r.top - 40 && y < r.bottom + 40) land.life()?.surprise();
    };
    for (const n of ["pointerup", "pointercancel"]) window.addEventListener(n, up, { signal: off.signal });
  });

  // ---------- the magnifier: the largest tiles, and back to what fits ----------
  root.addEventListener("click", (e) => {
    if (!e.target.closest("[data-near]") || !view || land.held()) return;
    near = !near;
    sign.close(); lie(true); drawBar();
    if (near && view.aim) land.look({ x: view.aim.x, y: view.aim.y });
  }, { signal: off.signal });

  // ---------- the winner ----------
  const PARTY = 4200; // after the sea has grown
  function cheer() {
    party?.stop();
    const all = winnersOf(view.houses).map((h) => ({ name: h.name, score: h.score, color: playerColor(info, h.seat) }));
    sign.close(); unmark(); land.tell([]);
    cue(info, "conch"); cue(info, "marimba", 1.3); cue(info, "chime", 2.8); gulls(3.4);
    party = celebrate(box, all, view.houses.length, { onEnd() { party = null; until = Math.min(until, Date.now() + 600); early?.(); } });
  }
  let early = null; // ends the wait for the celebration when it was tapped away
  $(".cq-again").addEventListener("click", () => view?.phase === "over" && cheer());

  const clock = setInterval(() => {
    const ms = info ? remainingMs(info, "turn") : null;
    $(".cq-clock").textContent = ms === null ? "" : `${Math.ceil(ms / 1000)} s`;
  }, 250);

  bar.addEventListener("click", (e) => {
    const b = e.target.closest("button"), d = b?.dataset;
    if (!b || !view) return;
    if (d.start !== undefined) return void ctx.skipTimer?.("start");
    if (d.chance !== undefined) return void pick(null);
    if (d.do === "turn") { const p = view.places.find((q) => q.x === view.aim.x && q.y === view.aim.y); act("aim", { ...view.aim, turn: p.turns[(p.turns.indexOf(view.aim.turn) + 1) % p.turns.length] }); }
    if (d.do === "lay") act("lay", { ...view.aim, moves: view.moves });
    if (d.do === "lift") act("lift", null);
    if (d.do === "pass") act("pass", null);
    if (d.part !== undefined) act("plant", { part: d.part === "tower" ? "tower" : Number(d.part) });
    if (d.recall) act("recall", { tile: d.recall });
  });
  // A long press only shows what a button or a letter is about (Klaus).
  for (const e of [bar, land.marksEl]) longPress(e, (d) => (view?.phase === "plant" && mine() ? placeOf(view, d) : null), (p, ms) => land.tell([p], { ms, points: true, follow: true }), off.signal);
  // While a finger rests on a choice, the place it is about glows.
  let hinted = false;
  const hint = (e) => { const p = view?.phase === "plant" && placeOf(view, e.target.closest("button").dataset); hinted = !!p; land.tell(p ? [p] : [], { ms: 2500, follow: false, points: true }); };
  bar.addEventListener("pointerover", (e) => e.pointerType === "mouse" && e.target.closest("[data-part], [data-recall]") && hint(e));
  bar.addEventListener("pointerleave", () => view?.phase === "plant" && land.tell([]));
  land.marksEl.addEventListener("click", (e) => { const m = e.target.closest("[data-mark], [data-home]"); if (!m || !mine()) return; m.dataset.home ? act("recall", { tile: m.dataset.home }) : act("plant", { part: m.dataset.mark === "tower" ? "tower" : Number(m.dataset.mark) }); });

  // ---------- the buttons, near the tile they are about (assets/bar.js) ----------
  const stand = barPlace(bar, box);
  LARGE_CLOCK.start(Date.now());
  /** More buttons than the board is wide, as from east or west: they take two lines (E-300). */
  function foldBar() {
    if (bar.hidden) return;
    const w = foldWidth([...bar.children].map((e) => e.offsetWidth), box.clientWidth - 24);
    bar.style.maxWidth = w ? `${w}px` : "";
  }
  // Its size changed (it folded, the letters' font came): it stands anew.
  const barSize = new ResizeObserver(() => { foldBar(); placeBar(); });
  barSize.observe(bar);
  function placeBar() {
    if (bar.hidden || !view) return;
    const t = view.phase === "lay" ? view.aim : view.map.at(-1);
    if (!t) return;
    const ox = mapEl.offsetLeft, oy = mapEl.offsetTop, p = land.onScreen(t.x, t.y), l = land.lies();
    const key = [t.x, t.y, l.tiles.length, l.flags.length, Math.round(l.size), Math.round(l.angle), ...(land.busy() ? [] : [Math.round(l.x * 4), Math.round(l.y * 4)])].join();
    stand.follow({ x: ox + p.x, y: oy + p.y }, key, (w, h) => {
      const at = (x, y) => { const q = land.onScreen(x, y, true); return { x: ox + q.x, y: oy + q.y, size: q.size }; }, me = at(t.x, t.y);
      const room = { x0: ox + 6, y0: oy + 6, x1: ox + mapEl.clientWidth - 6, y1: oy + mapEl.clientHeight - 6 }, spot = spotFor(w, h, me, l.tiles.map((q) => at(q.x, q.y)), l.flags.map((f) => at(f.x, f.y)), room, keepOut());
      return spot ? { x: spot.x - me.x, y: spot.y - me.y } : { x: 0, y: me.size / 2 + 16 + h / 2 };
    });
  }
  function drawBar() {
    let html = "";
    if (!view || light || land.held() || loose) html = ""; // nothing to press while the tile is on its way
    else if (view.phase === "start") {
      const name = view.houses.find((h) => h.seat === view.pick)?.name;
      html = `<span>${name ? `<b>${esc(name)}</b> begins` : canPick() ? "Who begins? Tap a player’s box, or" : "Who begins?"}</span>${name && canPick() ? `<button data-chance>By chance</button>` : ""}${info.boardControl ? `<button class="primary" data-start>${name ? "Start" : "Let chance decide"}</button>` : ""}`;
    }
    else if (mine() && view.phase === "lay" && view.aim) {
      const p = view.places.find((q) => q.x === view.aim.x && q.y === view.aim.y);
      html = `${oneWay(view) ? `<span>${oneWay(view)}</span>` : ""}${p?.turns.length > 1 ? `<button data-do="turn">⟳ Turn</button>` : ""}<button class="primary" data-do="lay">Lay it here</button>`;
    } else if (mine() && view.phase === "plant") {
      html = `${fullNote(view)}${plantButtons(view, playerColor(info, view.turn))}<button data-do="pass">${passWord(view)}</button><button data-do="lift">↺ Move the tile</button>`;
    }
    if (bar.dataset.html !== html) { bar.innerHTML = html; bar.dataset.html = html; }
    bar.hidden = !html;
    foldBar();
    // Only the tile the buttons are about breathes, and only while they are there.
    mapEl.classList.toggle("cq-ask-aim", !!html && view.phase === "lay");
    mapEl.classList.toggle("cq-ask-last", !!html && view.phase === "plant");
    if (!html) { stand.gone(); if (hinted) { hinted = false; land.tell([]); } }
    land.marks(view.phase === "plant" && mine() && html ? plantMarks(view, playerColor(info, view.turn)) : []);
    placeBar();
  }

  /** Where the map lies: as large as it fits, in the middle, or scrolled to the newest tile. `to`: go to the middle again. */
  let near = false; // the tiles at their largest, whatever fits (Klaus)
  function lie(to = false, instant = false) {
    const v = view, r = room(), over = v.phase === "over", b = over ? land.close(v.quarter) : bounds(v.map), // at the end every island and bridge shows whole, the added ones too
       auto = over ? { size: whole(b, r, quarter()), scroll: false } : fit(b, r, quarter()), at = v.map.at(-1);
    // The magnifier is there while the map isn't at its largest by itself.
    const can = !over && auto.size < BOARD_STEPS[0];
    near &&= can;
    for (const e of root.querySelectorAll("[data-near]")) { e.hidden = !can; e.classList.toggle("on", near); e.setAttribute("aria-label", near ? "The whole map" : "Look closer"); }
    const q = near ? { size: BOARD_STEPS[0], scroll: true } : auto;
    const goal = { size: q.size, angle: seenTurn() * 90, mini: q.scroll };
    if (!q.scroll) Object.assign(goal, { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 });
    else if (to) Object.assign(goal, { x: at.x, y: at.y });
    land.look(goal, instant);
    if (v.aim && q.scroll) land.reach(v.aim.x, v.aim.y);
    mapEl.classList.toggle("cq-scrolls", q.scroll);
    // At the end the land lies in the middle of the whole board, and the sea grows over the rest.
    mapEl.classList.toggle("cq-finale", over);
    if (over) land.finale(instant ? 300 : 1800, v.quarter);
  }
  /** The tile in hand, a little askew: something to take. The map turns without it; taken, it goes to the map as it lies here. */
  function lean() { $(".cq-tilebox").style.setProperty("--turn", `${handTurn * 90 + (mine() && view.phase === "lay" ? TILT : 0)}deg`); }
  function room() {
    return { width: 1500, height: 832 }; // on the table, whichever edge the panels face
  }

  const board = {
    update(v, events, i) {
      const begins = events.find((e) => e.name === "begins")?.data;
      if (begins) next = { events: [] };
      if (next) { next = { v, i, events: [...next.events, ...events.filter((e) => e.name !== "begins")] }; events = []; v = before(v); }
      const was = view, turned = info && info.rotation !== i.rotation;
      view = v; info = i;
      // The next turn, or another view of the map: buttons somebody moved stand by their tile again (E-301).
      if (was && (was.turn !== v.turn || was.quarter !== v.quarter || turned)) stand.free();
      for (const e of [box, upper]) { e.style.setProperty("--turn", `${i.rotation}deg`); e.classList.toggle("cq-side", Math.abs(i.rotation) === 90); }
      const fresh = events.length > 0;
      if (was && (was.map.length !== v.map.length || was.phase !== v.phase)) { if (!sign.guest()) sign.close(); if (shown !== null) { unmark(); land.tell([]); } }
      land.show(v, { mine: mine(), fresh });
      // The panels face another edge: the map stays as it lies on the table, and so does the tile in hand on its panel.
      if (turned) { sign.close(false); land.look({ angle: seenTurn() * 90 }, true); stand.gone(); }
      if (!land.busy()) lie(!was || was.map.length !== v.map.length, first || turned);
      first = false;

      const laid = events.find((e) => e.name === "laid")?.data, flew = !!laid && !(was?.aim && was.aim.x === laid.x && was.aim.y === laid.y);
      const paid = events.flatMap((e) => (e.name === "paid" ? e.data.paid : [])), many = new Map();
      for (const p of paid) if (p.points) { const n = many.get(p.tile) ?? 0; many.set(p.tile, n + 1); land.points(p.tile, `+${p.points}`, playerColor(i, p.seat), (flew ? FLIGHT : 350) + n * 450, paidNote(v, p)); }
      const wait = flew ? FLIGHT / 1000 - 0.05 : 0, lands = events.some((e) => e.name === "laid");
      if (lands) { cue(i, `splash${1 + (v.map.length % 3)}`, wait); if (laid.tile === "lake") cue(i, "gurgle", wait + 0.4); until = Date.now() + (flew ? FLIGHT + 950 : 650); }
      else if (v.aim && was && !(was.aim && was.aim.x === v.aim.x && was.aim.y === v.aim.y && was.aim.turn === v.aim.turn)) cue(i, "drip", 0, 0.6);
      if (events.some((e) => e.name === "planted")) { cue(i, "flag"); until = Math.max(until, Date.now() + 500); }
      if (many.size) {
        const kinds = new Set(paid.filter((p) => p.points).map((p) => p.source));
        if (kinds.has("town")) cue(i, "wave", wait + 0.2);
        if (kinds.has("road")) cue(i, "knock", wait + 0.15);
        cue(i, kinds.has("town") || kinds.has("road") ? "marimba" : "chime", wait + 0.35);
        until = Date.now() + (flew ? FLIGHT : 0) + 1500;
      }
      // The last tile, then the sea grows, then the winner.
      if (v.phase === "over" && was && was.phase !== "over") { const after = PARTY + (flew ? FLIGHT : 0); timers.push(setTimeout(() => view?.phase === "over" && cheer(), after)); until = Date.now() + after + SHOW + 500; }
      if (v.phase !== "over") { party?.stop(); if (was?.phase === "over") { unmark(); land.tell([]); } }
      $(".cq-again").hidden = v.phase !== "over";

      // The tile in hand.
      const c = v.turn >= 0 ? playerColor(i, v.turn) : "#d6a94a";
      $(".cq-hand").style.setProperty("--c", c);
      $(".cq-who").innerHTML = v.phase === "over" ? "The sea is charted" : v.phase === "start" ? "A new sea" : `<b>${esc(v.turnName)}</b> ${v.phase === "lay" ? "lays a tile" : v.choices.length ? "may plant a flag" : "may cash in"}`;
      if (v.tile !== handTile) { handTile = v.tile; handTurn = 0; $(".cq-tilebox").innerHTML = v.tile ? `<img src="${tileUrl(v.tile)}" alt="The tile to lay" draggable="false">` : ""; if (was && was.turn === v.turn) sign.swapped(v.tile, handAt()); }
      if (v.aim && !(was?.aim && was.aim.turn === v.aim.turn && was.tile === v.tile)) handTurn = shortWay(handTurn, v.aim.turn + seenTurn());
      lean();
      tidy();
      dim();
      $(".cq-tilebox").classList.toggle("cq-grip", v.phase === "lay" && mine());
      const count = $(".cq-count b"), left = String(v.pile);
      if (count.textContent !== left) { count.textContent = left; if (was) count.animate([{ transform: "scale(1.25)", color: "#ffe08a" }, {}], { duration: 420, easing: "ease-out" }); }
      $(".cq-count span").textContent = `${v.pile === 1 ? "tile" : "tiles"} left`;
      $(".cq-count").disabled = !counted();
      sheet.update(v, i, counted());
      $(".cq-round").textContent = v.phase === "lay" || v.phase === "plant" ? `Round ${v.round} of ${v.rounds}` : "";
      $(".cq-rest").style.setProperty("--p", v.pile / v.total);
      const other = $(".cq-other");
      other.hidden = !v.other;
      if (v.other && other.dataset.tile !== v.other) { other.dataset.tile = v.other; other.innerHTML = `<img src="${tileUrl(v.other)}" alt="" draggable="false"><span>⇄</span>`; other.setAttribute("aria-label", "Take the open tile instead"); }
      other.disabled = !(mine() && v.phase === "lay" && v.otherPlaces.length);
      const rows = ranked(v).map((h) => `<div class="cq-house${h.seat === v.turn ? " on" : ""}${h.seat === shown ? " shown" : ""}" data-seat="${h.seat}" style="--c:${playerColor(i, h.seat)}"><span class="cq-name">${esc(h.name)}</span><b>${h.score}</b>${v.phase === "over" ? "" : `<span class="cq-left" aria-label="${h.left} flags in hand">${banner(playerColor(i, h.seat)).repeat(h.left)}</span>`}</div>`).join("");
      if ($(".cq-houses").dataset.html !== rows) { $(".cq-houses").innerHTML = rows; $(".cq-houses").dataset.html = rows; }
      if (begins) runLight(begins);
      drawBar();
      drawLog();
      dress(i);
      plates();
    },
    settings({ info: now, setPrefs }) {
      const p = now?.prefs ?? {};
      return [
        { type: "choice", label: "The sea", value: ["calm", "still"].includes(p.life) ? p.life : "full", options: [{ value: "full", label: "Alive", hint: "Waves, wind in the palms, fish, and now and then a visitor" }, { value: "calm", label: "Calm", hint: "Waves and wind, but no visitors, birds or clouds" }, { value: "still", label: "A picture", hint: "Nothing moves: for a slow computer" }], onChange: (x) => setPrefs({ life: x }) },
        { type: "choice", label: "Table and mist", value: LOOKS[p.look] ? p.look : "chart", options: Object.entries(LOOKS).map(([value, label]) => ({ value, label })), onChange: (x) => setPrefs({ look: x }) },
        { type: "toggle", label: "Waves and wind to hear", hint: "With the table's sound on", value: p.waves !== false, onChange: (on) => setPrefs({ waves: on }) },
        { type: "toggle", label: "Mist where nobody has been", value: p.mist !== false, onChange: (on) => setPrefs({ mist: on }) },
        { type: "toggle", label: "Show the tiles' edges", value: p.edges !== false, onChange: (on) => setPrefs({ edges: on }) },
      ];
    },
    async whenIdle() {
      await land.rest();
      const ms = until - Date.now();
      if (ms > 0) await new Promise((ok) => { const t = setTimeout(ok, ms); early = () => { early = null; clearTimeout(t); setTimeout(ok, 500); }; });
    },
    destroy() { off.abort(); barSize.disconnect(); party?.stop(); clearTimeout(hiding); sign.close(false); clearInterval(clock); root.classList.remove("cq-choosing", "cq-boxes"); timers.forEach(clearTimeout); land.destroy(); waves.stop(); clearInterval(calls); back.remove(); box.remove(); upper.remove(); },
  };
  return board;
}
