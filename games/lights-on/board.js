// Lights On's board (E-209, E-210): the city as a painted night map of 11 × 7 squares, the power plant in its middle, the
// seat plates on all four sides, a strip with the lights and one with the discard and the time to dawn. Every square is a
// picture in two versions, dark and lit; the lit one fades in as the current reaches it. The cable is drawn on top.
// A card flung from a phone (the platform's sling) lies loose on the board: its player drags it to a square, a player's
// box or the discard, taps it to turn it, and says Lay it. Until then it can always be taken back.
// The board may face any edge: the map stays, pictures and words turn. Reduced motion: everything only fades.
import { esc, localFrame, playerColor, ROT, seatPlates, svg, useStyles } from "/shared/board-kit.js";
import { slingBoard } from "/shared/sling.js";
import { binStack, cableSVG, cardHTML, CARDS, CELLS, cellLayers, district, DISTRICTS, facePos, H, ICON, isLine, layers, leanOf, maskOf, NEXT, pastText, pictureOf, PLANT, placeName, power, rolePos, routePath, terminalsSVG, W } from "/games/lights-on/assets/shared.js";
import { placeOfZone } from "/games/lights-on/assets/astro.js";
import { nightSky } from "/games/lights-on/assets/skyview.js";
import { KEY, remember } from "/games/lights-on/assets/portraits.js";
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
    el.innerHTML = `<div class="lo-face">${cellLayers(c)}</div>${c === PLANT ? "" : `<i class="lo-stars" style="background-position:${-(c % W) * S}px ${-Math.floor(c / W) * S}px"></i>`}${d ? `<div class="lo-label"><span>${d.name}</span></div><div class="lo-worth">${ICON.bulb}<b>${d.lights}</b></div><div class="lo-out">${ICON.fuse}<span>faulty</span></div>` : ""}`;
    $(".lo-city").appendChild(el);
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
      }
      if (el.classList.contains("live") === on) continue;
      const ms = reduced() ? 0 : Math.max(0, delay(c));
      longest = Math.max(longest, ms);
      el.style.setProperty("--d", `${ms}ms`);
      el.classList.toggle("live", on);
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
      if (!view?.sky.watch || !mayWatch() || Date.now() - touchedSky < 10000) return;
      touchedSky = Date.now();
      ctx.act(info.controlSeats[0], "watch", {});
    },
  });
  /** This board may hold the game for everybody: the table's own, with somebody sitting at it. */
  const mayWatch = () => !!info?.boardControl && (info.controlSeats ?? []).length > 0 && !info.over;
  const showLines = () => lines ?? info?.prefs?.skyLines !== false;
  function drawSky() {
    const s = view.sky;
    if (s.at === null && !told && mayWatch() && view.phase === "playing") {
      told = true;
      ctx.act(info.controlSeats[0], "night", { at: born, ...zone });
    }
    heaven.set(s.at === null ? { at: born, lat: s.lat, lon: s.lon, ...(s.zone ? zone : {}) } : s);
    heaven.face(rot);
    heaven.lines(showLines());
    box.classList.toggle("lo-nostars", info?.prefs?.skyStars === false);
    if (box.classList.contains("lo-watch") !== s.watch) {
      box.classList.toggle("lo-watch", s.watch);
      heaven.close();
    }
  }
  heaven.element.addEventListener("click", (e) => {
    const p = toSurface(e);
    heaven.tap(p.x - X0, p.y - Y0);
  });
  $(".lo-strip.right").addEventListener("click", (e) => {
    const what = e.target.closest("[data-sky]")?.dataset.sky;
    if (what === "lines") (lines = !showLines()), heaven.lines(lines), drawStrips();
    else if (what === "watch" && mayWatch()) view.sky.watch ? ctx.skipTimer?.("watch") : ctx.act(info.controlSeats[0], "watch", {});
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
  function plateText(seat) {
    const p = view.players[seat];
    if (!p) return "";
    const r = view.reveal, role = r?.roles[seat], won = view.phase === "over" && best() > 0 && p.points === best();
    const pts = view.rounds > 1 || r ? ` · ${p.points}${r ? "" : p.points === 1 ? " pt" : " pts"}` : "";
    return `<i class="lo-facepic" style="${facePos(p.face)}"></i>${role ? `<i class="lo-role" style="${rolePos(role)}"></i>` : `<i class="lo-lamp${p.blown ? " blown" : ""}">${p.blown ? ICON.fuse : ICON.bulb}</i>`}
      ${r ? (role === "stars" ? "Stargazer" : "Crew") : p.blown ? "fuse blown" : `${p.cards} ${p.cards === 1 ? "card" : "cards"}`}${pts}${won ? `<span class="lo-badge">${ICON.trophy}Winner</span>` : ""}`;
  }
  const best = () => Math.max(...view.order.map((x) => view.players[x].points));
  const seated = () => (info?.players ?? []).filter((p) => p.seat !== null && info.seatPositions?.[p.seat]);
  const plateOf = (seat) => box.querySelectorAll(".kit-plates > .kit-plate")[seated().findIndex((p) => p.seat === seat)] ?? null;
  function drawPlates() {
    seatPlates(box, { ...info, seatPositions: plates() }, plateText, { active: view.phase === "playing" && !view.sky.watch ? view.turn : null });
    const h = view.held, ok = h && !isLine(h.kind) ? h.seats : [];
    for (const p of seated()) {
      const el = plateOf(p.seat);
      if (!el) continue;
      el.dataset.seat = String(p.seat);
      el.classList.toggle("lo-dark", !!view.players[p.seat]?.blown && !view.reveal);
      el.classList.toggle("lo-target", ok.includes(p.seat));
    }
  }
  let pile = 0, airborne = 0; // the cards the bin shows: one on its way there joins it when it lands
  function drawStrips() {
    if (!airborne) pile = view.thrown;
    const v = view, bulbs = Array.from({ length: v.need }, (_, i) => `<i class="${i < v.lights ? "on" : ""}">${ICON.bulb}</i>`).join("");
    const past = v.past.slice(-3).reverse().map((p) => `<li><i style="background:${color(p.seat)}"></i><span><b>${esc(nameOf(p.seat))}</b> ${esc(pastText(p, nameOf))}</span></li>`).join("");
    $(".lo-strip.left .lo-in").innerHTML = `<div class="lo-part lo-lights"><b class="lo-num">${v.lights}<small> of ${v.need}</small></b><span>lights on</span><div class="lo-bulbs">${bulbs}</div></div>
      <div class="lo-part"><b class="lo-num">${v.left}</b><span>cards left</span></div>${v.rounds > 1 ? `<div class="lo-part"><span>Round</span><b class="lo-mid">${v.round} of ${v.rounds}</b></div>` : ""}
      <div class="lo-part lo-past"><span>Last moves</span><ul>${past || "<li><span>The storm has just passed.</span></li>"}</ul></div>`;
    const night = v.left / v.total;
    $(".lo-strip.right .lo-in").innerHTML = `<div class="lo-part lo-discard"><div class="lo-pile${pile ? " some" : ""}" data-thrown="${pile}">${ICON.bin}${binStack(pile).map(([x, y, a]) => cardHTML(null).replace("<div ", `<div style="transform:translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${a.toFixed(1)}deg)" `)).join("")}</div><span>Drop a card here to throw it away</span></div>
      <div class="lo-part lo-clock"><span>Night</span><div class="lo-track" style="--left:${night.toFixed(3)}"><i></i><b></b></div><span>Dawn</span></div>
      ${v.sky.watch || (v.phase === "playing" && mayWatch()) ? `<div class="lo-part lo-watchers">${v.sky.watch ? `<button type="button" data-sky="lines" class="${showLines() ? "on" : ""}">${ICON.figure}<span>Lines</span></button>` : ""}${mayWatch() ? `<button type="button" data-sky="watch" class="${v.sky.watch ? "go" : ""}">${v.sky.watch ? ICON.bulb : ICON.star}<span>${v.sky.watch ? "Back to the city" : "Skywatch"}</span></button>` : ""}</div>` : ""}`;
    $(".lo-dawn").style.opacity = String(Math.max(0, (0.75 - night) / 0.75).toFixed(2));
    for (const el of box.querySelectorAll(".lo-strip")) {
      el.classList.toggle("wide", Math.abs(rot) === 90);
      el.style.setProperty("--rot", `${rot}deg`);
    }
  }

  // ---------- the loose card ----------
  // A card on its way (view.held). It lies straight only where it may be played; anywhere else it leans. Its player moves
  // it here or on the phone's map; what is shown while a finger drags it is sent on square by square, so that the
  // phone's map follows.
  let loose = null; // { key, seat, kind, card, x, y, angle, discard, want }
  let drag = null, flying = false, sending = null, touched = 0;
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
  const baseAngle = (h) => (isLine(h.kind) ? h.rot * 90 : (plates()[h.seat]?.rot ?? 0));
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
  const boxOf = (seat) => ({ ...atPlate(seat), angle: plates()[seat]?.rot ?? 0 });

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
    const at = plates()[loose.seat]?.rot ?? 0, a = (at * Math.PI) / 180, flat = Math.abs(at) === 90;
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
    touched = Date.now();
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
    touched = Date.now();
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
    const c = $(".lo-discard").getBoundingClientRect(), h = view.held, seat = plateUnder(), who = loose.kind === "blow" || loose.kind === "fix";
    cue(info, "card");
    if (e.clientX > c.left && e.clientX < c.right && e.clientY > c.top && e.clientY < c.bottom) {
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
  /** A player whose phone went away leaves no card lying about: after half a minute untouched it goes back to the hand. */
  let awayTimer = 0;
  function watchAway() {
    clearTimeout(awayTimer);
    const h = view?.held, p = h && info.players?.find((x) => x.seat === h.seat);
    if (!p || p.connected || !mayAct(h.seat)) return;
    awayTimer = setTimeout(() => {
      if (gone || !view.held || view.held.card !== h.card) return;
      if (Date.now() - touched < 29000 || drag) return watchAway();
      act("back", {});
    }, 30000);
  }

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
      // From now on it lies on a square for everybody, the phone's map too.
      if (h.cell === null && h.to === null && mayAct(h.seat)) aim({ cell: landing(h.seat) }), placeLoose();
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
      if (blow || fix) await arcCard(kind, 0, boxOf(seat), { ...goal, angle: plates()[seat]?.rot ?? 0 });
      else await sling.fly(seat, { item: { kind }, to: { ...goal, angle: plates()[seat]?.rot ?? 0 } });
    }
    if (gone) return;
    // Used or thrown away, it ends face down on the pile; so does a line that was cut.
    const start = own ? { x: own.x, y: own.y, angle: own.angle } : goal ? { ...goal, angle: plates()[seat]?.rot ?? 0 } : { ...middle(landing(seat)), angle: plates()[seat]?.rot ?? 0 };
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
      return `<li class="${star ? "stars" : ""}"><i class="lo-facepic" style="${facePos(view.players[x].face)};--seat:${color(x)}"></i><i class="lo-role" style="${rolePos(r.roles[x])}"></i>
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
    drawSky();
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
      setTimeout(() => !gone && view && watchAway());
      const news = (events ?? []).filter((e) => e.name !== "portrait");
      for (const e of events ?? []) if (e.name === "portrait") keepPortrait(e.data);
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
    settings({ info: now, setPrefs, confirm }) {
      const kept = ctx.store && now?.boardControl !== false ? [{ type: "button", label: "Portraits people chose", hint: "Kept on this table by name, for the next game", action: "Forget portraits", onChange: async () => {
        if (await confirm("Forget portraits?", "The next game chooses everybody's portrait anew.", "Forget")) ctx.store.set(KEY, null);
      } }] : [];
      return [{ type: "toggle", label: "Hum of the city", hint: "A quiet hum that grows with every light", value: !!now?.prefs?.hum, onChange: (on) => setPrefs({ hum: on }) },
        { type: "toggle", label: "Stars on the dark squares", hint: "The real sky over the place in the game's settings, as the game began", value: now?.prefs?.skyStars !== false, onChange: (on) => setPrefs({ skyStars: on }) },
        { type: "toggle", label: "Lines and names of the constellations", hint: "In Skywatch and over a dark city", value: now?.prefs?.skyLines !== false, onChange: (on) => ((lines = null), setPrefs({ skyLines: on })) },
        ...kept];
    },
    whenIdle: () => (running || queue.length ? new Promise((r) => waiters.push(r)) : Promise.resolve()),
    destroy() {
      gone = true;
      clearTimeout(star);
      clearTimeout(awayTimer);
      for (const t of quiet.values()) clearTimeout(t);
      hum.stop();
      heaven.destroy();
      sling.destroy();
      while (waiters.length) waiters.shift()();
      root.innerHTML = "";
    },
  };
}
