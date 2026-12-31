// Leeward's phone: the tile to lay, the land around it (the same map as the board's, turned as the player sees the
// table), a small map to jump about, and the buttons to turn, lay and plant.
import { esc, playerColor, remainingMs, ROT, useStyles } from "/shared/board-kit.js";
import { banner, mapView } from "./assets/mapview.js";
import { tileUrl } from "./assets/shape.js";
import { otherOf, tileOf } from "./assets/carry.js";
import { flagsOf, fullNote, longPress, mod4, paidNote, passWord, placeOf, plantButtons, plantMarks, ranked, shortWay, story } from "./assets/told.js";
import { swapAhead } from "./assets/ahead.js";
import { tileSign } from "./assets/sign.js";
import { oneWay } from "./assets/about.js";
import { before, lightMs } from "./assets/begin.js";

// What a player may set for this phone alone; it stays on the phone.
const KEY = "leeward-phone";
const CHOICES = {
  size: ["Map", { small: "Small", middle: "Medium", large: "Large" }, "middle"],
  look: ["Picture", { painted: "Painted", simple: "Simple tiles" }, "painted", "Simple tiles are quicker on an old phone."],
  tall: ["Height of the map", { low: "Low", normal: "Normal", high: "High" }, "normal"],
  follow: ["New tiles", { on: "Go there", off: "Stay here" }, "on", "Whether the map goes to each tile that is laid."],
  hand: ["Lay it", { right: "Right", left: "Left" }, "right", "The side of your thumb."],
  buzz: ["Vibration", { on: "On", off: "Off" }, "on"],
  points: ["The story", { on: "Show", off: "Hide" }, "on"],
  mist: ["Mist", { on: "Show", off: "Hide" }, "on"],
  edges: ["Tiles' edges", { on: "Show", off: "Hide" }, "on"],
};
const kept = () => { try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; } };

export function mount(root, ctx) {
  useStyles("/games/leeward/assets/map.css");
  useStyles("/games/leeward/deck.css");
  root.innerHTML = `<div class="cqd"><div class="cqd-top"><button type="button" class="cqd-other" hidden></button><div class="cqd-tile"></div><div class="cqd-say"><div class="cqd-who"></div><div class="cqd-sub"></div></div><div class="cqd-end"><div class="cqd-count"></div><div class="cqd-clock"></div></div></div>
    <div class="cqd-map"></div><div class="cqd-bar"></div><div class="cqd-foot"><div class="cqd-houses"></div><button type="button" class="cqd-gear" aria-label="Settings for this phone" aria-expanded="false">⚙</button></div><div class="cqd-log"></div><div class="cqd-set" hidden></div></div>`;
  const $ = (s) => root.querySelector(s);
  const off = new AbortController(); // takes the listeners on the page's own elements off again
  let view = null, info = null, first = true, handTile = null, handTurn = 0, sent = false, shown = null;
  let own = kept();
  // A long press opens no menu for a picture, a double tap doesn't zoom, and nothing gets selected.
  for (const n of ["contextmenu", "selectstart", "dragstart", "dblclick"]) root.firstElementChild.addEventListener(n, (e) => e.preventDefault());
  const pref = (k) => (CHOICES[k][1][own[k]] ? own[k] : CHOICES[k][2]);
  const buzz = (ms) => pref("buzz") === "on" && ctx.vibrate?.(ms);
  const place = () => view.aim && view.places.find((q) => q.x === view.aim.x && q.y === view.aim.y);
  // A swap shows at once (E-304); what follows goes to the table after it.
  const ahead = swapAhead({ show: (v) => draw(v, [], info), send: async () => (await ctx.send("swap", null))?.ok !== false });
  const tell = async (name, payload) => { await ahead.settled(); return ctx.send(name, typeof payload === "function" ? payload() : payload); };
  const aim = (p, turn) => tell("aim", { x: p.x, y: p.y, turn });
  const land = mapView($(".cqd-map"), {
    calm: true,
    color: (seat) => playerColor(info, seat),
    layer: root.firstElementChild,
    free: true,
    onGrab: grab,
    onTile: (x, y, at) => (x === null || view.phase === "start" ? sign.close() : sign.show(x, y, at)),
    onHold(on) { if (on) buzz(10); else if (view) look(false, false, 0.6); },
    onPlace(x, y) {
      if (!view.myTurn || view.phase !== "lay") return;
      const p = view.places.find((q) => q.x === x && q.y === y);
      if (!p) return;
      // One tap turns it at once, two quick ones lay it as it lay before them (where that ends the turn, only the button does).
      if (view.aim && view.aim.x === x && view.aim.y === y) {
        const was = tap;
        tap = was && Date.now() - was.at < 300 ? null : { at: Date.now(), aim: view.aim, ends: view.ends };
        if (tap) return void (p.turns.length > 1 && turn());
        if (!was.ends) return void send("lay", () => ({ ...was.aim, moves: view.moves }));
        if (p.turns.length > 1) aim(p, was.aim.turn);
        $("[data-do=lay]")?.animate([{}, { transform: "scale(1.1)" }, {}], { duration: 420 });
        return;
      }
      buzz(10);
      aim(p, p.turns.includes(view.aim?.turn) ? view.aim.turn : p.turns[0]);
    },
  });
  let tap = null; // the tap before: when, and how the tile lay
  const sign = tileSign(root.firstElementChild, { onClose: () => unmark(), view: () => view, land, color: (seat) => playerColor(info, seat), place: (x, y) => { const p = land.onScreen(x, y), m = $(".cqd-map"); return { x: m.offsetLeft + p.x, y: m.offsetTop + p.y, size: p.size }; }, room: () => { const m = $(".cqd-map"), all = root.firstElementChild; return { x0: 4, y0: m.offsetTop + 4, x1: all.clientWidth - 4, y1: Math.max(m.offsetTop + m.clientHeight + 190, all.clientHeight) }; } });
  // A tap on the tile in hand says what it is; a finger that moves takes it.
  $(".cqd-tile").addEventListener("click", () => {
    if (!handTile || land.held() || view.phase === "over") return;
    sign.hand(handTile, handAt(), true);
  });
  const handAt = () => { const r = $(".cqd-tile").getBoundingClientRect(), all = root.firstElementChild.getBoundingClientRect(); return { x: r.left + r.width / 2 - all.left, y: r.top + r.height / 2 - all.top, size: r.width }; };
  /** The phone's own settings: how the map looks and lies. */
  function dress() {
    const d = $(".cqd");
    d.dataset.tall = pref("tall"); d.dataset.hand = pref("hand"); $(".cqd-log").hidden = pref("points") === "off";
    // The pictures are as fine as the screen shows them, up to a point.
    const sharp = Math.min(3, window.devicePixelRatio || 1);
    land.setScene(pref("look") === "simple" ? { plain: true, mist: pref("mist") === "on" } : { life: false, res: Math.min(256, Math.round((tileSize() * sharp) / 32) * 32), detail: 72, edges: pref("edges") === "on", mist: pref("mist") === "on" });
  }
  const tileSize = () => Math.max(56, Math.min(120, $(".cqd-map").clientWidth / { small: 5.6, middle: 4.2, large: 3.1 }[pref("size")]));
  function drawSet() {
    $(".cqd-set").innerHTML = `<h3>This phone</h3>${Object.entries(CHOICES).map(([k, [label, values, , hint]]) => `<div class="cqd-row"><span>${label}${hint ? `<small>${hint}</small>` : ""}</span><div role="group" aria-label="${label}">${Object.entries(values).map(([v, name]) => `<button type="button" data-set="${k}" data-value="${v}" aria-pressed="${pref(k) === v}">${name}</button>`).join("")}</div></div>`).join("")}<button type="button" class="primary" data-close>Done</button>`;
  }
  root.addEventListener("click", (e) => {
    const gear = e.target.closest(".cqd-gear"), b = e.target.closest("[data-set]"), el = $(".cqd-set");
    if (b) { own = { ...own, [b.dataset.set]: b.dataset.value }; try { localStorage.setItem(KEY, JSON.stringify(own)); } catch { /* it holds for now */ } dress(); if (view) look(false); drawSet(); }
    if (gear || e.target.closest("[data-close]")) { el.hidden = !el.hidden; $(".cqd-gear").setAttribute("aria-expanded", String(!el.hidden)); if (!el.hidden) drawSet(); }
  }, { signal: off.signal });
  const turn = () => { const p = place(); if (p) aim(p, p.turns[(p.turns.indexOf(view.aim.turn) + 1) % p.turns.length]); };
  function grab(what, el) {
    return tileOf(what, el, { now: () => ({ view, mine: !!view?.myTurn }), act: (name, payload) => { if (name === "aim" && payload.x !== undefined) buzz(10); tell(name, payload); }, home: $(".cqd-tile"), lies: () => handTurn * 90, turn: mod4(handTurn - seenTurn()) });
  }
  $(".cqd-tile").addEventListener("pointerdown", (e) => { const t = e.button ? null : grab("hand", e.target); if (t) land.carry(e, t); });
  async function send(name, payload) {
    if (name === "swap" && payload === null) return void (ahead.swap() && buzz(20));
    if (sent) return;
    sent = true;
    buzz(20);
    await tell(name, payload);
    sent = false;
  }
  $(".cqd-bar").addEventListener("click", (e) => {
    const b = e.target.closest("button"), d = b?.dataset;
    if (!b || !view) return;
    if (d.go) {
      const k = view.aim ? view.places.findIndex((q) => q.x === view.aim.x && q.y === view.aim.y) : d.go === "1" ? -1 : 0, n = view.places.length, p = view.places[(k + Number(d.go) + n) % n];
      aim(p, p.turns.includes(view.aim?.turn) ? view.aim.turn : p.turns[0]);
    }
    if (d.do === "turn") turn();
    if (d.do === "lay") send("lay", () => ({ ...view.aim, moves: view.moves }));
    if (d.do === "lift") send("lift", null);
    if (d.do === "pass") send("pass", null);
    if (d.part !== undefined) send("plant", { part: d.part === "tower" ? "tower" : Number(d.part) });
    if (d.recall) send("recall", { tile: d.recall });
  });
  for (const e of [$(".cqd-bar"), land.marksEl]) longPress(e, (d) => (view?.phase === "plant" && view.myTurn ? placeOf(view, d) : null), (p, ms) => { if (!ms) buzz(10); land.tell([p], { ms, points: true }); }, off.signal);
  land.marksEl.addEventListener("click", (e) => { const m = e.target.closest("[data-mark], [data-home]"); if (!m || !view.myTurn) return; m.dataset.home ? send("recall", { tile: m.dataset.home }) : send("plant", { part: m.dataset.mark === "tower" ? "tower" : Number(m.dataset.mark) }); });
  $(".cqd-other").addEventListener("pointerdown", (e) => {
    const t = e.button || land.held() ? null : otherOf({ now: () => ({ view, mine: !!view?.myTurn }), act: send, home: $(".cqd-other"), hand: $(".cqd-tile"), turn: mod4(-seenTurn()), offer: land.offer });
    if (t) land.carry(e, t);
  });
  // A line of the story: the map goes there and lights it up, on this phone only. At the end, a player: all their points.
  $(".cqd-log").addEventListener("click", (e) => { const l = e.target.closest("[data-line]"); if (l) { sign.close(); unmark(); land.tell([view.log[Number(l.dataset.line)]]); } });
  const unmark = () => { shown = null; land.pick(null); for (const e of root.querySelectorAll(".cqd-houses .shown")) e.classList.remove("shown"); };
  $(".cqd-houses").addEventListener("click", (e) => {
    const b = e.target.closest("[data-seat]");
    if (!b || !view || view.phase === "start") return;
    const seat = Number(b.dataset.seat), again = shown === seat;
    sign.close(); unmark();
    if (again) return land.tell([]);
    // Only here: the table and the other phones show nothing of it (Klaus).
    const list = flagsOf(view, seat);
    shown = seat; b.classList.add("shown");
    land.tell(list, { ms: 0, points: true });
    if (view.phase !== "over") land.pick({ seat, color: playerColor(info, seat), tiles: new Set(list.flatMap((p) => p.tiles)) });
  });
  $(".cqd-other").addEventListener("click", () => view?.myTurn && !land.held() && send("swap", null));
  const clock = setInterval(() => { const ms = info ? remainingMs(info, "turn") : null; $(".cqd-clock").textContent = ms === null ? "" : `${Math.ceil(ms / 1000)} s`; }, 250);

  /** The table's quarter turn and the edge this player looks from: up on the phone is away from them on the table. */
  // (The board's corner arrows turn its panels, not the map.)
  const angle = () => view.quarter * 90 - ROT[info.viewEdge ?? "south"];
  const seenTurn = () => Math.round(angle() / 90);
  /** `to`: at the newest tile; else where the player has moved it. */
  function look(to, instant = false, r = 1.1) {
    const at = view.map.at(-1), size = tileSize();
    land.look({ size, angle: angle(), mini: true, ...(to && !view.aim ? { x: at.x, y: at.y } : {}) }, instant);
    if (view.aim) land.reach(view.aim.x, view.aim.y, r);
    if (view.phase === "over") land.finale(1800, view.quarter);
  }

  function draw(v, events, i) {
    const was = view;
    view = v; info = i;
    const h = v.houses.find((x) => x.seat === v.seat), at = v.map.at(-1), laid = !was || was.map.length !== v.map.length;
    if (v.myTurn && !was?.myTurn && events.length) buzz(60);
    land.show(v, { mine: v.myTurn, fresh: events.length > 0 && !i.shownOnBoard });
    if (first) dress();
    if (!land.busy()) look(laid && (first || v.myTurn || pref("follow") === "on"), first);
    first = false;
    if (!i.shownOnBoard) for (const p of events.flatMap((e) => (e.name === "paid" ? e.data.paid : []))) if (p.points) land.points(p.tile, `+${p.points}`, playerColor(i, p.seat), 200, paidNote(v, p));

    if (v.tile !== handTile) { handTile = v.tile; handTurn = 0; $(".cqd-tile").innerHTML = v.tile ? `<img src="${tileUrl(v.tile)}" alt="The tile to lay" draggable="false">` : ""; if (was && was.turn === v.turn) sign.swapped(v.tile, handAt(), true); }
    if (v.aim && !(was?.aim && was.aim.turn === v.aim.turn && was.tile === v.tile)) handTurn = shortWay(handTurn, v.aim.turn + seenTurn());
    $(".cqd-tile").style.setProperty("--turn", `${handTurn * 90}deg`);
    $(".cqd-tile").classList.toggle("cqd-dim", v.phase !== "lay" || !!v.aim);
    $(".cqd-tile").classList.toggle("cqd-grip", v.myTurn && v.phase === "lay");
    const lays = v.phase === "lay";
    $(".cqd-who").innerHTML = v.phase === "over" ? "The sea is charted" : v.phase === "start" ? "Who begins?" : v.myTurn ? (lays ? "Your tile" : v.choices.length ? "Plant a flag?" : "Nothing to claim here") : `<span style="color:${playerColor(i, v.turn)}">${esc(v.turnName)}</span> ${lays ? "lays a tile" : "may plant"}`;
    const several = place()?.turns.length > 1;
    $(".cqd-sub").textContent = v.phase === "over" ? "" : v.phase === "start" ? "The table chooses on the board." : !v.myTurn ? "" : !lays ? `${h.left} in hand` : oneWay(v) ? `${oneWay(v)}, so it fits in one way only.` : v.places.length === 1 ? `It fits in one place only${several ? ": tap it to turn it" : ""}.` : v.aim ? (several ? "Drag it on, or tap it to turn." : "You can drag it on.") : v.onRiver ? "The current goes on. Drag it to a place." : "Drag it to a place.";
    $(".cqd-count").innerHTML = `<b>${v.pile}</b> left${v.phase === "lay" || v.phase === "plant" ? `<small>Round ${v.round} of ${v.rounds}</small>` : ""}`;
    const other = $(".cqd-other");
    other.hidden = !v.other; // it keeps its place, so that the own tile keeps its
    if (v.other && other.dataset.tile !== v.other) { other.dataset.tile = v.other; other.innerHTML = `<img src="${tileUrl(v.other)}" alt="" draggable="false"><span>⇄</span>`; other.setAttribute("aria-label", "Take the open tile instead"); }
    other.disabled = !v.myTurn || !lays || !v.otherPlaces.length;
    $(".cqd-map").classList.toggle("cq-ask-aim", v.myTurn && v.phase === "lay" && !!v.aim); $(".cqd-map").classList.toggle("cq-ask-last", v.myTurn && v.phase === "plant");
    if (was && (was.map.length !== v.map.length || was.phase !== v.phase)) { sign.close(); if (shown !== null) { unmark(); land.tell([]); } }
    if (v.phase !== "over" && was?.phase === "over") { unmark(); land.tell([]); }
    let bar = "";
    if (v.myTurn && lays) bar = `<button data-go="-1" aria-label="Place before">‹</button><button data-go="1" aria-label="Next place">›</button><button data-do="turn" ${several ? "" : "disabled"}>⟳ Turn</button><button class="primary" data-do="lay" ${v.aim ? "" : "disabled"}>Lay it</button>`;
    else if (v.myTurn && v.phase === "plant") bar = `${fullNote(v)}${plantButtons(v, playerColor(i, v.turn))}<button data-do="pass">${passWord(v)}</button><button data-do="lift">↺ Move it again</button>`;
    const el = $(".cqd-bar");
    if (el.dataset.html !== bar) { el.innerHTML = bar; el.dataset.html = bar; el.classList.toggle("cqd-lay", v.myTurn && lays); }
    land.marks(v.phase === "plant" && v.myTurn ? plantMarks(v, playerColor(i, v.turn)) : []);
    const lines = story(v, (seat) => playerColor(i, seat), (p, name) => `${p.points === undefined ? banner(playerColor(i, p.seat)) : `<b>+${p.points}</b>`} <strong>${name}</strong> <span>${esc(p.why)}</span>`, 12), log = $(".cqd-log");
    if (log.dataset.html !== lines) { log.innerHTML = lines; log.dataset.html = lines; }
    $(".cqd-houses").innerHTML = ranked(v).map((x) => `<div class="${x.seat === v.turn ? "on" : ""}${x.seat === shown ? " shown" : ""}" data-seat="${x.seat}" style="--c:${playerColor(i, x.seat)}"><span>${esc(x.name)}</span><b>${x.score}</b>${v.phase === "over" ? "" : `<i>${banner(playerColor(i, x.seat))}${x.left}</i>`}</div>`).join("");
  }
  // While the light on the board looks for who begins, the phone doesn't tell (E-327).
  let next = null, wait = 0;
  return {
    update(v, events, i) {
      const begins = events.find((e) => e.name === "begins")?.data;
      if (begins) {
        next = { events: [] };
        clearTimeout(wait);
        wait = setTimeout(() => { const n = next; next = null; draw(ahead.table(n.v), n.events, n.i); }, lightMs(v.houses, begins));
      }
      if (next) { next = { v, i, events: [...next.events, ...events] }; return void draw(before(v), [], i); }
      draw(ahead.table(v), events, i);
    },
    destroy() { off.abort(); clearTimeout(wait); sign.close(false); clearInterval(clock); land.destroy(); },
  };
}
