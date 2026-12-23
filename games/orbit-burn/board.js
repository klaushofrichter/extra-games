// Orbit Burn's board: the track around a free middle, the ships, and two squares in the middle, one with
// what happens now and one with the last moves; each turns on its spot to the side the game faces. The players' boxes show ship, place, fuel and cards. The moves of
// a round arrive together and are shown one after another.
import { esc, playerColor, remainingMs, seatPlates, useStyles } from "/shared/board-kit.js";
import { slingBoard } from "/shared/sling.js";
import { shape, trackSVG } from "/games/orbit-burn/assets/maps.js";
import { backHTML, fuelHTML, modHTML, MODS, moveHTML, shipSVG } from "/games/orbit-burn/assets/parts.js";

const X0 = 100, Y0 = 116, STEP = 210;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const nth = (n) => `${n}${["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? "th"}`;

export function mount(root, ctx) {
  useStyles("/games/orbit-burn/assets/shared.css");
  useStyles("/games/orbit-burn/board.css");
  root.innerHTML = `<div class="ob-root" data-orbit-burn><svg class="ob-map" viewBox="0 0 1920 1080"><defs><marker id="ob-tip" markerWidth="4" markerHeight="4" refX="2" refY="2" orient="auto"><path d="M0 0L4 2 0 4z" fill="#5fb0b8"/></marker></defs>
    <g transform="translate(${X0} ${Y0})"><g class="ob-ground"></g><g class="ob-targets"></g><g class="ob-ships"></g></g></svg><div class="ob-square now"></div><div class="ob-square past"></div></div>`;
  const box = root.querySelector(".ob-root"), $ = (s) => box.querySelector(s);
  let view = null, info = null, map = "", gone = false, running = false, said = ["", ""], words = null, said2 = "", ticking = null;
  const queue = [], waiters = [], ships = new Map();
  let faces = []; // the round's cards, also after a ship has moved
  const reduced = () => !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const sling = slingBoard(box, { render: () => backHTML, size: { w: 76, h: 110 } });

  // ---------- plates ----------
  /** The boxes sit close to the edge, so that the map keeps its size. */
  const plates = () => Object.fromEntries(Object.entries(info.seatPositions ?? {}).map(([seat, p]) => [seat, { ...p, x: p.edge === "east" ? 1920 - 52 : p.edge === "west" ? 52 : p.x, y: p.edge === "south" ? 1080 - 52 : p.edge === "north" ? 52 : p.y }]));
  const shipOf = (seat) => view.ships.findIndex((s) => s.seat === seat);
  function plateText(seat) {
    const i = shipOf(seat), s = view.ships[i];
    if (!s) return "";
    const card = s.card ?? faces[i]?.card, face = card !== null && card !== undefined && view.phase === "move";
    return `<svg class="ob-face ob-ship" viewBox="-46 -46 92 92"><g transform="rotate(-32)">${shipSVG}</g></svg><span class="ob-place">${s.place < 0 ? "–" : s.position || ""}</span><div class="ob-low">${fuelHTML(s.gauge, s.fueled)}</div>
      <div class="ob-slot a ${face ? (s.card === null ? "done" : "") : s.picked ? "" : "empty"}">${face ? moveHTML(card) : s.picked ? backHTML : ""}</div><div class="ob-slot b ${s.mods ? "" : "empty"}">${s.mods ? (s.mod ? modHTML(s.mod) : backHTML) : ""}</div>`;
  }
  const colour = (i) => playerColor(info, view.ships[i].seat);

  // ---------- the track ----------
  function drawMap() {
    if (map === view.map) return;
    map = view.map;
    const s = shape(map), sign = s.station.sign, a = ((sign.angle % 180) + 180) % 180;
    $(".ob-ground").innerHTML = `${trackSVG(map)}<text class="ob-sign" transform="translate(${sign.x} ${sign.y}) rotate(${a > 90 ? a - 180 : a})">REFUEL</text>`;
  }
  const pose = (space) => { const p = shape(view.map).spaces[space]; return { x: p.x, y: p.y, a: p.angle }; };
  const css = (p) => `translate(${p.x}px, ${p.y}px) rotate(${p.a}deg)`;
  function shipEl(i) {
    let el = ships.get(i);
    if (!el) {
      el = document.createElementNS("http://www.w3.org/2000/svg", "g");
      el.setAttribute("class", "ob-ship");
      el.innerHTML = `<g transform="scale(${view.map.startsWith("grave") ? 0.84 : 1})">${shipSVG}</g>`;
      $(".ob-ships").append(el);
      ships.set(i, el);
    }
    el.style.color = colour(i);
    return el;
  }
  function place(i, space, shown = true) {
    const el = shipEl(i);
    el.pose = pose(space);
    el.style.transform = css(el.pose);
    el.style.opacity = shown ? "1" : "0";
  }
  async function glide(i, poses, ms) {
    const el = shipEl(i), all = [el.pose];
    // Turn the short way from one space to the next.
    for (const p of poses) { const last = all.at(-1); all.push({ ...p, a: last.a + ((((p.a - last.a) % 360) + 540) % 360) - 180 }); }
    if (all.length > 1 && !reduced()) await el.animate(all.map((p) => ({ transform: css(p) })), { duration: ms * poses.length, easing: "ease-in-out" }).finished.catch(() => {});
    el.pose = all.at(-1);
    el.style.transform = css(el.pose);
  }

  // ---------- the squares in the middle ----------
  function say() {
    const v = view, name = (i) => v.ships[i]?.name ?? "?";
    if (v.phase === "grid") return `Race ${v.raceNo}: the grid is drawn`;
    if (v.phase === "result" || v.phase === "over") return `${name(v.ships.findIndex((s) => s.place === 1))} wins the race`;
    if (v.phase === "pick") { const left = v.ships.filter((s) => s.place === 0 && !s.picked); return left.length === 1 ? `${left[0].name} is choosing a card` : "Choose a card on your phone"; }
    return v.moving >= 0 ? `${name(v.moving)}: where to?` : "The ships move";
  }
  function drawWindow(text) {
    words = text ?? null; // kept, so that the squares can turn in the middle of a move
    text ??= say();
    const v = view, rot = info.rotation ?? 0, end = v.phase === "result" || v.phase === "over", first = rot === 180 || rot === 90 ? 1 : -1;
    const lap = Math.min(v.laps, Math.max(1, ...v.ships.map((s) => s.line)));
    const row = (i, right, note = "") => `<div style="--c:${colour(i)}"><span>${esc(v.ships[i].name)}</span><em>${esc(note)}</em><b>${right}</b></div>`;
    const list = end
      ? v.ships.map((s, i) => ({ s, i })).sort((a, b) => (a.s.place < 0 ? 99 : a.s.place) - (b.s.place < 0 ? 99 : b.s.place)).map(({ s, i }) => row(i, `+${v.won[i] ?? 0}`, s.place > 0 ? nth(s.place) : "out"))
      : v.past.slice(-8).reverse().map((p) => row(p.ship, p.card || 1, [p.note, p.mod ? MODS[p.mod].name : ""].filter(Boolean).join(", ")));
    const now = `<div class="ob-say">${esc(text)}</div><div class="ob-facts"><div>Round<b>${v.round}</b></div><div>Lap<b>${lap} <small>of ${v.laps}</small></b></div>${v.races > 1 ? `<div>Race<b>${v.raceNo} <small>of ${v.races}</small></b></div>` : ""}</div>${v.phase === "result" ? `<button type="button" data-next>Next race <span></span></button>` : ""}`;
    const past = `<div class="ob-head">${end ? "Result" : "Last moves"}</div>${list.join("")}`;
    // The reader's first square is the left or the upper one, whichever side they sit on.
    [[$(".ob-square.now"), now, first], [$(".ob-square.past"), past, -first]].forEach(([el, markup, side], k) => {
      el.style.transform = `translate(-50%, -50%) translateX(${side * 162}px) rotate(${rot}deg)`;
      if (markup !== said[k]) { said[k] = markup; el.innerHTML = markup; }
    });
  }
  function drawTargets() {
    const v = view, open = v.moving >= 0 && v.phase === "move", mine = open && (info.controlSeats ?? []).includes(v.ships[v.moving].seat), rot = info.rotation ?? 0;
    const markup = open && v.targets.length > 1 ? v.targets.map((t, k) => { const s = shape(v.map).spaces[t]; return s ? `<g class="ob-target" data-to="${t}" ${mine ? "" : 'style="cursor:default"'}><path d="${s.d}"/><g transform="translate(${s.x} ${s.y}) rotate(${rot})"><circle r="17"/><text>${"ABCDEFGHIJKL"[k]}</text></g></g>` : ""; }).join("") : "";
    if (markup !== said2) { said2 = markup; $(".ob-targets").innerHTML = markup; }
  }
  function draw() {
    drawMap();
    if (view.phase !== "move") faces = [];
    view.ships.forEach((s, i) => place(i, s.space, s.place === 0));
    seatPlates(box, { ...info, seatPositions: plates() }, plateText, { active: view.moving >= 0 && view.phase === "move" ? view.ships[view.moving].seat : null });
    drawWindow();
    drawTargets();
  }

  // ---------- what happened ----------
  async function show(e, next) {
    const d = e.data ?? {};
    if (e.name === "grid") {
      view = next;
      drawMap();
      view.ships.forEach((s, i) => place(i, s.space, false));
      drawWindow();
      for (const i of view.grid) { if (gone) return; const el = shipEl(i); el.style.opacity = "1"; if (!reduced()) await el.animate([{ opacity: 0, transform: `${css(el.pose)} scale(3)` }, { opacity: 1, transform: css(el.pose) }], { duration: 420, easing: "ease-in" }).finished.catch(() => {}); await wait(120); }
    } else if (e.name === "picked") {
      const s = next.ships[d.ship], p = plates()[s.seat];
      if (p) sling.fly(s.seat, { item: {}, to: { x: p.x, y: p.y, angle: p.rot, scale: 0.6 } }).catch(() => {});
    } else if (e.name === "reveal") {
      faces = d.picks.map((p) => p && { card: p.card });
      view = { ...view, phase: "move", moving: -1, targets: [], ships: view.ships.map((s, i) => ({ ...s, card: d.picks[i]?.card ?? null, picked: false })) };
      seatPlates(box, { ...info, seatPositions: plates() }, plateText);
      drawWindow("The cards are shown");
      drawTargets();
      await wait(1100);
    } else if (e.name === "move") {
      const s = view.ships[d.ship];
      view = { ...view, moving: -1, targets: [], past: [...view.past, { ship: d.ship, card: d.card, mod: d.mod ?? undefined, note: d.note }], ships: view.ships.map((x, i) => (i === d.ship ? { ...x, card: null, mod: d.mod ?? x.mod, fueled: d.fueled, gauge: d.gauge, space: d.path.at(-1) ?? x.space } : x)) };
      seatPlates(box, { ...info, seatPositions: plates() }, plateText, { active: s.seat });
      drawTargets();
      drawWindow(d.note === "blocked" ? `${s.name} is blocked` : d.note === "refueled" ? `${s.name} refuels` : d.finish ? `${s.name} is over the line!` : `${s.name} flies ${d.card || 1}${d.mod ? ` with ${MODS[d.mod].name}` : ""}`);
      if (d.note === "blocked" && !reduced()) { const el = shipEl(d.ship); await el.animate([0, 5, -5, 4, 0].map((x) => ({ transform: `${css(el.pose)} translateX(${x}px)` })), { duration: 380 }).finished.catch(() => {}); }
      await glide(d.ship, d.path.map(pose), STEP);
      if (d.finish || d.out) { const el = shipEl(d.ship), p = el.pose, r = (p.a * Math.PI) / 180; if (!reduced()) await el.animate([{ transform: css(p), opacity: 1 }, { transform: css({ ...p, x: p.x + 190 * Math.cos(r), y: p.y + 190 * Math.sin(r) }), opacity: 0 }], { duration: 650, easing: "ease-in" }).finished.catch(() => {}); el.style.opacity = "0"; }
      await wait(d.path.length ? 160 : 420);
    }
  }
  async function run() {
    if (running) return;
    running = true;
    while (queue.length && !gone) {
      const { v, events } = queue.shift();
      try { for (const e of events) { if (gone) break; await show(e, v); } } catch (err) { console.error(err); }
      if (gone) break;
      view = v;
      draw();
    }
    running = false;
    waiters.splice(0).forEach((f) => f());
  }
  box.addEventListener("click", (e) => {
    const t = e.target.closest?.("[data-to]");
    if (t && view?.moving >= 0) { const seat = view.ships[view.moving].seat; if ((info.controlSeats ?? []).includes(seat)) ctx.act(seat, "go", { to: Number(t.dataset.to) }); }
    if (e.target.closest?.("[data-next]")) ctx.skipTimer("next");
  });
  ticking = setInterval(() => { const el = $("[data-next] span"), ms = info && remainingMs(info, "next"); if (el && ms !== null) el.textContent = `(${Math.ceil(ms / 1000)})`; }, 500);

  return {
    update(v, events, i) {
      const turned = view && info?.rotation !== i.rotation;
      info = i;
      sling.info?.(i);
      if (turned) { drawWindow(words); drawTargets(); }
      if (!view) { view = v; if (!events.some((e) => e.name === "grid")) draw(); }
      else if (!events.length && !running && !queue.length) { view = v; draw(); return; }
      queue.push({ v, events });
      run();
    },
    gesture: (seat, data) => sling.gesture(seat, data),
    whenIdle: () => (running || queue.length ? new Promise((r) => waiters.push(r)) : Promise.resolve()),
    destroy() { gone = true; clearInterval(ticking); sling.destroy(); waiters.splice(0).forEach((f) => f()); },
  };
}
