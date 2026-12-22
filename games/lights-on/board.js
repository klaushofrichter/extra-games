// Lights On's board (E-209, E-210): the city as a painted night map of 11 × 7 squares, the power plant in its middle, the
// seat plates on all four sides, a strip with the lights and one with the discard and the time to dawn. Every square is a
// picture in two versions, dark and lit; the lit one fades in as the current reaches it. The cable is drawn on top.
// A card flung from a phone (the platform's sling) lies loose on the board: its player drags it to a square, a player's
// box or the discard, taps it to turn it, and says Lay it. Until then it can always be taken back.
// The board may face any edge: the map stays, pictures and words turn. Reduced motion: everything only fades.
import { esc, localFrame, playerColor, remainingMs, ROT, seatPlates, svg, touchScroll, useStyles } from "/shared/board-kit.js";
import { slingBoard } from "/shared/sling.js";
import { binStack, cableSVG, cardHTML, CARDS, CELLS, cellLayers, district, DISTRICTS, drawSteps, facePos, H, ICON, isLine, layers, leanOf, maskOf, NEXT, NEXT_MS, pastText, pictureOf, PLANT, placeName, power, rolePos, routePath, starsText, terminalsSVG, W, WATCH_MS } from "/games/lights-on/assets/shared.js";
import { placeOfZone } from "/games/lights-on/assets/astro.js";
import { nightSky } from "/games/lights-on/assets/skyview.js";
import { KEY, remember } from "/games/lights-on/assets/portraits.js";
import { cityHum, cue, loadSounds, UFO } from "/games/lights-on/assets/sounds.js";

const S = 120, X0 = 300, Y0 = 120;
const middle = (cell) => ({ x: X0 + (cell % W) * S + S / 2, y: Y0 + Math.floor(cell / W) * S + S / 2 });
/** With several rounds, the last one's results stay this long before the winner is announced. */
const WINNER_MS = 15000;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export function mount(root, ctx) {
  useStyles("/games/lights-on/assets/shared.css");
  useStyles("/games/lights-on/board.css");
  loadSounds((p) => ctx.assetUrl(p));
  const hum = cityHum();
  root.innerHTML = `<div class="lo-root" data-lights-on>
    <div class="lo-dawn"></div>
    <div class="lo-city"><div class="lo-ground"></div><div class="lo-ground lit"></div><div class="lo-air"></div></div>
    <svg class="lo-wires" viewBox="0 0 ${W * S} ${H * S}" aria-hidden="true"></svg>
    <div class="lo-marks"></div>
    <div class="lo-strip left"><div class="lo-in"></div></div>
    <div class="lo-strip right"><div class="lo-in"></div></div>
    <svg class="lo-fx" viewBox="0 0 1920 1080" aria-hidden="true"></svg>
    <div class="lo-party"></div>
    <div class="lo-window lo-begin" hidden></div>
    <div class="lo-window lo-result" hidden></div>
    <div class="lo-window lo-win" hidden></div>
    <div class="lo-loose" hidden></div>
    <div class="lo-tools" hidden></div></div>`;
  const box = root.querySelector(".lo-root"), $ = (s) => box.querySelector(s);
  let view = null; // what the board shows now (moves are shown one after another)
  let info = null, rot = 0, gone = false, running = false;
  const queue = [], waiters = [];
  const reduced = () => !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const color = (seat) => playerColor(info, seat);
  const nameOf = (seat) => view?.players[seat]?.name ?? "?";
  const mayAct = (seat) => (info?.controlSeats ?? []).includes(seat) && !info.over;

  const sling = slingBoard(box, { render: (item, o) => cardHTML(o.back ? null : item?.kind, { id: item?.id, rot: 0 }), size: { w: S, h: S } });

  // ---------- the city ----------
  const cells = Array.from({ length: CELLS }, (_, c) => {
    const el = document.createElement("div"), d = district(c);
    el.className = `lo-cell ${c === PLANT ? "plant live" : d ? "district" : "empty"}`;
    el.dataset.cell = String(c);
    el.style.cssText = `left:${(c % W) * S}px;top:${Math.floor(c / W) * S}px`;
    el.innerHTML = `<div class="lo-face">${cellLayers(c)}</div>${c === PLANT ? "" : `<i class="lo-stars" style="background-position:${-(c % W) * S}px ${-Math.floor(c / W) * S}px"></i>`}${d ? `<div class="lo-label"><span>${d.name}</span></div><div class="lo-worth">${ICON.bulb}<b>${d.lights}</b></div><div class="lo-out">${ICON.fuse}<span>faulty</span></div>` : ""}`;
    $(".lo-city").appendChild(el);
    if (d) {
      // What is written on a district stands above whatever flies over it.
      el.tag = document.createElement("div");
      el.tag.className = "lo-tag";
      el.tag.style.cssText = el.style.cssText;
      el.tag.append(...el.querySelectorAll(".lo-label, .lo-worth, .lo-out"));
      $(".lo-city").appendChild(el.tag);
    }
    return el;
  });
  const wires = $(".lo-wires");
  // The plant's and the districts' terminals, where the cables meet them.
  const ends = new Map();
  for (const c of [PLANT, ...DISTRICTS.map((d) => d.cell)]) {
    const g = svg("g", { transform: `translate(${(c % W) * S + S / 2} ${Math.floor(c / W) * S + S / 2})`, class: `lo-ends${c === PLANT ? " live" : ""}`, "data-cell": c }, wires);
    g.innerHTML = terminalsSVG(c);
    ends.set(c, g);
  }
  const shown = new Map(); // square -> the line drawn there

  /** Draw the lines of `v`; `live` classes come from setPower. */
  function drawLines(v) {
    for (let c = 0; c < CELLS; c++) {
      const g = v.grid[c], key = g ? `${g.id}.${g.rot}` : "", had = shown.get(c);
      if ((had?.key ?? "") === key) continue;
      had?.wire.remove();
      shown.delete(c);
      const el = cells[c];
      el.classList.toggle("empty", !g);
      el.classList.toggle("line", !!g);
      if (!g) {
        el.classList.remove("live");
        el.querySelector(".lo-face").innerHTML = cellLayers(c);
        el.querySelector(".lo-face").style.transform = "";
        continue;
      }
      el.querySelector(".lo-face").innerHTML = layers(pictureOf(g.kind, g.id));
      el.querySelector(".lo-face").style.transform = `rotate(${g.rot * 90}deg)`;
      el.dataset.kind = g.kind;
      const wire = svg("g", { transform: `translate(${(c % W) * S + S / 2} ${Math.floor(c / W) * S + S / 2})`, class: "lo-cable", "data-cell": c }, wires);
      wire.innerHTML = cableSVG(g.kind, g.rot);
      shown.set(c, { key, wire });
    }
  }
  /** Light and darken squares; `delay(cell)` in ms makes it run along the lines. Returns the longest delay. */
  function setPower(v, delay = () => 0) {
    const pw = power(maskOf(v.grid));
    let longest = 0;
    for (let c = 0; c < CELLS; c++) {
      if (c === PLANT) continue;
      const d = district(c), on = !!pw.live[c] && !(d && c === v.faulty), el = cells[c];
      if (d) {
        el.classList.toggle("faulty", v.faulty === c);
        el.classList.toggle("reached", !!pw.live[c]);
        el.tag.classList.toggle("faulty", v.faulty === c);
      }
      if (el.classList.contains("live") === on) continue;
      const ms = reduced() ? 0 : Math.max(0, delay(c));
      longest = Math.max(longest, ms);
      el.style.setProperty("--d", `${ms}ms`);
      el.classList.toggle("live", on);
      el.tag?.classList.toggle("live", on);
      const w = shown.get(c)?.wire ?? ends.get(c);
      w?.style.setProperty("--d", `${ms}ms`);
      w?.classList.toggle("live", on);
    }
    return longest;
  }

  // ---------- the night sky (E-212) ----------
  // The real sky over the table's place at the moment the game began. The board tells the rules both once (they have no
  // clock of the day); until they are in the view, and at a table where nobody sits who could say it, it uses its own.
  const born = Date.now(), zone = placeOfZone(Intl.DateTimeFormat().resolvedOptions().timeZone) ?? {};
  let told = false, lines = null, touchedSky = 0;
  const heaven = nightSky(box, $(".lo-marks"), {
    touched: () => {
      if (ownWatch) return watchHere(true);
      if (!view?.sky.watch || !mayWatch() || Date.now() - touchedSky < 10000) return;
      touchedSky = Date.now();
      ctx.act(info.controlSeats[0], "watch", {});
    },
  });
  // Until it is wanted it is not there at all: the style sheet may come late, and then it would fade out at the start.
  heaven.element.style.opacity = "0";
  /** This board may hold the game for everybody: the table's own, with somebody sitting at it. */
  const mayWatch = () => !!info?.boardControl && (info.controlSeats ?? []).length > 0 && !info.over;
  // When the game is over the rules take nothing any more: then the sky is this board's own affair, also for a remote one.
  let ownWatch = false, ownTimer = 0;
  const watching = () => view.sky.watch || ownWatch;
  const canWatch = () => (view.phase === "over" ? !running || ownWatch : (view.phase === "playing" || view.phase === "roundEnd") && mayWatch());
  function watchHere(on) {
    clearTimeout(ownTimer);
    if (on) ownTimer = setTimeout(() => !gone && watchHere(false), WATCH_MS);
    if (on === ownWatch) return;
    ownWatch = on;
    holdWinner(on);
    drawAll(true);
  }
  function toggleSky() {
    if (view.phase === "over") return watchHere(!ownWatch);
    if (mayWatch()) view.sky.watch ? ctx.skipTimer?.("watch") : ctx.act(info.controlSeats[0], "watch", {});
  }
  const showLines = () => lines ?? info?.prefs?.skyLines !== false;
  let skyDrawn = false, fading = 0;
  function drawSky() {
    const s = view.sky, on = watching();
    if (s.at === null && !told && mayWatch()) {
      told = true;
      ctx.act(info.controlSeats[0], "night", { at: born, ...zone });
    }
    heaven.set(s.at === null ? { at: born, lat: s.lat, lon: s.lon, ...(s.zone ? zone : {}) } : s);
    heaven.face(rot);
    heaven.lines(showLines());
    box.classList.toggle("lo-nostars", info?.prefs?.skyStars === false);
    if (on || view.reveal) heaven.element.style.opacity = "";
    if (box.classList.contains("lo-watch") !== on) {
      if (skyDrawn) {
        cue(info, "swoosh");
        box.classList.add("lo-fading");
        clearTimeout(fading);
        fading = setTimeout(() => box.classList.remove("lo-fading"), 3200);
      }
      box.classList.toggle("lo-watch", on);
      heaven.close();
    }
    skyDrawn = true;
  }
  heaven.element.addEventListener("click", (e) => {
    if (!watching()) return;
    const p = toSurface(e);
    heaven.tap(p.x - X0, p.y - Y0);
  });
  $(".lo-strip.right").addEventListener("click", (e) => {
    const what = e.target.closest("[data-sky]")?.dataset.sky;
    if (what === "lines") (lines = !showLines()), heaven.lines(lines), drawStrips();
    else if (what === "watch") toggleSky();
  });

  // ---------- the portraits people chose (E-213) ----------
  // The table's own board keeps them for the next game, one after another; AI players' never.
  let keeping = Promise.resolve();
  function keepPortrait({ seat, face }) {
    const p = info?.players?.find((x) => x.seat === seat);
    if (!ctx.store || !info.boardControl || !p || p.kind !== "human") return;
    keeping = keeping.then(async () => {
      try {
        await ctx.store.set(KEY, remember(await ctx.store.get(KEY), p.name, face));
      } catch {} // the table can't be asked just now: this game goes on, the next one matches by name
    });
  }

  // ---------- plates, strips ----------
  /** The seat plates sit closer to the edge than the platform's, so that the map keeps its size. */
  function plates() {
    return Object.fromEntries(Object.entries(info.seatPositions ?? {}).map(([seat, p]) => [seat, { ...p, x: p.edge === "east" ? 1920 - 62 : p.edge === "west" ? 62 : p.x, y: p.edge === "south" ? 1080 - 60 : p.edge === "north" ? 60 : p.y }]));
  }
  /** The way a seat's cards face. */
  const seatRot = (seat) => plates()[seat]?.rot ?? 0;
  const roleName = (role) => (role === "stars" ? "Stargazer" : "Crew");
  function plateText(seat) {
    const p = view.players[seat];
    if (!p) return "";
    const r = view.reveal, role = r?.roles[seat], won = view.phase === "over" && !(view.rounds > 1 && (running || winner)) && best() > 0 && p.points === best();
    const pts = view.rounds > 1 || r ? ` · ${p.points}${r ? "" : p.points === 1 ? " pt" : " pts"}` : "";
    return `<i class="lo-facepic" style="${facePos(p.face)}"></i>${role ? `<i class="lo-role" style="${rolePos(role)}"></i>` : `<i class="lo-lamp${p.blown ? " blown" : ""}">${p.blown ? ICON.fuse : ICON.bulb}</i>`}
      ${r ? roleName(role) : p.blown ? "fuse blown" : `${p.cards} ${p.cards === 1 ? "card" : "cards"}`}${pts}${won ? `<span class="lo-badge">${ICON.trophy}Winner</span>` : begins(seat) ? `<span class="lo-badge begins">${ICON.bulb}Begins</span>` : ""}`;
  }
  const begins = (seat) => (view.phase === "starter" ? view.starter.pick === seat : !!lit?.final && lit.seat === seat);
  const best = () => Math.max(...view.order.map((x) => view.players[x].points));
  const seated = () => (info?.players ?? []).filter((p) => p.seat !== null && info.seatPositions?.[p.seat]);
  const plateOf = (seat) => box.querySelectorAll(".kit-plates > .kit-plate")[seated().findIndex((p) => p.seat === seat)] ?? null;
  function drawPlates() {
    seatPlates(box, { ...info, seatPositions: plates() }, plateText, { active: view.phase === "playing" && !view.sky.watch && !lit && view.turn >= 0 ? view.turn : null });
    const h = view.held, ok = h && !isLine(h.kind) ? h.seats : [];
    for (const p of seated()) {
      const el = plateOf(p.seat);
      if (!el) continue;
      el.dataset.seat = String(p.seat);
      el.classList.toggle("lo-dark", !!view.players[p.seat]?.blown && !view.reveal);
      el.classList.toggle("lo-target", ok.includes(p.seat));
      el.classList.toggle("lo-lit", lit?.seat === p.seat);
      el.classList.toggle("lo-first", begins(p.seat));
    }
  }
  const strips = {}; // what each side strip was last written from: a card on its way changes nothing there
  let pile = 0, airborne = 0; // the cards the bin shows: one on its way there joins it when it lands
  function drawStrips() {
    if (!airborne) pile = view.thrown;
    const v = view, bulbs = Array.from({ length: v.need }, (_, i) => `<i class="${i < v.lights ? "on" : ""}">${ICON.bulb}</i>`).join("");
    const left = `<div class="lo-part lo-lights"><b class="lo-num">${v.lights}<small> of ${v.need}</small></b><span>lights on</span><div class="lo-bulbs">${bulbs}</div></div>
      <div class="lo-part"><b class="lo-num">${v.left}</b><span>cards left</span></div>${v.rounds > 1 ? `<div class="lo-part"><span>Round</span><b class="lo-mid">${v.round} of ${v.rounds}</b></div>` : ""}
      <div class="lo-part lo-past"><span>Last moves</span><ul>${lastMoves()}</ul></div>
      ${v.phase === "over" && !running && !ownWatch ? `<div class="lo-part lo-watchers lo-again">${v.rounds > 1 ? `<button type="button" data-show="win" class="${panel === "win" ? "on" : ""}">${ICON.trophy}<span>Show the winner</span></button>` : ""}<button type="button" data-show="result" class="${panel === "result" ? "on" : ""}">${ICON.list}<span>Show the results</span></button></div>` : ""}`;
    const leftKey = `${v.round}:${v.moveNo}:${rot}|${left}`;
    if (strips.left !== leftKey) {
      strips.left = leftKey;
      $(".lo-strip.left .lo-in").innerHTML = left;
      keepScroll(v);
    }
    const night = v.left / v.total;
    const right = `<div class="lo-part lo-discard"><div role="img" aria-label="The bin: drop a card here to throw it away" class="lo-pile${pile ? " some" : ""}" data-thrown="${pile}">${ICON.bin}${binStack(pile).map(([x, y, a]) => cardHTML(null).replace("<div ", `<div style="transform:translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${a.toFixed(1)}deg)" `)).join("")}</div></div>
      <div class="lo-part lo-clock"><span>Dawn</span><div class="lo-track" style="--left:${night.toFixed(3)}"><b></b></div><span>Night</span></div>
      ${watching() || canWatch() ? `<div class="lo-part lo-watchers">${watching() ? `<button type="button" data-sky="lines" class="${showLines() ? "on" : ""}">${ICON.figure}<span>Lines</span></button>` : ""}${canWatch() ? `<button type="button" data-sky="watch" class="${watching() ? "go" : ""}">${watching() ? ICON.bulb : ICON.star}<span>${watching() ? "City view" : "Starview"}</span></button>` : ""}</div>` : ""}`;
    if (strips.right !== right) $(".lo-strip.right .lo-in").innerHTML = strips.right = right;
    $(".lo-dawn").style.opacity = String(Math.max(0, (0.75 - night) / 0.75).toFixed(2));
    for (const el of box.querySelectorAll(".lo-strip")) {
      el.classList.toggle("wide", Math.abs(rot) === 90);
      el.style.setProperty("--rot", `${rot}deg`);
    }
  }

  /** Every player's latest move, the newest first; who is on is marked, and who has not moved yet comes last. */
  function lastMoves() {
    const v = view, last = new Map();
    v.past.forEach((p, i) => last.set(p.seat, i));
    const from = Math.max(0, v.order.indexOf(v.turn));
    const seats = [...v.order].sort((a, b) => (last.get(b) ?? -1) - (last.get(a) ?? -1) || ((v.order.indexOf(a) - from + v.order.length) % v.order.length) - ((v.order.indexOf(b) - from + v.order.length) % v.order.length));
    return seats.map((s) => {
      const p = v.past[last.get(s) ?? -1];
      return `<li class="${v.phase === "playing" && v.turn === s ? "now" : ""}${p ? "" : " none"}" data-seat="${s}"><i style="background:${color(s)}"></i><span><b>${esc(nameOf(s))}</b> ${p ? esc(pastText(p, nameOf)) : "no move yet"}</span></li>`;
    }).join("");
  }
  /** One finger scrolls the last moves, however the board is turned; a new move brings the list back to its beginning. */
  let scrolled = { key: "", top: 0, left: 0 };
  function keepScroll(v) {
    const ul = $(".lo-past ul"), key = `${v.round}:${v.moveNo}:${rot}`;
    if (scrolled.key === key) (ul.scrollTop = scrolled.top), (ul.scrollLeft = scrolled.left);
    else scrolled = { key, top: 0, left: 0 };
    touchScroll(ul);
    const more = () => {
      scrolled.top = ul.scrollTop;
      scrolled.left = ul.scrollLeft;
      ul.classList.toggle("more", ul.scrollTop + ul.clientHeight < ul.scrollHeight - 2 || ul.scrollLeft + ul.clientWidth < ul.scrollWidth - 2);
    };
    ul.addEventListener("scroll", more, { passive: true });
    more();
  }
  $(".lo-strip.left").addEventListener("click", (e) => {
    const what = e.target.closest("[data-show]")?.dataset.show;
    if (what) openPanel(what);
  });

  // ---------- who begins (E-214, as in Copper Pipes) ----------
  /** The plate the light is on now: { seat, final }. */
  let lit = null;
  function drawBegin() {
    const el = $(".lo-begin"), on = view.phase === "starter", tap = on && (info.controlSeats ?? []).length > 0;
    el.hidden = !on;
    box.classList.toggle("lo-choosing", tap);
    if (!on) return void (el.innerHTML = "");
    const pick = view.starter.pick;
    el.innerHTML = `<h2>Who begins?</h2><p>${tap ? "Tap a player's box to choose who begins, or leave it to chance." : "The table chooses who begins."}</p><p class="lo-stargazers"><i class="lo-role" style="${rolePos("stars")}"></i>${starsText(view.roles, view.order.length)} The crew needs ${view.need} lights.</p>
      <p class="lo-pick">${pick === null ? `${ICON.bulb}<b>Chance decides</b>` : `<i class="lo-facepic" style="${facePos(view.players[pick].face)};--seat:${color(pick)}"></i><b>${esc(nameOf(pick))} begins</b>`}</p>
      ${info.boardControl ? `<div class="lo-buttons"><button type="button" class="go" data-begin>${ICON.ok}<span>Start</span></button></div>` : ""}`;
    el.style.transform = `translate(-50%, -50%) rotate(${rot}deg)`;
  }
  $(".lo-begin").addEventListener("click", (e) => e.target.closest("[data-begin]") && ctx.skipTimer?.("start"));
  box.addEventListener("click", (e) => {
    const seat = view?.phase === "starter" && e.target.closest(".kit-plate")?.dataset.seat;
    if (!seat || !info.controlSeats?.length) return;
    cue(info, "tick");
    ctx.act(info.controlSeats[0], "pick", { seat: Number(seat) });
  });
  /** A light runs from box to box, slowing down, and stops on the player who begins; every board shows the same. */
  async function showDraw(draw) {
    const steps = drawSteps(draw, view.order), t0 = performance.now();
    for (const st of reduced() ? steps.slice(-1) : steps) {
      const left = reduced() ? 0 : st.at - (performance.now() - t0);
      if (left > 0) await wait(left);
      if (gone) return;
      lit = st;
      drawPlates();
      cue(info, st.final ? "drawn" : "tick");
    }
    await wait(1300);
    lit = null;
    if (!gone) drawPlates();
  }

  // ---------- the loose card ----------
  // A card on its way (view.held). It lies straight only where it may be played; anywhere else it leans. Its player moves
  // it here or on the phone's map; what is shown while a finger drags it is sent on square by square, so that the
  // phone's map follows.
  let loose = null; // { key, seat, kind, card, x, y, angle, discard, want }
  let drag = null, flying = false, sending = null;
  const looseEl = $(".lo-loose"), tools = $(".lo-tools");
  const cellAt = (x, y) => {
    const cx = Math.floor((x - X0) / S), cy = Math.floor((y - Y0) / S);
    return cx >= 0 && cy >= 0 && cx < W && cy < H ? cy * W + cx : null;
  };
  /** The square where a card flung by a seat comes to lie: on the map in front of its player. */
  function landing(seat) {
    const p = plates()[seat] ?? { x: 960, y: 1020, rot: 0 }, a = ((p.rot ?? 0) * Math.PI) / 180, far = Math.abs(p.rot) === 90 ? 370 : 250;
    return cellAt(p.x + Math.sin(a) * far, p.y - Math.cos(a) * far) ?? PLANT;
  }
  /** On a player's box, a little toward the map, for a card that is meant for them. */
  function atPlate(seat) {
    const p = plates()[seat], a = ((p?.rot ?? 0) * Math.PI) / 180;
    return p ? { x: p.x + Math.sin(a) * 70, y: p.y - Math.cos(a) * 70 } : { x: 960, y: 540 };
  }
  const baseAngle = (h) => (isLine(h.kind) ? h.rot * 90 : seatRot(h.seat));
  /** What the rules will say about the card as it lies (they check again): shown at once, without waiting. */
  function judged(h) {
    const ok = isLine(h.kind) ? h.cell !== null && h.fits[h.rot].includes(h.cell) : h.cells.includes(h.cell) || h.seats.includes(h.to);
    return { ...h, ok, why: ok ? null : h.why };
  }
  const leaning = () => (view.held?.ok || loose.discard ? 0 : leanOf(loose.card));
  const poseText = (x, y, angle, scale = 1) => `translate(${x - S / 2}px, ${y - S / 2}px) rotate(${angle}deg) scale(${scale})`;
  /** An arc from one place to another over the middle of the board; to the same place, a loop out and back. */
  function arcFrames(a, b) {
    const same = Math.hypot(a.x - b.x, a.y - b.y) < 120, frames = [], n = 16;
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, in_ = Math.hypot(960 - mid.x, 540 - mid.y) || 1, ux = (960 - mid.x) / in_, uy = (540 - mid.y) / in_;
    const up = same ? 480 : 190, wide = same ? 300 : 0;
    const c1 = { x: (same ? mid.x : a.x) + ux * up - uy * wide, y: (same ? mid.y : a.y) + uy * up + ux * wide }, c2 = { x: (same ? mid.x : b.x) + ux * up + uy * wide, y: (same ? mid.y : b.y) + uy * up - ux * wide };
    const turn = (((b.angle - a.angle) % 360) + 540) % 360 - 180 + (same ? 360 : 0);
    for (let i = 0; i <= n; i++) {
      const t = i / n, u = 1 - t, q = (k) => u ** 3 * a[k] + 3 * u * u * t * c1[k] + 3 * u * t * t * c2[k] + t ** 3 * b[k];
      frames.push({ transform: poseText(q("x"), q("y"), a.angle + turn * t, 1 + 0.35 * Math.sin(Math.PI * t)) });
    }
    return { frames, ms: same ? 1100 : 900 };
  }
  async function arc(el, from, to) {
    if (reduced()) return;
    const { frames, ms } = arcFrames(from, to);
    await el.animate(frames, { duration: ms, easing: "cubic-bezier(.4, .1, .4, 1)" }).finished.catch(() => {});
  }
  const boxOf = (seat) => ({ ...atPlate(seat), angle: seatRot(seat) });

  function drawLoose() {
    if (!view.held) {
      loose = drag = null;
      looseEl.hidden = tools.hidden = true;
      return drawMarks();
    }
    const key = `${view.held.seat}:${view.held.card}:${view.moveNo}`;
    const fresh = loose?.key !== key;
    if (fresh) {
      const h = view.held;
      loose = { key, seat: h.seat, kind: h.kind, card: h.card, ...middle(landing(h.seat)), angle: baseAngle(h), discard: false, want: null };
      drag = null;
      looseEl.innerHTML = cardHTML(h.kind, { id: h.card });
    }
    // What was just done here counts until the table has it.
    if (loose.want) view.held = judged({ ...view.held, ...loose.want });
    const h = view.held;
    if (!drag) {
      loose.angle += ((((baseAngle(h) - loose.angle) % 360) + 540) % 360) - 180;
      if (h.cell !== null || h.to !== null) {
        const from = { x: loose.x, y: loose.y, angle: loose.angle }, to = h.cell !== null ? middle(h.cell) : atPlate(h.to);
        loose.discard = false;
        Object.assign(loose, to);
        // Sent to a player from the phone: it flies there in an arc.
        if (h.to !== null && !fresh && !flying && !loose.want && Math.hypot(from.x - to.x, from.y - to.y) > 150) {
          flying = true;
          arc(looseEl, from, { ...to, angle: loose.angle }).then(() => ((flying = false), !gone && placeLoose()));
        }
      }
    }
    placeLoose();
  }
  function placeLoose() {
    if (!loose || !view.held) return;
    const h = view.held, mine = mayAct(loose.seat), over = h.cell !== null || h.to !== null || loose.discard;
    looseEl.hidden = false;
    looseEl.classList.toggle("dragging", !!drag?.moved);
    looseEl.classList.toggle("mine", mine);
    looseEl.classList.toggle("ok", !!h.ok || loose.discard);
    looseEl.style.transform = poseText(loose.x, loose.y, loose.angle + leaning());
    drawMarks();
    for (const p of seated()) plateOf(p.seat)?.classList.toggle("lo-chosen", h.to === p.seat);
    tools.hidden = !mine || !!drag?.moved || flying;
    if (tools.hidden) return;
    const ok = loose.discard || h.ok, line = isLine(loose.kind), who = loose.kind === "blow" || loose.kind === "fix";
    const where = who ? "drop it on a player's box" : loose.kind === "cut" ? "drop it on a line" : "drop it on a corner district";
    const say = loose.discard ? "Throw it away?" : h.ok ? (line ? "It fits. Lay it here?" : `${CARDS[loose.kind].name}${h.to !== null ? ` for ${nameOf(h.to)}` : ""}: play it?`) : line ? (over && view.grid[h.cell] === null && h.fits.flat().includes(h.cell) ? "Turn it, then it fits" : "Drag it to a framed square") : `${CARDS[loose.kind].name}: ${where}`;
    tools.innerHTML = `<p>${esc(say)}</p><div><button type="button" data-do="back">${ICON.back}<span>Take back</span></button>${line ? `<button type="button" data-do="turn">${ICON.turn}<span>Turn</span></button>` : ""}<button type="button" class="go" data-do="ok" ${ok ? "" : "disabled"}>${ICON.ok}<span>${loose.discard ? "Throw away" : line ? "Lay it" : "Play it"}</span></button></div>`;
    // Below the card as its player sees it; above it when there is no room there. Never off the board.
    const at = seatRot(loose.seat), a = (at * Math.PI) / 180, flat = Math.abs(at) === 90;
    const hw = flat ? 62 : 190, hh = flat ? 190 : 62, out = 122;
    let x = loose.x - Math.sin(a) * out, y = loose.y + Math.cos(a) * out;
    if (x < hw || x > 1920 - hw || y < hh || y > 1080 - hh) (x = loose.x + Math.sin(a) * out), (y = loose.y - Math.cos(a) * out);
    tools.style.transform = `translate(-50%, -50%) translate(${Math.max(hw + 8, Math.min(1912 - hw, x))}px, ${Math.max(hh + 8, Math.min(1072 - hh, y))}px) rotate(${at}deg)`;
  }
  /** The squares where the loose card may go: a soft frame as it lies now, fainter after turning it. */
  let marked = "";
  function drawMarks() {
    const h = view.held;
    let s = "";
    if (h) {
      const now = h.fits ? h.fits[h.rot] : h.cells, turned = h.fits ? new Set(h.fits.flat().filter((c) => !now.includes(c))) : [];
      for (const c of now) s += `<i class="now" data-cell="${c}" style="left:${(c % W) * S}px;top:${Math.floor(c / W) * S}px"></i>`;
      for (const c of turned) s += `<i data-cell="${c}" style="left:${(c % W) * S}px;top:${Math.floor(c / W) * S}px"></i>`;
    }
    if (s !== marked) $(".lo-marks").innerHTML = marked = s;
    $(".lo-pile")?.classList.toggle("open", !!h);
  }
  /** Move the card here at once, and tell the table: one message at a time, the newest place next. */
  function aim(to) {
    const l = loose, h = view.held;
    if (!l || !h) return;
    l.want = { cell: h.cell, to: h.to, rot: h.rot, ...to };
    view.held = judged({ ...h, ...l.want });
    l.fresh = true;
    sending ??= (async () => {
      while (loose?.fresh && !gone) {
        const x = loose;
        x.fresh = false;
        await ctx.act(x.seat, "aim", x.want);
        await wait(80);
      }
      sending = null;
      if (loose && !loose.fresh) loose.want = null;
    })();
  }
  async function act(name, payload) {
    const l = loose;
    if (!l || l.busy) return;
    l.busy = true;
    while (sending) await sending;
    if (!gone && loose === l) await ctx.act(l.seat, name, payload);
    l.busy = false;
  }
  function toSurface(e) {
    const r = box.getBoundingClientRect(), d = (drag?.frame ?? localFrame(box))(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
    return { x: 960 + d.x, y: 540 + d.y };
  }
  function middleOf(el) {
    const r = el.getBoundingClientRect();
    return toSurface({ clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 });
  }
  function turn() {
    const h = view.held;
    if (!loose || !h || !isLine(loose.kind) || flying) return;
    cue(info, "card", 0.6);
    loose.angle += 90;
    aim({ rot: (h.rot + 1) % 4 });
    placeLoose();
  }
  /** What lies under the card's middle: a square that can take it if one is near, else the square it is over. */
  function under() {
    const h = view.held, may = h.fits ? h.fits.flat() : h.cells;
    let best = cellAt(loose.x, loose.y), near = 78;
    if (!may.includes(best))
      for (const c of may) {
        const m = middle(c), d = Math.hypot(m.x - loose.x, m.y - loose.y);
        if (d < near) (near = d), (best = c);
      }
    return best;
  }
  /** The player whose box the card's middle is over, or null. */
  function plateUnder() {
    for (const [seat, p] of Object.entries(plates())) {
      const flat = Math.abs(p.rot) === 90;
      if (view.players[seat] && Math.abs(loose.x - p.x) < (flat ? 66 : 150) && Math.abs(loose.y - p.y) < (flat ? 150 : 66)) return Number(seat);
    }
    return null;
  }
  looseEl.addEventListener("pointerdown", (e) => {
    if (!loose || !mayAct(loose.seat) || drag || flying) return;
    e.preventDefault();
    drag = { id: e.pointerId, frame: localFrame(box), cx: e.clientX, cy: e.clientY, from: { x: loose.x, y: loose.y }, moved: false };
    drag.start = toSurface(e);
    try { looseEl.setPointerCapture(e.pointerId); } catch {}
  });
  looseEl.addEventListener("pointermove", (e) => {
    if (!drag || drag.id !== e.pointerId || !loose) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.cx, e.clientY - drag.cy) < 9) return;
    drag.moved = true;
    loose.discard = false;
    const p = toSurface(e);
    loose.x = Math.max(30, Math.min(1890, drag.from.x + p.x - drag.start.x));
    loose.y = Math.max(30, Math.min(1050, drag.from.y + p.y - drag.start.y));
    const cell = cellAt(loose.x, loose.y);
    if (cell !== view.held.cell || view.held.to !== null) aim({ cell, to: null });
    placeLoose();
  });
  const drop = (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const d = drag;
    drag = null;
    if (!loose || !view.held) return;
    if (!d.moved) return e.type === "pointerup" ? turn() : undefined;
    const h = view.held, seat = plateUnder(), who = loose.kind === "blow" || loose.kind === "fix";
    cue(info, "card");
    if (inside($(".lo-discard"), e)) {
      loose.discard = true;
      Object.assign(loose, middleOf($(".lo-pile")));
      aim({ cell: null, to: null });
    } else if (seat !== null && who && h.seats.includes(seat)) {
      Object.assign(loose, atPlate(seat));
      aim({ cell: null, to: seat });
    } else if (seat === loose.seat) {
      // Back on its player's own box: back to the hand (a new fuse for oneself is played above).
      act("back", {});
    } else {
      const cell = under();
      let rot = h.rot;
      if (h.fits && cell !== null && !h.fits[rot].includes(cell)) {
        // It fits here another way round: it turns by itself, the shorter way.
        const way = [1, 3, 2].find((k) => h.fits[(rot + k) % 4].includes(cell));
        if (way) (loose.angle += way === 3 ? -90 : way * 90), (rot = (rot + way) % 4);
      }
      if (cell !== null) Object.assign(loose, middle(cell));
      aim({ cell, to: null, rot });
    }
    placeLoose();
  };
  looseEl.addEventListener("pointerup", drop);
  looseEl.addEventListener("pointercancel", drop);
  tools.addEventListener("click", (e) => {
    const what = e.target.closest("button")?.dataset.do;
    if (!what || !loose || !view.held) return;
    if (what === "turn") return turn();
    if (what === "back") return void act("back", {});
    const { cell, rot, to } = view.held, card = loose.card;
    if (loose.discard) return void act("toss", { card });
    act(isLine(loose.kind) ? "lay" : "play", { card, cell, rot, to });
  });

  // ---------- effects ----------
  const fx = $(".lo-fx");
  function burst(at, kind, ms = 1400) {
    const g = svg("g", { class: `lo-burst ${kind}`, transform: `translate(${at.x} ${at.y})` }, fx);
    const n = kind === "smoke" ? 7 : 12;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + 0.4, far = (kind === "smoke" ? 46 : 58) + (i % 3) * 16;
      const p = kind === "smoke" ? svg("circle", { r: 16 }, g) : svg("path", { d: "M0 0L7 -3L11 3L20 0" }, g);
      p.style.cssText = `--a:${((a * 180) / Math.PI).toFixed(0)}deg;--far:${far}px;--i:${i % 4}`;
    }
    setTimeout(() => g.remove(), ms);
  }
  /** A spark from the plant along the lines to a square. */
  function spark(v, cell) {
    const { live, dist } = power(maskOf(v.grid)), mask = maskOf(v.grid);
    if (!live[cell]) return Promise.resolve();
    const route = [cell];
    while (route[0] !== PLANT) {
      const c = route[0], back = NEXT[c].find(([j, mine, its]) => dist[j] === dist[c] - 1 && !district(j) && mask[j] & its && (district(c) || mask[c] & mine));
      if (!back) return Promise.resolve();
      route.unshift(back[0]);
    }
    const g = svg("g", { transform: `translate(${X0} ${Y0})` }, fx), path = svg("path", { d: routePath(route, W), class: "lo-run" }, g), dot = svg("g", { class: "lo-dot" }, g);
    svg("circle", { r: 20, class: "h" }, dot);
    svg("circle", { r: 7 }, dot);
    const len = path.getTotalLength(), ms = Math.min(1100, 260 + route.length * 70), t0 = performance.now();
    path.style.strokeDasharray = `90 ${len + 90}`;
    return new Promise((done) => {
      const step = (now) => {
        const k = gone ? 1 : Math.min(1, (now - t0) / ms), p = path.getPointAtLength(len * k);
        dot.setAttribute("transform", `translate(${p.x} ${p.y})`);
        path.style.strokeDashoffset = String(90 - len * k);
        if (k < 1) return requestAnimationFrame(step);
        g.remove();
        done();
      };
      requestAnimationFrame(step);
    });
  }
  function glow(cell, cls, ms, into = box) {
    const el = document.createElement("div"), at = middle(cell), m = into === box ? at : { x: at.x - X0, y: at.y - Y0 };
    el.className = `lo-ring ${cls}`;
    el.style.cssText = `left:${m.x}px;top:${m.y}px`;
    if (cls === "beam") el.innerHTML = `<span style="transform:rotate(${rot}deg)"><i class="lo-act" style="background-position:100% 0"></i></span>`;
    into.appendChild(el);
    setTimeout(() => el.remove(), ms);
  }

  // ---------- showing what happened ----------
  async function show(v, events) {
    const before = view, still = reduced();
    const ev = (name) => events.find((e) => e.name === name)?.data;
    const flung = ev("flung"), laid = ev("laid"), blow = ev("blow"), fix = ev("fix"), cut = ev("cut"), look = ev("look"), faulty = ev("faulty");
    if (ev("started")) {
      view = { ...v, turn: -1 };
      drawAll(true);
      await showDraw(ev("started"));
      return void (view = v);
    }
    if (ev("round")) {
      view = v;
      drawAll(true);
      return showDraw({ seat: ev("round").seat, random: false });
    }
    const own = loose; // the card that was on its way, if any
    if (flung && v.held) {
      const h = v.held;
      view = { ...v, held: null };
      drawLoose();
      if (h.to !== null) {
        // For a player: in an arc from its owner's box; for the owner, out over the board and back.
        sling.gesture(flung.seat, { id: String(flung.card), end: true });
        await arcCard(flung.kind, flung.card, boxOf(flung.seat), { ...boxOf(h.to), angle: baseAngle(h) });
      } else {
        const at = middle(h.cell ?? landing(flung.seat));
        await sling.fly(flung.seat, { id: String(flung.card), item: { kind: flung.kind, id: flung.card }, to: { ...at, angle: baseAngle(h) + (h.ok ? 0 : leanOf(flung.card)) } });
        if (flung.kind === "dead" && !still && !gone) burst(at, "sparks", 900);
      }
      if (gone) return;
      cue(info, "card");
      view = v;
      drawLoose();
      // From now on it lies on a square for everybody, the phone's map too: unless its player was quicker, and it has been
      // placed, laid or taken back while this board was still showing things.
      const moved = queue.some(({ v: { held: q } }) => q?.card !== h.card || q.cell !== null || q.to !== null);
      if (h.cell === null && h.to === null && !moved && mayAct(h.seat)) aim({ cell: landing(h.seat) }), placeLoose();
    }
    if (laid && before) {
      const at = middle(laid.cell);
      if (!own || own.card !== laid.card) await sling.fly(laid.seat, { id: String(laid.card), item: { kind: laid.kind, id: laid.card }, to: { ...at, angle: laid.rot * 90 } });
      if (gone) return;
      view = v;
      drawLines(v);
      drawLoose();
      cue(info, "relay");
      cells[laid.cell].classList.add("fresh");
      setTimeout(() => cells[laid.cell].classList.remove("fresh"), 700);
      if (!still) {
        cue(info, "current");
        await spark(v, laid.cell);
      }
      if (gone) return;
      const from = power(maskOf(v.grid)).dist, base = from[laid.cell];
      const ms = setPower(v, (c) => (from[c] - base) * 90);
      for (const d of laid.lit) setTimeout(() => { if (!gone) cue(info, "district"), glow(d, "warm", 1600); }, still ? 0 : (from[d] - base) * 90);
      if (laid.kind === "dead") cue(info, "sparks"), !still && burst(at, "sparks");
      if (faulty) setTimeout(() => { if (!gone) cue(info, "sparks"), !still && burst(middle(faulty.cell), "sparks", 1800); }, still ? 0 : ms + 150);
      drawAll(false);
      await wait(still ? 150 : ms + (laid.lit.length || faulty ? 1300 : 350));
      return;
    }
    const back = ev("back");
    if (back && before && own) {
      view = v;
      drawLoose();
      await sling.toSeat(back.seat, { item: { kind: back.kind, id: back.card }, from: { x: own.x, y: own.y, angle: own.angle } });
      return void (!gone && drawAll(true));
    }
    if (!before || !(blow || fix || cut || look || ev("toss"))) {
      view = v;
      return drawAll(true);
    }
    const seat = (blow ?? fix ?? cut ?? look ?? ev("toss")).seat, kind = blow ? "blow" : fix ? "fix" : cut ? "cut" : look ? "look" : null;
    const goal = blow || fix ? atPlate((blow ?? fix).to) : cut || look ? middle((cut ?? look).cell) : null;
    if (goal && !own) {
      if (blow || fix) await arcCard(kind, 0, boxOf(seat), { ...goal, angle: seatRot(seat) });
      else await sling.fly(seat, { item: { kind }, to: { ...goal, angle: seatRot(seat) } });
    }
    if (gone) return;
    // Used or thrown away, it ends face down on the pile; so does a line that was cut.
    const start = own ? { x: own.x, y: own.y, angle: own.angle } : goal ? { ...goal, angle: seatRot(seat) } : { ...middle(landing(seat)), angle: seatRot(seat) };
    const binned = (cut ? [{ ...goal, angle: cut.rot * 90 }, start] : [start]).map((from, i, all) => toBin(from, v.thrown - all.length + i, i * 140));
    if (own) looseEl.hidden = tools.hidden = true;
    if (!goal) await Promise.all(binned);
    if (gone) return;
    view = v;
    drawLoose();
    if (blow) {
      cue(info, "blown");
      if (!still) burst(atPlate(blow.to), "sparks", 900), burst(atPlate(blow.to), "smoke", 1800);
    } else if (fix) cue(info, "fixed");
    else if (cut) {
      const was = power(maskOf(before.grid)).dist, base = was[cut.cell];
      cue(info, "blackout");
      if (!still) burst(goal, "sparks", 1000);
      drawLines(v);
      const ms = setPower(v, (c) => (was[c] - base) * 120);
      drawAll(false);
      return void (await wait(still ? 200 : ms + 500));
    } else if (look) glow(look.cell, "beam", 2000);
    else cue(info, "card");
    drawAll(true);
    await wait(still ? 200 : look ? 1500 : 700);
  }
  /** A card in an arc over the board, on its own element. */
  async function arcCard(kind, id, from, to) {
    if (reduced()) return;
    const el = document.createElement("div");
    el.className = "lo-arc";
    el.innerHTML = cardHTML(kind, { id });
    box.appendChild(el);
    await arc(el, from, to);
    el.remove();
  }
  /** A card sails face down onto the pile, as its nth card. */
  async function toBin(from, n, delay = 0) {
    if (reduced()) return;
    airborne++;
    if (delay) await wait(delay);
    const m = middleOf($(".lo-pile")), [x, y, angle] = binStack(n + 1).at(-1), a = (rot * Math.PI) / 180;
    await sling.flight(cardHTML(null), from, { x: m.x + x * Math.cos(a) - y * Math.sin(a), y: m.y + x * Math.sin(a) + y * Math.cos(a), angle: rot + angle, scale: 0.78 });
    airborne--;
    pile = n + 1;
    if (!gone) drawStrips();
  }
  async function pump() {
    if (running) return;
    running = true;
    try {
      while (queue.length && !gone) {
        const { v, events } = queue.shift();
        try {
          await show(v, events);
        } catch (e) {
          console.warn("lights-on: a move could not be animated", e); // the view is drawn whole below
        }
        if (gone) break;
        view = v;
        // The next one is drawn from this one, so only the last needs everything.
        if (!queue.length) drawAll(true);
        const end = events.find((e) => e.name === "roundEnd");
        if (end) await finale(end.data);
      }
    } finally {
      running = false;
      if (!gone) drawStrips(), drawResult();
      while (waiters.length) waiters.shift()();
    }
  }

  // ---------- the end of a round ----------
  async function finale(d) {
    const p = (c) => Math.hypot((c % W) - 5, Math.floor(c / W) - 3);
    heaven.element.style.opacity = "";
    void heaven.element.offsetWidth;
    box.classList.add(d.crew ? "lo-dayof" : "lo-nightof");
    cells.forEach((el, c) => el.style.setProperty("--d", reduced() ? "0ms" : `${Math.round(p(c) * (d.crew ? 220 : 120))}ms`));
    cue(info, d.crew ? "cheer" : "night");
    await wait(reduced() ? 400 : 2600);
    if (view.phase === "over" && view.rounds > 1) winner = { until: Date.now() + WINNER_MS, left: null, stopped: false };
  }
  /**
   * After a round its results; after the last of several rounds then the winner, by itself after a while or at a tap. Once
   * the game is over, a tap closes either, and the buttons in the left strip show them again.
   */
  let panel = "result", panelOf = "";
  /** The board's own countdown to the winner (the rules are done by then): { until, left, stopped }. */
  let winner = null;
  /** What the results' countdown shows: { left (ms, null when stopped), all, stopped }, or null without one. */
  function countdown() {
    if (view?.phase === "roundEnd" && view.pause) return { left: view.pause.stopped ? null : (view.pause.left ?? remainingMs(info, "next") ?? 0), all: NEXT_MS, stopped: view.pause.stopped };
    if (view?.phase === "over" && winner) return { left: winner.stopped ? null : (winner.left ?? Math.max(0, winner.until - Date.now())), all: WINNER_MS, stopped: winner.stopped };
    return null;
  }
  function holdWinner(on) {
    if (!winner || winner.stopped) return;
    if (on) winner.left ??= Math.max(0, winner.until - Date.now());
    else if (winner.left !== null) (winner.until = Date.now() + Math.max(2000, winner.left)), (winner.left = null);
  }
  let ticking = 0;
  function tick() {
    clearTimeout(ticking);
    const c = countdown(), el = $(".lo-count");
    if (gone || !c || !el) return;
    if (c.left !== null) {
      el.querySelector("b").textContent = String(Math.ceil(c.left / 1000));
      el.querySelector(".run").style.strokeDashoffset = (100 * (1 - Math.min(1, c.left / c.all))).toFixed(1);
    }
    if (view.phase === "over" && c.left === 0 && winner.left === null) return openPanel("win");
    ticking = setTimeout(tick, 200);
  }
  function openPanel(what) {
    winner = null;
    panel = what;
    drawPlates();
    if (what === "win") celebrate();
    drawStrips();
    drawResult();
  }
  let winTimer = 0;
  /** The winner's announcement: warm lights go on all over the city behind it. It closes at a tap, or after a while. */
  function celebrate() {
    clearTimeout(winTimer);
    winTimer = setTimeout(() => !gone && panel === "win" && openPanel(null), 25000);
    cue(info, "cheer");
    if (reduced()) return;
    for (let i = 0; i < 16; i++)
      setTimeout(() => !gone && panel === "win" && glow(Math.floor(Math.random() * CELLS), "warm", 1600, $(".lo-party")), 150 + i * 230);
  }
  const times = (n, what) => (n ? `${n}× ${what}` : "");
  function drawResult() {
    const el = $(".lo-result"), win = $(".lo-win"), r = view?.reveal, over = view?.phase === "over";
    box.classList.toggle("lo-dayof", !!r && r.result.crew);
    box.classList.toggle("lo-nightof", !!r && !r.result.crew);
    const round = r ? `${view.round}` : "";
    if (panelOf !== round) (panelOf = round), (panel = "result");
    el.hidden = !r || panel !== "result";
    win.hidden = !r || !over || panel !== "win";
    el.style.transform = win.style.transform = `translate(-50%, -50%) rotate(${rot}deg)`;
    el.innerHTML = el.hidden ? "" : resultHTML(r, over);
    win.innerHTML = win.hidden ? "" : winHTML(r);
    tick();
  }
  function resultHTML(r, over) {
    const stars = view.order.filter((x) => r.roles[x] === "stars"), c = countdown(), many = view.rounds > 1;
    const rows = view.order.map((x) => {
      const g = r.result.gains[x], star = r.roles[x] === "stars";
      return `<li class="${star ? "stars" : ""}"><i class="lo-facepic" style="${facePos(view.players[x].face)};--seat:${color(x)}"></i><i class="lo-role" style="${rolePos(r.roles[x])}"></i>
        <span class="lo-who"><b>${esc(nameOf(x))}</b><em>${roleName(r.roles[x])}</em></span><span class="lo-fav ${g.fav ? "yes" : ""}">${star ? "dark" : "lit"} ${esc(placeName(r.favs[x]))}${g.fav ? ` +${g.fav}` : ""}</span><span class="lo-gain">${g.win ? `won +${g.win}` : ""}</span><span class="lo-pts">${view.players[x].points}</span></li>`;
    });
    const next = over ? "The winner" : "The next round";
    const foot = !c ? (over ? `<p class="lo-tap">Tap to close</p>` : "") : `<div class="lo-next">
        ${c.stopped ? "" : `<span class="lo-count"><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="17"/><circle class="run" cx="20" cy="20" r="17" pathLength="100"/></svg><b></b></span>`}
        <span class="lo-say">${c.stopped ? `Stopped. ${next} ${over ? "is announced" : "begins"} when you tap the button.` : `${next} ${over ? "is announced" : "begins"} by itself.`}</span>
        ${!c.stopped && (over || mayWatch()) ? `<button type="button" data-stop>${ICON.stop}<span>Stop</span></button>` : ""}
        ${over ? `<button type="button" class="go" data-win>${ICON.trophy}<span>Show the winner</span></button>` : info?.boardControl ? `<button type="button" class="go" data-next>${ICON.ok}<span>Next round</span></button>` : ""}</div>`;
    return `<h2>${r.result.crew ? "Lights on!" : "Dawn, and a dark city"}</h2>
      <p>${many ? `Round ${view.round} of ${view.rounds}. ` : ""}${r.result.crew ? `${r.result.lights} lights are on; the crew needed ${view.need}.` : `${r.result.lights ? `Only ${r.result.lights} of ${view.need} lights are on.` : `No light is on; the crew needed ${view.need}.`} ${stars.length ? "The stargazers win the round." : "There was no stargazer among you."}`} The faulty district was the ${esc(placeName(view.faulty))}.</p>
      <ul>${rows.join("")}</ul>${foot}`;
  }
  function winHTML(r) {
    const top = best(), won = top > 0 ? view.order.filter((x) => view.players[x].points === top) : [], names = won.map((x) => `<span>${esc(nameOf(x))}</span>`);
    const said = names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0];
    const ranked = [...view.order].sort((a, b) => view.players[b].points - view.players[a].points), rank = (x) => 1 + view.order.filter((y) => view.players[y].points > view.players[x].points).length;
    return `<small>After ${view.rounds} rounds</small>${won.length ? `<div class="lo-heroes n${won.length}">${won.map((x) => `<i class="lo-facepic" style="${facePos(view.players[x].face)};--seat:${color(x)}"></i>`).join("")}</div>
      <h2>${said} ${won.length > 1 ? "share the win" : "wins"}!</h2><p>${ICON.trophy} ${top} ${top === 1 ? "point" : "points"}${won.length > 1 ? " each" : ""}</p>` : "<h2>Nobody wins</h2><p>Nobody has a point.</p>"}
      <ol>${ranked.map((x) => `<li class="${won.includes(x) ? "won" : ""}"><em>${rank(x)}</em><i class="lo-facepic" style="${facePos(view.players[x].face)};--seat:${color(x)}"></i><b>${esc(nameOf(x))}</b><span>${[times(r.times[x].crew, "crew"), times(r.times[x].stars, "stargazer")].filter(Boolean).join(", ")}</span><strong>${view.players[x].points}</strong></li>`).join("")}</ol><p class="lo-tap">Tap to close</p>`;
  }
  $(".lo-result").addEventListener("click", (e) => {
    const on = (what) => e.target.closest(`[data-${what}]`);
    if (on("next")) return void ctx.skipTimer?.("next");
    if (on("win")) return openPanel("win");
    if (on("stop")) {
      if (view.phase === "roundEnd") return void (mayWatch() && ctx.act(info.controlSeats[0], "stop", {}));
      if (winner) (winner.stopped = true), (winner.left = null);
      return drawResult();
    }
    if (view.phase === "over" && !winner) openPanel(null);
  });
  $(".lo-win").addEventListener("click", () => openPanel(null));

  function drawAll(withPower) {
    if (!view || !info || gone) return;
    rot = ROT[info.frontEdge] ?? info.rotation ?? 0;
    box.dataset.facing = String(rot);
    box.style.setProperty("--rot", `${rot}deg`);
    drawPlates();
    drawStrips();
    drawSky();
    drawLines(view);
    if (withPower) setPower(view);
    drawLoose();
    drawBegin();
    hum.set(info, Math.min(1, view.lights / view.need));
    if (!running || !view.reveal) drawResult();
  }

  // ---------- shooting stars ----------
  // Now and then one crosses the dark sky, anywhere on the map and in any direction. Lit squares, names, cards and
  // windows lie over it: it shows only where there is no light, and in Starview between the stars and their names. And once in a while
  // it is none.
  let star = 0;
  const between = (a, b) => a + Math.random() * (b - a);
  const sky = () => (watching() || box.classList.contains("lo-nightof") ? heaven.air : $(".lo-city .lo-air"));
  function meteor() {
    const el = document.createElement("i"), a = between(0, 360), far = between(320, 900), long = between(70, 190), ms = (far / between(520, 1150)) * 1000;
    // It passes through a point anywhere on the map.
    const x = between(0, W * S), y = between(0, H * S), dx = (Math.cos((a * Math.PI) / 180) * far) / 2, dy = (Math.sin((a * Math.PI) / 180) * far) / 2;
    el.className = "lo-star";
    el.style.width = `${long.toFixed(0)}px`;
    sky().appendChild(el);
    const at = (k) => `translate(${(x + dx * k - long).toFixed(1)}px, ${(y + dy * k).toFixed(1)}px) rotate(${a.toFixed(1)}deg)`;
    el.animate([{ transform: at(-1), opacity: 0 }, { opacity: 0.95, offset: 0.25 }, { opacity: 0.9, offset: 0.7 }, { transform: at(1), opacity: 0 }], { duration: ms, easing: "ease-in", fill: "both" }).finished.finally(() => el.remove()).catch(() => {});
    cue(info, "meteor");
  }
  /**
   * The flying saucer: it grows out of nothing somewhere at one side of the map (as the reader sees it), flies to the other
   * side and shrinks away there. Lit squares lie over it, so it shows only where it is dark; it takes a way that is mostly dark.
   * False when nearly everything is lit; `anyway`: then it flies all the same.
   */
  function saucer(anyway = false) {
    if (reduced() || document.hidden || !view || box.querySelector(".lo-ufo")) return true;
    const a = (rot * Math.PI) / 180, flat = Math.abs(rot) === 90, halfW = ((flat ? H : W) * S) / 2 - UFO.size, halfH = ((flat ? W : H) * S) / 2 - UFO.size;
    const night = watching() || box.classList.contains("lo-nightof"), over = box.classList.contains("lo-dayof") && !night;
    const at = (x, y) => ({ x: (W * S) / 2 + x * Math.cos(a) - y * Math.sin(a), y: (H * S) / 2 + x * Math.sin(a) + y * Math.cos(a) });
    const dark = (p) => night || !cells[Math.min(H - 1, Math.max(0, Math.floor(p.y / S))) * W + Math.min(W - 1, Math.max(0, Math.floor(p.x / S)))].classList.contains("live");
    const way = (from, to) => (t) => {
      const k = Math.max(0, Math.min(1, (t - UFO.grow) / (1 - 2 * UFO.grow))), go = k * k * (3 - 2 * k), calm = Math.sin(Math.PI * k);
      return at(from.x + (to.x - from.x) * go, from.y + (to.y - from.y) * go + UFO.sway * calm * Math.sin(2 * Math.PI * UFO.wobbles * k));
    };
    let best = null;
    for (let i = 0; i < 40; i++) {
      const side = Math.random() < 0.5 ? -1 : 1, from = { x: side * between(0.55, 1) * halfW, y: between(-1, 1) * halfH }, to = { x: -side * between(0.55, 1) * halfW, y: between(-1, 1) * halfH }, path = way(from, to);
      let share = 0;
      for (let t = 0; t <= 40; t++) share += dark(path(t / 40)) / 41;
      if (dark(path(0)) && dark(path(1))) share += 0.5;
      if (!best || share > best.share) best = { path, share };
      if (best.share > 1.2) break; // both ends and 70 % of the way in the dark: it may pass behind a lit street
    }
    if (!anyway && (over || best.share < 0.9)) return false;
    const el = document.createElement("i"), n = 72;
    el.className = "lo-ufo";
    el.style.width = el.style.height = `${UFO.size}px`;
    const frames = Array.from({ length: n + 1 }, (_, i) => {
      const t = i / n, p = best.path(t), size = Math.min(1, t / UFO.grow, (1 - t) / UFO.grow), tilt = UFO.tilt * Math.sin(2 * Math.PI * UFO.wobbles * t + 1);
      return { transform: `translate(${(p.x - UFO.size / 2).toFixed(1)}px, ${(p.y - UFO.size / 2).toFixed(1)}px) rotate(${(rot + tilt).toFixed(1)}deg) scale(${(size * (2 - size)).toFixed(3)})` };
    });
    sky().appendChild(el);
    el.animate(frames, { duration: UFO.ms, fill: "both" }).finished.finally(() => el.remove()).catch(() => {});
    cue(info, "ufo");
    return true;
  }
  const fly = (kind) => {
    if (reduced() || document.hidden || !view || (box.classList.contains("lo-dayof") && !watching())) return;
    if (kind !== "ufo" || !saucer()) meteor();
  };
  // A drag from the left status box to the bin calls it, for who knows.
  let swipe = null;
  const inside = (el, e) => {
    const r = el.getBoundingClientRect();
    return e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom;
  };
  box.addEventListener("pointerdown", (e) => (swipe = e.target.closest(".lo-strip.left") ? e.pointerId : null), { capture: true });
  box.addEventListener("pointerup", (e) => {
    if (swipe === e.pointerId && inside($(".lo-discard"), e)) saucer(true);
    swipe = null;
  }, { capture: true });
  box.loFly = fly; // for the browser check
  function shootingStar() {
    star = setTimeout(() => {
      fly(Math.random() < 1 / 25 ? "ufo" : "meteor");
      shootingStar();
    }, between(25000, 65000));
  }
  shootingStar();

  // A card half out at a seat's edge goes back if its phone falls silent.
  const quiet = new Map();
  return {
    update(v, events, i) {
      info = i;
      sling.info({ ...i });
      const news = (events ?? []).filter((e) => e.name !== "portrait");
      for (const e of events ?? []) if (e.name === "portrait") keepPortrait(e.data);
      if (!view) {
        view = v;
        drawAll(true);
        // A board opened during the draw shows it; with AI players alone the draw is over at once, and they wait for it.
        const d = v.starter.draw;
        if (d && v.moveNo === 0 && v.round === 1 && (v.phase === "drawing" || v.order.every((x) => i.players?.find((p) => p.seat === x)?.kind === "ai"))) queue.push({ v, events: [{ name: "started", data: d }] }), pump();
        return;
      }
      if (running || news.length) {
        queue.push({ v, events: news });
        pump();
      } else {
        view = v;
        drawAll(true);
      }
    },
    gesture(seat, data) {
      sling.gesture(seat, data);
      clearTimeout(quiet.get(seat));
      if (data && !data.end) quiet.set(seat, setTimeout(() => !gone && sling.gesture(seat, { id: data.id, end: true }), 2500));
    },
    settings({ info: now, setPrefs, confirm }) {
      const kept = ctx.store && now?.boardControl !== false ? [{ type: "button", label: "Portraits people chose", hint: "Kept on this table by name, for the next game", action: "Forget portraits", onChange: async () => {
        if (await confirm("Forget portraits?", "The next game chooses everybody's portrait anew.", "Forget")) ctx.store.set(KEY, null);
      } }] : [];
      return [{ type: "toggle", label: "Hum of the city", hint: "A quiet hum that grows with every light", value: !!now?.prefs?.hum, onChange: (on) => setPrefs({ hum: on }) },
        { type: "toggle", label: "Stars on the dark squares", hint: "The real sky over the place in the game's settings, as the game began", value: now?.prefs?.skyStars !== false, onChange: (on) => setPrefs({ skyStars: on }) },
        { type: "toggle", label: "Lines and names of the constellations", hint: "In Starview", value: now?.prefs?.skyLines !== false, onChange: (on) => ((lines = null), setPrefs({ skyLines: on })) },
        ...kept];
    },
    whenIdle: () => (running || queue.length ? new Promise((r) => waiters.push(r)) : Promise.resolve()),
    destroy() {
      gone = true;
      for (const t of [star, ownTimer, fading, ticking, winTimer]) clearTimeout(t);
      for (const t of quiet.values()) clearTimeout(t);
      hum.stop();
      heaven.destroy();
      sling.destroy();
      while (waiters.length) waiters.shift()();
      root.innerHTML = "";
    },
  };
}
