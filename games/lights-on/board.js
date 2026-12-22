// Lights On's board (E-209, E-210): the city as a painted night map of 11 × 7 squares, the power plant in its middle, the
// seat plates on all four sides, a strip with the lights and one with the discard and the time to dawn. Every square is a
// picture in two versions, dark and lit; the lit one fades in as the current reaches it. The cable is drawn on top.
// A card flung from a phone (the platform's sling) lies loose on the board: its player drags it to a square, a player's
// box or the discard, taps it to turn it, and says Lay it. Until then it can always be taken back.
// The board may face any edge: the map stays, pictures and words turn. Reduced motion: everything only fades.
import { esc, localFrame, playerColor, ROT, seatPlates, svg, useStyles } from "/shared/board-kit.js";
import { slingBoard } from "/shared/sling.js";
import { cableSVG, cardHTML, CARDS, CELLS, cellLayers, district, facePos, H, ICON, isLine, layers, maskOf, NEXT, pastText, pictureOf, PLANT, placeName, power, rolePos, routePath, turnsOf, W } from "/games/lights-on/assets/shared.js";
import { cityHum, cue, loadSounds } from "/games/lights-on/assets/sounds.js";

const S = 120, X0 = 300, Y0 = 120;
const middle = (cell) => ({ x: X0 + (cell % W) * S + S / 2, y: Y0 + Math.floor(cell / W) * S + S / 2 });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export function mount(root, ctx) {
  useStyles("/games/lights-on/assets/shared.css");
  useStyles("/games/lights-on/board.css");
  loadSounds((p) => ctx.assetUrl(p));
  const hum = cityHum();
  root.innerHTML = `<div class="lo-root" data-lights-on>
    <div class="lo-dawn"></div>
    <div class="lo-city"></div>
    <svg class="lo-wires" viewBox="0 0 ${W * S} ${H * S}" aria-hidden="true"></svg>
    <div class="lo-marks"></div>
    <div class="lo-strip left"><div class="lo-in"></div></div>
    <div class="lo-strip right"><div class="lo-in"></div></div>
    <div class="lo-sky"></div>
    <svg class="lo-fx" viewBox="0 0 1920 1080" aria-hidden="true"></svg>
    <div class="lo-result" hidden></div>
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
    el.innerHTML = `<div class="lo-face">${cellLayers(c)}</div>${d ? `<div class="lo-label"><span>${d.name}</span></div><div class="lo-worth">${ICON.bulb}<b>${d.lights}</b></div><div class="lo-out">${ICON.fuse}<span>faulty</span></div>` : ""}`;
    $(".lo-city").appendChild(el);
    return el;
  });
  const wires = $(".lo-wires");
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
      }
      if (el.classList.contains("live") === on) continue;
      const ms = reduced() ? 0 : Math.max(0, delay(c));
      longest = Math.max(longest, ms);
      el.style.setProperty("--d", `${ms}ms`);
      el.classList.toggle("live", on);
      const w = shown.get(c)?.wire;
      w?.style.setProperty("--d", `${ms}ms`);
      w?.classList.toggle("live", on);
    }
    return longest;
  }

  // ---------- plates, strips ----------
  /** The seat plates sit closer to the edge than the platform's, so that the map keeps its size. */
  function plates() {
    return Object.fromEntries(Object.entries(info.seatPositions ?? {}).map(([seat, p]) => [seat, { ...p, x: p.edge === "east" ? 1920 - 62 : p.edge === "west" ? 62 : p.x, y: p.edge === "south" ? 1080 - 60 : p.edge === "north" ? 60 : p.y }]));
  }
  function plateText(seat) {
    const p = view.players[seat];
    if (!p) return "";
    const r = view.reveal, role = r?.roles[seat], won = view.phase === "over" && best() > 0 && p.points === best();
    const pts = view.rounds > 1 || r ? ` · ${p.points}${r ? "" : p.points === 1 ? " pt" : " pts"}` : "";
    return `<i class="lo-facepic" style="${facePos(view.order.indexOf(seat))}"></i>${role ? `<i class="lo-role" style="${rolePos(role)}"></i>` : `<i class="lo-lamp${p.blown ? " blown" : ""}">${p.blown ? ICON.fuse : ICON.bulb}</i>`}
      ${r ? (role === "stars" ? "Stargazer" : "Crew") : p.blown ? "fuse blown" : `${p.cards} ${p.cards === 1 ? "card" : "cards"}`}${pts}${won ? `<span class="lo-badge">${ICON.trophy}Winner</span>` : ""}`;
  }
  const best = () => Math.max(...view.order.map((x) => view.players[x].points));
  const seated = () => (info?.players ?? []).filter((p) => p.seat !== null && info.seatPositions?.[p.seat]);
  const plateOf = (seat) => box.querySelectorAll(".kit-plates > .kit-plate")[seated().findIndex((p) => p.seat === seat)] ?? null;
  function drawPlates() {
    seatPlates(box, { ...info, seatPositions: plates() }, plateText, { active: view.phase === "playing" ? view.turn : null });
    const h = view.held, ok = h && !isLine(h.kind) ? h.seats : [];
    for (const p of seated()) {
      const el = plateOf(p.seat);
      if (!el) continue;
      el.dataset.seat = String(p.seat);
      el.classList.toggle("lo-dark", !!view.players[p.seat]?.blown && !view.reveal);
      el.classList.toggle("lo-target", ok.includes(p.seat));
      el.classList.toggle("lo-chosen", h?.to === p.seat);
    }
  }
  function drawStrips() {
    const v = view, bulbs = Array.from({ length: v.need }, (_, i) => `<i class="${i < v.lights ? "on" : ""}">${ICON.bulb}</i>`).join("");
    const past = v.past.slice(-3).reverse().map((p) => `<li><i style="background:${color(p.seat)}"></i><span><b>${esc(nameOf(p.seat))}</b> ${esc(pastText(p, nameOf))}</span></li>`).join("");
    $(".lo-strip.left .lo-in").innerHTML = `<div class="lo-part lo-lights"><b class="lo-num">${v.lights}<small> of ${v.need}</small></b><span>lights on</span><div class="lo-bulbs">${bulbs}</div></div>
      <div class="lo-part"><b class="lo-num">${v.left}</b><span>cards left</span></div>${v.rounds > 1 ? `<div class="lo-part"><span>Round</span><b class="lo-mid">${v.round} of ${v.rounds}</b></div>` : ""}
      <div class="lo-part lo-past"><span>Last moves</span><ul>${past || "<li><span>The storm has just passed.</span></li>"}</ul></div>`;
    const night = v.left / v.total;
    $(".lo-strip.right .lo-in").innerHTML = `<div class="lo-part lo-discard"><div class="lo-pile${v.thrown ? " some" : ""}">${ICON.bin}</div><span>Drop a card here to throw it away</span></div>
      <div class="lo-part lo-clock"><span>Night</span><div class="lo-track" style="--left:${night.toFixed(3)}"><i></i><b></b></div><span>Dawn</span></div>`;
    $(".lo-dawn").style.opacity = String(Math.max(0, (0.75 - night) / 0.75).toFixed(2));
    for (const el of box.querySelectorAll(".lo-strip")) {
      el.classList.toggle("wide", Math.abs(rot) === 90);
      el.style.setProperty("--rot", `${rot}deg`);
    }
  }

  // ---------- the loose card ----------
  let loose = null; // { key, seat, kind, card, x, y, angle, discard, sent }
  let drag = null;
  const looseEl = $(".lo-loose"), tools = $(".lo-tools");
  /** Where a card flung by a seat comes to lie: on the map in front of its player. */
  function landing(seat) {
    const p = plates()[seat] ?? { x: 960, y: 1020, rot: 0 }, a = ((p.rot ?? 0) * Math.PI) / 180;
    return { x: p.x + Math.sin(a) * 250, y: p.y - Math.cos(a) * 250 };
  }
  /** The middle of a player's box, a little toward the map, for a card that is meant for them. */
  function atPlate(seat) {
    const p = plates()[seat], a = ((p?.rot ?? 0) * Math.PI) / 180;
    return p ? { x: p.x + Math.sin(a) * 70, y: p.y - Math.cos(a) * 70 } : { x: 960, y: 540 };
  }
  function drawLoose() {
    const h = view.held;
    const key = h ? `${h.seat}:${h.card}:${view.moveNo}` : "";
    if (!h) {
      loose = drag = null;
      looseEl.hidden = tools.hidden = true;
      return drawMarks();
    }
    if (loose?.key !== key) {
      loose = { key, seat: h.seat, kind: h.kind, card: h.card, ...landing(h.seat), angle: isLine(h.kind) ? h.rot * 90 : plates()[h.seat]?.rot ?? 0, discard: false, sent: 0 };
      drag = null;
      looseEl.innerHTML = cardHTML(h.kind, { id: h.card });
    }
    if (!drag && !loose.sent) {
      if (isLine(h.kind)) loose.angle += ((((h.rot * 90 - loose.angle) % 360) + 540) % 360) - 180;
      if (h.cell !== null) Object.assign(loose, middle(h.cell), { discard: false });
      else if (h.to !== null) Object.assign(loose, atPlate(h.to), { discard: false });
    }
    placeLoose();
  }
  function placeLoose() {
    if (!loose) return;
    const h = view.held, mine = mayAct(loose.seat), over = h?.cell !== null || h?.to !== null || loose.discard;
    looseEl.hidden = false;
    looseEl.classList.toggle("dragging", !!drag?.moved);
    looseEl.classList.toggle("mine", mine);
    looseEl.classList.toggle("ok", !!h?.ok || loose.discard);
    looseEl.classList.toggle("bad", !loose.discard && over && !h?.ok);
    looseEl.style.setProperty("--seat", color(loose.seat));
    looseEl.style.transform = `translate(${loose.x - S / 2}px, ${loose.y - S / 2}px) rotate(${loose.angle}deg)`;
    drawMarks();
    tools.hidden = !mine || !!drag?.moved;
    if (tools.hidden) return;
    const ok = loose.discard || h?.ok, line = isLine(loose.kind);
    const say = loose.discard ? "Throw it away?" : h?.ok ? (line ? "It fits. Lay it here?" : `${CARDS[loose.kind].name}: play it here?`) : over ? h?.why : line ? "Drag it to a square, tap it to turn it" : `${CARDS[loose.kind].name}: ${loose.kind === "blow" || loose.kind === "fix" ? "drop it on a player's box" : loose.kind === "cut" ? "drop it on a line" : "drop it on a corner district"}`;
    tools.innerHTML = `<p>${esc(say ?? "")}</p><div><button type="button" data-do="back">${ICON.back}<span>Take back</span></button>${line ? `<button type="button" data-do="turn">${ICON.turn}<span>Turn</span></button>` : ""}<button type="button" class="go" data-do="ok" ${ok ? "" : "disabled"}>${ICON.ok}<span>${loose.discard ? "Throw away" : line ? "Lay it" : "Play it"}</span></button></div>`;
    // Below the card as its player sees it; above it when there is no room there. Never off the board.
    const at = plates()[loose.seat]?.rot ?? 0, a = (at * Math.PI) / 180, flat = Math.abs(at) === 90;
    const hw = flat ? 62 : 190, hh = flat ? 190 : 62;
    let out = 136, x = loose.x - Math.sin(a) * out, y = loose.y + Math.cos(a) * out;
    if (x < hw || x > 1920 - hw || y < hh || y > 1080 - hh) (x = loose.x + Math.sin(a) * out), (y = loose.y - Math.cos(a) * out);
    tools.style.transform = `translate(-50%, -50%) translate(${Math.max(hw + 8, Math.min(1912 - hw, x))}px, ${Math.max(hh + 8, Math.min(1072 - hh, y))}px) rotate(${at}deg)`;
  }
  /** The squares where the loose card may go: bright as it lies now, faint after turning it. */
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
  /** Send where the card is; the newest wins, and the board shows it at once. */
  async function act(name, payload) {
    if (!loose) return null;
    const l = loose;
    l.sent++;
    const r = await ctx.act(l.seat, name, payload);
    l.sent--;
    if (!gone && loose === l && !l.sent && !running) drawLoose();
    return r;
  }
  function toSurface(e) {
    const r = box.getBoundingClientRect(), d = (drag?.frame ?? localFrame(box))(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
    return { x: 960 + d.x, y: 540 + d.y };
  }
  const turnNow = () => (((Math.round(loose.angle / 90) % 4) + 4) % 4);
  function turn() {
    if (!loose || !isLine(loose.kind)) return;
    loose.angle += 90;
    cue(info, "card", 0.6);
    const h = view.held;
    view.held = { ...h, rot: turnNow(), ok: false };
    placeLoose();
    act("aim", { rot: turnNow(), cell: h.cell, to: null });
  }
  looseEl.addEventListener("pointerdown", (e) => {
    if (!loose || !mayAct(loose.seat) || drag) return;
    e.preventDefault();
    drag = { id: e.pointerId, frame: localFrame(box), cx: e.clientX, cy: e.clientY, from: { x: loose.x, y: loose.y }, moved: false };
    drag.start = toSurface(e);
    try { looseEl.setPointerCapture(e.pointerId); } catch {}
  });
  looseEl.addEventListener("pointermove", (e) => {
    if (!drag || drag.id !== e.pointerId || !loose) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.cx, e.clientY - drag.cy) < 9) return;
    drag.moved = true;
    const p = toSurface(e);
    loose.x = Math.max(30, Math.min(1890, drag.from.x + p.x - drag.start.x));
    loose.y = Math.max(30, Math.min(1050, drag.from.y + p.y - drag.start.y));
    placeLoose();
  });
  const drop = (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const d = drag;
    drag = null;
    if (!loose) return;
    if (!d.moved) return e.type === "pointerup" ? turn() : undefined;
    const c = $(".lo-discard").getBoundingClientRect();
    loose.discard = e.clientX > c.left && e.clientX < c.right && e.clientY > c.top && e.clientY < c.bottom;
    const h = view.held, line = isLine(loose.kind);
    let cell = null, to = null, r = turnNow();
    if (!loose.discard) {
      const x = Math.floor((loose.x - X0) / S), y = Math.floor((loose.y - Y0) / S), at = y * W + x;
      if (x >= 0 && y >= 0 && x < W && y < H && (line ? !view.grid[at] && at !== PLANT && !district(at) : h.cells.includes(at))) cell = at;
      if (line && cell !== null && !h.fits[r].includes(cell)) {
        // It fits here another way round: turn it by itself to the nearest way that does.
        const way = [1, 3, 2].find((k) => turnsOf(loose.kind).length > 1 && h.fits[(r + k) % 4].includes(cell));
        if (way) (loose.angle += way === 3 ? -90 : way * 90), (r = turnNow());
      }
      if (!line && cell === null) {
        const near = view.order.map((s) => [s, plates()[s]]).filter(([, p]) => p).map(([s, p]) => { const flat = Math.abs(p.rot) === 90; return [s, Math.abs(loose.x - p.x) < (flat ? 100 : 180) && Math.abs(loose.y - p.y) < (flat ? 180 : 100)]; }).find(([, hit]) => hit);
        if (near && (loose.kind === "blow" || loose.kind === "fix")) to = near[0];
      }
    }
    if (cell !== null) Object.assign(loose, middle(cell));
    else if (to !== null) Object.assign(loose, atPlate(to));
    cue(info, "card");
    view.held = { ...h, cell, to, rot: r, ok: line ? cell !== null && h.fits[r].includes(cell) : cell !== null || h.seats.includes(to), why: null };
    placeLoose();
    act("aim", { rot: r, cell, to });
  };
  looseEl.addEventListener("pointerup", drop);
  looseEl.addEventListener("pointercancel", drop);
  tools.addEventListener("click", async (e) => {
    const what = e.target.closest("button")?.dataset.do;
    if (!what || !loose) return;
    if (what === "turn") return turn();
    if (what === "back") return void act("back", {});
    const h = view.held, card = loose.card;
    if (loose.discard) return void act("toss", { card });
    if (isLine(loose.kind)) return void act("lay", { card, cell: h.cell, rot: h.rot });
    act("play", { card, cell: h.cell, to: h.to });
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
  function glow(cell, cls, ms) {
    const el = document.createElement("div"), m = middle(cell);
    el.className = `lo-ring ${cls}`;
    el.style.cssText = `left:${m.x}px;top:${m.y}px`;
    if (cls === "beam") el.innerHTML = `<span style="transform:rotate(${rot}deg)"><i class="lo-act" style="background-position:100% 0"></i></span>`;
    box.appendChild(el);
    setTimeout(() => el.remove(), ms);
  }

  // ---------- showing what happened ----------
  async function show(v, events) {
    const before = view, still = reduced();
    const ev = (name) => events.find((e) => e.name === name)?.data;
    const flung = ev("flung"), laid = ev("laid"), blow = ev("blow"), fix = ev("fix"), cut = ev("cut"), look = ev("look"), end = ev("roundEnd"), faulty = ev("faulty");
    const own = loose; // the card that was on its way, if any
    if (flung && v.held) {
      view = { ...v, held: null };
      drawLoose();
      await sling.fly(flung.seat, { id: String(flung.card), item: { kind: flung.kind, id: flung.card }, to: { ...landing(flung.seat), angle: isLine(flung.kind) ? v.held.rot * 90 : plates()[flung.seat]?.rot ?? 0 } });
      if (gone) return;
      cue(info, "card");
      if (flung.kind === "dead") burst(landing(flung.seat), "sparks", 900);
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
    if (!before || !(blow || fix || cut || look || ev("toss"))) {
      view = v;
      return drawAll(true);
    }
    const seat = (blow ?? fix ?? cut ?? look ?? ev("toss")).seat, kind = blow ? "blow" : fix ? "fix" : cut ? "cut" : look ? "look" : null;
    const goal = blow || fix ? atPlate((blow ?? fix).to) : cut || look ? middle((cut ?? look).cell) : null;
    if (goal && !own) await sling.fly(seat, { item: { kind }, to: { ...goal, angle: plates()[seat]?.rot ?? 0 } });
    if (!goal && !own) {
      // Thrown away: its back sails to the discard.
      const p = landing(seat), a = plates()[seat]?.rot ?? 0;
      await sling.flight(cardHTML(null), { ...p, angle: a }, { x: 1717, y: Math.abs(rot) === 90 ? 540 : 230, angle: a + 160, scale: 0.7 });
    }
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
      if (!gone) drawResult();
      while (waiters.length) waiters.shift()();
    }
  }

  // ---------- the end of a round ----------
  async function finale(d) {
    const p = (c) => Math.hypot((c % W) - 5, Math.floor(c / W) - 3);
    box.classList.add(d.crew ? "lo-dayof" : "lo-nightof");
    cells.forEach((el, c) => el.style.setProperty("--d", reduced() ? "0ms" : `${Math.round(p(c) * (d.crew ? 220 : 120))}ms`));
    cue(info, d.crew ? "cheer" : "night");
    await wait(reduced() ? 400 : 2600);
  }
  function drawResult() {
    const el = $(".lo-result"), r = view?.reveal;
    box.classList.toggle("lo-dayof", !!r && r.result.crew);
    box.classList.toggle("lo-nightof", !!r && !r.result.crew);
    el.hidden = !r;
    if (!r) return void (el.innerHTML = "");
    const stars = view.order.filter((x) => r.roles[x] === "stars");
    const rows = view.order.map((x) => {
      const g = r.result.gains[x], star = r.roles[x] === "stars";
      return `<li class="${star ? "stars" : ""}"><i class="lo-facepic" style="${facePos(view.order.indexOf(x))};--seat:${color(x)}"></i><i class="lo-role" style="${rolePos(r.roles[x])}"></i>
        <b>${esc(nameOf(x))}</b><span class="lo-fav ${g.fav ? "yes" : ""}">${star ? "dark" : "lit"} ${esc(placeName(r.favs[x]))}${g.fav ? " +2" : ""}</span><span class="lo-win">${g.win ? "won +3" : ""}</span><span class="lo-pts">${view.players[x].points}</span></li>`;
    });
    el.innerHTML = `<h2>${r.result.crew ? "Lights on!" : "Dawn, and a dark city"}</h2>
      <p>${r.result.crew ? `${r.result.lights} lights are on; the crew needed ${view.need}.` : `Only ${r.result.lights} of ${view.need} lights are on. ${stars.length ? "The stargazers win the round." : "There was no stargazer among you."}`} The faulty district was the ${esc(placeName(r.faulty))}.</p>
      <ul>${rows.join("")}</ul>${view.phase === "roundEnd" && info?.boardControl ? `<button type="button" data-next>${ICON.ok}<span>Next round</span></button>` : ""}`;
    el.style.transform = `translate(-50%, -50%) rotate(${rot}deg)`;
  }
  $(".lo-result").addEventListener("click", (e) => {
    if (e.target.closest("[data-next]")) ctx.skipTimer?.("next");
  });

  function drawAll(withPower) {
    if (!view || !info || gone) return;
    rot = ROT[info.frontEdge] ?? info.rotation ?? 0;
    box.dataset.facing = String(rot);
    box.style.setProperty("--rot", `${rot}deg`);
    drawPlates();
    drawStrips();
    drawLines(view);
    if (withPower) setPower(view);
    drawLoose();
    hum.set(info, Math.min(1, view.lights / view.need));
    if (!running || !view.reveal) drawResult();
  }

  // Now and then a shooting star over the dark city.
  let star = 0;
  function shootingStar() {
    star = setTimeout(() => {
      if (!reduced() && !document.hidden) {
        const el = document.createElement("i");
        el.className = "lo-star";
        el.style.cssText = `left:${300 + Math.random() * 1200}px;top:${40 + Math.random() * 300}px`;
        box.appendChild(el);
        setTimeout(() => el.remove(), 1300);
      }
      shootingStar();
    }, 25000 + Math.random() * 40000);
  }
  shootingStar();

  // A card half out at a seat's edge goes back if its phone falls silent.
  const quiet = new Map();
  return {
    update(v, events, i) {
      info = i;
      sling.info({ ...i });
      const news = events ?? [];
      if (!view) {
        view = v;
        drawAll(true);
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
    settings({ info: now, setPrefs }) {
      return [{ type: "toggle", label: "Hum of the city", hint: "A quiet hum that grows with every light", value: !!now?.prefs?.hum, onChange: (on) => setPrefs({ hum: on }) }];
    },
    whenIdle: () => (running || queue.length ? new Promise((r) => waiters.push(r)) : Promise.resolve()),
    destroy() {
      gone = true;
      clearTimeout(star);
      for (const t of quiet.values()) clearTimeout(t);
      hum.stop();
      sling.destroy();
      while (waiters.length) waiters.shift()();
      root.innerHTML = "";
    },
  };
}
