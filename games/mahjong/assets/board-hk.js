// Mahjong for four players on the board (E-166, E-170, docs/mahjong-plan.md 6.2). In the middle the wall as a square
// of stacks that shrinks as tiles are drawn (the live end lit, the dead end marked) round the compass (prevailing wind,
// hand, tiles left, dealer, dice, whose turn). In front of each seat, facing it: its discards in rows from the plate
// toward the middle, the last one raised with a ring running down while the others may claim it (without saying who
// may); to the plate's right its hidden tiles standing with its flowers and seasons above, to its left its sets laid
// down, all on the seat's mat (E-177, E-179; where everything lies: assets/layout-hk.js). A tile pushed off a phone comes in at its seat
// (the platform's sling) and flies onto the discards; a drawn tile flies from the wall to the seat. People at the
// table pull the wall's live end into their box to draw, or the open discard to claim it. After a hand the winning
// hand with its faan and everyone's payment; at the end the final standings. At the start of every hand the deal is
// played (E-194, assets/deal-hk.js): the dice roll, the break lights up, the tiles fly to the seats in blocks of four,
// the flowers go out and are replaced from the dead end.
import { esc, remainingMs, seatPlates } from "/shared/board-kit.js";
import { slingBoard } from "/shared/sling.js";
import { kindName, kindOf, tileSvg, WIND_CHARS, WIND_NAMES } from "/games/mahjong/assets/tiles.js";
import { cue } from "/games/mahjong/assets/sounds.js";
import { dealElapsed, dealSchedule, dealSig, PACE, reducedMotion, shortened, shownAt } from "/games/mahjong/assets/deal-hk.js";
import {
  bonusAt, boxAt, C, discardAt, matAt, DT, geo, hiddenAt, inShare, meldsAt, nextMeldAt, platePositions, ST, toBoard, toLocal, WALL_HALF, WALL_Y,
} from "/games/mahjong/assets/layout-hk.js";

const FLY = { w: 48, h: 64 }; // a tile in flight

const tile = (id, w, h, cls = "", attrs = "") => `<div class="mjb-t ${cls}" style="width:${w}px;height:${h}px" ${attrs}>${tileSvg(id, w, h)}</div>`;
const back = (w, h, cls = "") => `<div class="mjb-t back ${cls}" style="width:${w}px;height:${h}px">${tileSvg(0, w, h, { back: true })}</div>`;
const at = (b, inner, cls = "mjb-slot", attrs = "") => `<div class="${cls}" style="left:${b.x}px;top:${b.y}px" ${attrs}>${inner}</div>`;

function meldMarkup(m, w, h) {
  // A concealed kong: the two outer tiles face down.
  return `<div class="mjb-meld">${m.tiles.map((t, i) => (m.concealed && (i === 0 || i === 3) ? back(w, h) : tile(t, w, h, t === m.claimed ? "claimed" : ""))).join("")}</div>`;
}

export function hkBoard(box, ctx) {
  box.innerHTML = `<div class="mjb-wall"></div><div class="mjb-seats"></div><div class="mjb-compass"></div><div class="mjb-boxes"></div><div class="mjb-panel" hidden></div><div class="mjb-drag" hidden></div>`;
  const wallEl = box.querySelector(".mjb-wall");
  const seatsEl = box.querySelector(".mjb-seats");
  const compass = box.querySelector(".mjb-compass");
  const boxesEl = box.querySelector(".mjb-boxes");
  const panel = box.querySelector(".mjb-panel");
  const dragEl = box.querySelector(".mjb-drag");
  let view = null, info = null, panelKey = "", ring = 0, wallKey = "", stacks = [], gone = false, tickAt = 0;
  const groups = new Map();
  /** Discards on their way in: drawn hidden until their flight lands. */
  const landing = new Set();
  let flights = Promise.resolve(), busyUntil = 0;
  /** The deal being played (E-194): its schedule, when it began here, what it shows now; null when none is. */
  let dealing = null, dealtKey = "";
  const track = (p, ms = 0) => {
    busyUntil = Math.max(busyUntil, performance.now() + ms);
    flights = Promise.all([flights, p]).then(() => {});
  };
  const name = (seat) => info?.players?.find((p) => p.seat === seat)?.name ?? view?.players?.[seat]?.name ?? "?";
  const rotOf = (seat) => info?.seatPositions?.[seat]?.rot ?? 0;
  const speed = () => ({ slow: 1.5, fast: 0.7 })[info?.prefs?.anim] ?? 1;

  const sling = slingBoard(box, { render: (item, o) => (o.back || !item ? tileSvg(0, FLY.w, FLY.h, { back: true }) : tileSvg(Number(item.t), FLY.w, FLY.h)), size: FLY, speed, spread: 140 });

  // ---------------------------------------------------------------- the wall

  /** The 72 stacks in the order they are drawn from the live end (clockwise from the break the dice make). */
  function wallOrder(v) {
    const o = v.order;
    const cw = [o[0], o[3], o[2], o[1]];
    const sum = v.dice[0] + v.dice[1];
    const breakSeat = o[(o.indexOf(v.dealer) + sum - 1) % 4];
    const start = cw.indexOf(breakSeat);
    const out = [];
    const k0 = Math.min(17, sum);
    for (let k = k0; k < 18; k++) out.push({ side: start, k });
    for (let s = 1; s < 4; s++) for (let k = 0; k < 18; k++) out.push({ side: (start + s) % 4, k });
    for (let k = 0; k < k0; k++) out.push({ side: start, k });
    return { cw, out };
  }

  function buildWall(v) {
    const { cw, out } = wallOrder(v);
    wallEl.innerHTML = cw.map((seat) => `<div class="mjb-side" style="transform:rotate(${rotOf(seat)}deg)"></div>`).join("");
    const sides = [...wallEl.children];
    stacks = out.map(({ side, k }) => {
      const el = document.createElement("div");
      el.className = "mjb-stack";
      el.style.left = `${WALL_HALF - ST.step * (k + 1)}px`;
      el.style.top = `${WALL_Y - ST.h / 2}px`;
      el.innerHTML = tileSvg(0, ST.w, ST.h, { back: true });
      sides[side].appendChild(el);
      return { el, seat: cw[side], x: WALL_HALF - ST.step * (k + 0.5), y: WALL_Y };
    });
  }

  function drawWall() {
    const v = view;
    const key = `${v.handNo}|${v.dealer}|${v.dice}|${v.order}|${JSON.stringify(info?.seatPositions)}|${box.dataset.design}`;
    if (key !== wallKey) (wallKey = key), buildWall(v);
    const d = dealing?.shown;
    const live = d ? d.live : 144 - v.wall - v.dead, dead = d ? d.dead : v.dead;
    const drawable = !d && canPullDraw();
    stacks.forEach((s, i) => {
      // Tiles 2i (top) and 2i + 1 at the live end; the dead end takes from the other end, top first.
      let n = 0;
      for (const t of [2 * i, 2 * i + 1]) if (t >= live && t < 144 - dead) n++;
      s.el.dataset.n = String(n);
      s.el.classList.toggle("dead", i >= 65 && n > 0);
      s.el.classList.toggle("live", !d && n > 0 && i === Math.floor(live / 2) && v.phase !== "handOver" && v.phase !== "over");
      // (the deal: where the dice broke the wall, lit while the dice settle)
      s.el.classList.toggle("break", !!d?.breakLit && i === 0);
      s.el.classList.toggle("pull", drawable && s.el.classList.contains("live"));
    });
  }
  const liveStack = () => stacks[Math.floor((144 - view.wall - view.dead) / 2)];
  const deadStack = () => stacks[71 - Math.floor(view.dead / 2)] ?? stacks[71];
  const stackPose = (s) => (s ? { ...toBoard(rotOf(s.seat), s.x, s.y), angle: rotOf(s.seat) } : { ...C, angle: 0 });

  // ---------------------------------------------------------------- the seats

  function seatGroup(seat) {
    const at = info?.seatPositions?.[seat];
    if (!at) return null;
    let g = groups.get(seat);
    if (!g) {
      g = { el: document.createElement("div"), key: "" };
      g.el.className = "mjb-seat";
      seatsEl.appendChild(g.el);
      groups.set(seat, g);
    }
    g.el.style.transform = `rotate(${at.rot}deg)`;
    return { g, edge: at.edge };
  }

  function drawSeats(force = false) {
    const v = view;
    for (const seat of v.order) {
      const s = seatGroup(seat);
      if (!s) continue;
      const p = v.players[seat];
      const last = v.lastDiscard?.seat === seat ? v.lastDiscard.tile : null;
      const open = v.window && v.window.kind === "discard" && v.window.from === seat;
      // (during the deal, E-194: the hidden tiles and flowers that have arrived so far)
      const d = dealing?.shown;
      const count = d ? Math.max(0, d.count[seat] ?? 0) : p.count;
      const shownBonus = d ? p.bonus.slice(0, d.bonus[seat] ?? 0) : p.bonus;
      const key = JSON.stringify([p.discards, p.melds, shownBonus, count, last, open, s.edge, [...landing], canPullClaim()]);
      if (key === s.g.key && !force) continue;
      s.g.key = key;
      const n = p.discards.length, g = geo(s.edge);
      const discards = p.discards
        .map((t, i) => {
          const cls = [t === last ? `last${open ? " open" : ""}` : "", open && t === last && canPullClaim() ? "pull" : "", landing.has(t) ? "landing" : ""].join(" ");
          return at(discardAt(s.edge, i, n), tile(t, DT.w, DT.h, cls, `data-tile="${t}"`));
        })
        .join("");
      const sets = meldsAt(s.edge, p.melds);
      const melds = p.melds
        .map((m, k) => m.tiles.map((t, i) => at(sets[k][i], m.concealed && (i === 0 || i === 3) ? back(g.MT.w, g.MT.h) : tile(t, g.MT.w, g.MT.h, t === m.claimed ? "claimed" : ""))).join(""))
        .join("");
      const bonus = shownBonus.map((t, i) => at(bonusAt(s.edge, i), tile(t, g.BT.w, g.BT.h))).join("");
      const hidden = Array.from({ length: count }, (_, i) => at(hiddenAt(s.edge, i), `<div class="mjb-stand" style="width:${g.HT.w}px;height:${g.HT.h}px"></div>`)).join("");
      const m = matAt(s.edge);
      const mat = `<div class="mjb-mat" style="left:${m.x}px;top:${m.y}px;width:${m.w}px;height:${m.h}px"></div>`;
      s.g.el.innerHTML = mat + discards + melds + bonus + `<div class="mjb-hidden" title="${count} tiles" data-n="${count}">${hidden}</div>`;
    }
  }

  function drawCompass() {
    const v = view;
    compass.style.transform = `translate(-50%, -50%) rotate(${info?.rotation ?? 0}deg)`;
    const windowOpen = v.window && (v.phase === "claim" || v.phase === "rob");
    const turn = v.phase === "turn" ? `${esc(name(v.turn))}'s turn` : windowOpen ? (v.window.kind === "rob" ? "The kong may be robbed…" : "The tile may be claimed…") : v.phase === "handOver" ? "The hand is over" : v.phase === "over" ? "Game over" : "";
    compass.innerHTML = `<div class="mjb-wind" title="${WIND_NAMES[v.prevailing % 4]} round">${WIND_CHARS[v.prevailing % 4]}</div>
      <div class="mjb-round">${WIND_NAMES[v.prevailing % 4]} round · hand ${v.handNo}</div>
      <div class="mjb-count"><b>${dealing ? 144 - dealing.shown.live - dealing.shown.dead : v.wall}</b> tiles in the wall</div>
      <div class="mjb-dealer">Dealer ${esc(name(v.dealer))} <span class="mjb-dice ${dealing?.shown.rolling ? "rolling" : ""}">${die(v.dice[0])}${die(v.dice[1])}</span></div>
      <div class="mjb-turn ${windowOpen ? "window" : ""}">${turn}</div>`;
  }

  /** The ring round the last discard while its window is open, and a soft tick each second. */
  function drawRing() {
    cancelAnimationFrame(ring);
    const el = seatsEl.querySelector(".mjb-t.open");
    if (!el || !view.window) return;
    const total = remainingMs(info, "claim");
    if (total === null) return;
    const end = performance.now() + total;
    const full = Math.max(total, view.claimSeconds * 1000); // drawn again mid-window, it goes on from where it was
    const step = () => {
      const left = Math.max(0, end - performance.now());
      el.style.setProperty("--ring", `${Math.min(1, left / full) * 360}deg`);
      if (left > 300 && performance.now() >= tickAt) (tickAt = performance.now() + 1000), cue(info, "tick");
      if (left > 0 && el.isConnected && !gone) ring = requestAnimationFrame(step);
    };
    step();
  }

  function plates() {
    const v = view;
    // The plates further out than the platform puts them (E-193), so the wall in the middle has room.
    seatPlates(box, { ...info, seatPositions: platePositions(info?.seatPositions) }, (seat) => {
      const p = v.players[seat];
      if (!p) return "";
      const winner = v.phase === "over" && v.order.every((x) => v.players[x].score <= p.score);
      const badge = winner ? `<span class="mjb-badge win">Winner</span>` : seat === v.dealer && v.phase !== "over" ? `<span class="mjb-badge">Dealer</span>` : "";
      return `${badge}<span class="mjb-plate-wind">${WIND_CHARS[p.wind]}</span> ${WIND_NAMES[p.wind]} · <b>${p.score.toLocaleString("en-US")}</b>`;
    }, { active: v.phase === "turn" ? v.turn : null });
  }

  // ---------------------------------------------------------------- the result of a hand, the end

  function drawPanel() {
    const v = view, r = v.last;
    const show = !!r && (v.phase === "handOver" || v.phase === "over");
    panel.hidden = !show;
    if (!show) return void (panelKey = "");
    panel.style.transform = `translate(-50%, -50%) rotate(${info?.rotation ?? 0}deg)`;
    const key = JSON.stringify([r.hand, v.phase, info?.boardControl, box.dataset.design]);
    if (key === panelKey) return tickPanel();
    panelKey = key;
    let head, hand = "", items = "";
    if (r.winner === null) head = `<span class="mjb-icon">🀫</span> A draw: the wall is empty`;
    else {
      const who = esc(name(r.winner));
      head = r.selfDrawn ? `${who}: Mahjong, self-drawn` : `${who}: Mahjong on ${esc(name(r.from))}'s discard`;
      const h = r.hands[r.winner];
      const concealed = h.hand.filter((t) => t !== r.tile);
      const won = r.tile !== null && h.hand.includes(r.tile) ? tile(r.tile, 44, 59, "win") : "";
      hand = `<div class="mjb-hand">${[...concealed].sort((a, b) => kindOf(a) - kindOf(b)).map((t) => tile(t, 44, 59)).join("")}${won ? `<span class="mjb-gap"></span>${won}` : ""}${h.melds.length ? `<span class="mjb-gap"></span>${h.melds.map((m) => meldMarkup(m, 36, 48)).join("")}` : ""}${h.bonus.length ? `<span class="mjb-gap"></span>${h.bonus.map((t) => tile(t, 30, 40)).join("")}` : ""}</div>`;
      items = `<ul class="mjb-items">${r.items.map((i) => `<li><span>${esc(i.name)}${i.bonus ? " (bonus)" : ""}</span><b>${i.faan}</b></li>`).join("")}</ul>
        <div class="mjb-sum">${r.limit ? "Limit hand" : `${r.faan} faan`} · <b>${r.points.toLocaleString("en-US")} points</b>${r.tile !== null && !r.selfDrawn ? ` · on ${esc(kindName(kindOf(r.tile)))}` : ""}</div>`;
    }
    const order = [...v.order].sort((a, b) => v.players[b].score - v.players[a].score);
    const places = order.map((s) => 1 + order.filter((x) => v.players[x].score > v.players[s].score).length);
    const medal = (pl) => (v.phase === "over" ? ["🥇", "🥈", "🥉", "4"][pl - 1] ?? pl : "");
    const ch = (s) => (r.changes[s] > 0 ? `+${r.changes[s].toLocaleString("en-US")}` : r.changes[s] < 0 ? r.changes[s].toLocaleString("en-US") : "–");
    const table = `<table class="mjb-scores"><tr><th></th><th>Player</th><th>This hand</th><th>Points</th></tr>${order
      .map((s, i) => `<tr class="${s === r.winner ? "winner" : ""}"><td class="place">${medal(places[i])}</td><td>${WIND_CHARS[v.players[s].wind]} ${esc(name(s))}</td><td class="${r.changes[s] > 0 ? "up" : r.changes[s] < 0 ? "down" : ""}">${ch(s)}</td><td>${v.players[s].score.toLocaleString("en-US")}</td></tr>`)
      .join("")}</table>`;
    const next =
      v.phase === "handOver"
        ? `<div class="mjb-next"><span class="mjb-wait"></span>${info?.boardControl ? `<button type="button" class="mjb-go">Next hand</button>` : ""}</div>`
        : `<div class="mjb-final">Game over: ${esc(name(order[0]))} ${places[1] === 1 ? "and others share first place" : "wins"}</div>`;
    panel.classList.toggle("final", v.phase === "over");
    panel.innerHTML = `<div class="eyebrow">${v.phase === "over" ? "The final standings" : `Hand ${r.hand} · ${WIND_NAMES[r.prevailing % 4]} round`}</div><h2>${head}</h2>${hand}${items}${table}${next}`;
    tickPanel();
  }
  function tickPanel() {
    const w = panel.querySelector(".mjb-wait");
    if (!w) return;
    const ms = remainingMs(info, "hand");
    w.textContent = `Next hand in ${ms === null ? "a moment" : `${Math.ceil(ms / 1000)} s`}`;
  }
  const ticking = setInterval(() => view && !panel.hidden && tickPanel(), 500);
  panel.addEventListener("click", (e) => e.target.closest(".mjb-go") && ctx.skipTimer?.("hand"));

  // ---------------------------------------------------------------- pulling tiles on the board (Klaus, E-163)

  const control = () => info?.controlSeats ?? [];
  function canPullDraw() {
    const v = view;
    return !!v && v.phase === "turn" && v.needDraw && control().includes(v.turn);
  }
  function canPullClaim() {
    const v = view;
    return !!v && !!v.window && v.window.kind === "discard" && v.phase === "claim" && control().some((s) => s !== v.window.from && v.order.includes(s));
  }

  /** The board point under a pointer (the board is scaled to the screen, never turned as a whole). */
  function boardPoint(e) {
    const r = box.getBoundingClientRect();
    return { x: ((e.clientX - r.left) * 1920) / r.width, y: ((e.clientY - r.top) * 1080) / r.height };
  }
  /** The seat whose box (the area toward its seat plate) a board point lies in. */
  function seatAt(pt) {
    for (const seat of view.order) {
      const at = info?.seatPositions?.[seat];
      if (!at) continue;
      if (inShare(at.edge, toLocal(at.rot, pt.x, pt.y))) return seat;
    }
    return null;
  }
  function showBoxes(seats, hot) {
    boxesEl.innerHTML = seats
      .map((seat) => {
        const at = info.seatPositions[seat];
        const b = boxAt(at.edge);
        return `<div class="mjb-box ${seat === hot ? "hot" : ""}" style="transform:rotate(${at.rot}deg)"><div style="left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px"><span>${seat === hot ? "Let go to take it" : esc(name(seat))}</span></div></div>`;
      })
      .join("");
  }

  let pull = null;
  box.addEventListener("pointerdown", (e) => {
    if (!view || pull || (e.pointerType === "mouse" && e.button !== 0)) return;
    const stack = e.target.closest(".mjb-stack.pull");
    const disc = !stack && e.target.closest(".mjb-t.open.pull");
    if (!stack && !disc) return;
    e.preventDefault();
    const what = stack ? "draw" : "claim";
    const seats = what === "draw" ? [view.turn] : control().filter((s) => s !== view.window.from && view.order.includes(s));
    const pt = boardPoint(e);
    pull = { what, seats, pid: e.pointerId, from: pt, at: pt, src: stack || disc, v: view.v, tile: disc ? Number(disc.dataset.tile) : null };
    try {
      box.setPointerCapture(e.pointerId);
    } catch {}
    dragEl.hidden = false;
    dragEl.innerHTML = what === "draw" ? tileSvg(0, FLY.w, FLY.h, { back: true }) : tileSvg(pull.tile, FLY.w, FLY.h);
    pull.src.classList.add("pulling");
    moveDrag(pt);
    showBoxes(seats, null);
    cue(info, "select");
  });
  function moveDrag(pt) {
    dragEl.style.transform = `translate(${pt.x - FLY.w / 2}px, ${pt.y - FLY.h / 2}px) rotate(${info?.rotation ?? 0}deg) scale(1.1)`;
  }
  box.addEventListener("pointermove", (e) => {
    if (!pull || e.pointerId !== pull.pid) return;
    const pt = boardPoint(e);
    pull.at = pt;
    moveDrag(pt);
    const hot = seatAt(pt);
    pull.hot = pull.seats.includes(hot) ? hot : null;
    showBoxes(pull.seats, pull.hot);
  });
  async function letGo(e) {
    if (!pull || e.pointerId !== pull.pid) return;
    const p = pull;
    pull = null;
    boxesEl.innerHTML = "";
    const seat = e.type === "pointerup" ? p.hot : null;
    const home = () => {
      const r = p.src.getBoundingClientRect(), b = box.getBoundingClientRect();
      const to = { x: ((r.left + r.width / 2 - b.left) * 1920) / b.width, y: ((r.top + r.height / 2 - b.top) * 1080) / b.height };
      dragEl.animate([{ transform: dragEl.style.transform }, { transform: `translate(${to.x - FLY.w / 2}px, ${to.y - FLY.h / 2}px) scale(.5)` }], { duration: 220, easing: "ease-in" }).finished.then(() => {
        dragEl.hidden = true;
        p.src.classList.remove("pulling");
      }, () => {});
    };
    if (seat === null || seat === undefined || !view) return home();
    const r = await ctx.act(seat, p.what, { v: p.v });
    if (!r?.ok) return home();
    cue(info, p.what === "draw" ? "draw" : "setdown");
    pulledBy = p.what === "draw" ? seat : null;
    dragEl.animate([{ transform: dragEl.style.transform, opacity: 1 }, { transform: `${dragEl.style.transform} translateY(30px)`, opacity: 0 }], { duration: 260 }).finished.then(() => {
      dragEl.hidden = true;
      p.src.classList.remove("pulling"); // the stack's other tile stays
    }, () => {});
  }
  let pulledBy = null;
  box.addEventListener("pointerup", letGo);
  box.addEventListener("pointercancel", letGo);

  // ---------------------------------------------------------------- the deal (E-194, Klaus)

  /** The middle of a seat's hidden tiles i … i + n − 1 on the board, facing the seat. */
  function hiddenPose(seat, i, n = 1) {
    const edge = info?.seatPositions?.[seat]?.edge;
    const a = hiddenAt(edge, i), b = hiddenAt(edge, i + n - 1);
    return { ...toBoard(rotOf(seat), (a.x + b.x + b.w) / 2, a.y + a.h / 2), angle: rotOf(seat), scale: 1 };
  }
  function bonusPose(seat, i) {
    const edge = info?.seatPositions?.[seat]?.edge;
    const b = bonusAt(edge, i);
    return { ...toBoard(rotOf(seat), b.x + b.w / 2, b.y + b.h / 2), angle: rotOf(seat), scale: geo(edge).BT.w / FLY.w };
  }
  /** Stacks i … j of the wall, their middle (a block of four is two stacks side by side). */
  function stacksPose(i, j) {
    const a = stackPose(stacks[i]), b = stackPose(stacks[j] ?? stacks[i]);
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, angle: a.angle };
  }
  /** What flies: n stacks' backs (a block: two stacks of two), in the wall's size. */
  const backs = (n) => `<div class="mjb-dealfly">${Array.from({ length: n }, () => `<div class="mjb-dealfly-stack" style="width:${ST.w}px;height:${ST.h}px">${tileSvg(0, ST.w, ST.h, { back: true })}</div>`).join("")}</div>`;

  /**
   * Plays the deal from `elapsed` ms into it (the deal timer's clock, shared with the phones). The rules have dealt
   * already: the wall, the hidden tiles and the flowers are drawn from the schedule (`dealing.shown`) until it ends,
   * then from the view again. Reduced motion: the whole deal in a second, nothing flying.
   */
  function startDeal(v, elapsed) {
    const bonus = Object.fromEntries(v.order.map((s) => [s, v.players[s]?.bonus?.length ?? 0]));
    const short = reducedMotion();
    const sched = short ? shortened(dealSchedule({ order: v.order, dealer: v.dealer, bonus })) : dealSchedule({ order: v.order, dealer: v.dealer, bonus });
    const t0 = performance.now() - (short ? 0 : elapsed);
    let done;
    const finished = new Promise((r) => (done = r));
    dealing = { sched, t0, sig: dealSig(v), timers: [], done, short, rolling: null, shown: shownAt(sched, performance.now() - t0) };
    box.classList.add("mjb-dealing");
    box.classList.toggle("mjb-dealing-short", short);
    if (performance.now() - t0 < 300) cue(info, "wash");
    const later = (ms, f) => dealing.timers.push(setTimeout(f, Math.max(0, ms - (performance.now() - t0))));
    for (const st of sched.steps) {
      if (st.at >= performance.now() - t0) later(st.at, () => dealStep(st));
      if (st.land > st.at) later(st.land, refreshDeal);
    }
    later(sched.end + 20, () => finishDeal());
    track(finished, Math.max(0, sched.end - (performance.now() - t0)));
    refreshDeal();
  }

  function refreshDeal() {
    if (!dealing || gone) return;
    dealing.shown = shownAt(dealing.sched, performance.now() - dealing.t0);
    drawWall();
    drawSeats();
    if (dealing.rolling !== dealing.shown.rolling) (dealing.rolling = dealing.shown.rolling), drawCompass();
    // (the tiles in the wall counting down with it)
    const left = compass.querySelector(".mjb-count b");
    if (left) left.textContent = String(144 - dealing.shown.live - dealing.shown.dead);
  }

  function dealStep(st) {
    if (!dealing || gone) return;
    refreshDeal();
    if (st.kind === "block" || st.kind === "single" || st.kind === "replace") cue(info, "deal", { volume: st.n === 4 ? 1 : 0.7 });
    if (st.kind === "flower") cue(info, "flower");
    if (dealing.short || !info?.seatPositions?.[st.seat ?? view.dealer]) return;
    const shown = dealing.shown;
    const fly = (markup, from, to) => track(sling.flight(markup, from, to, PACE.fly));
    if (st.kind === "block" || st.kind === "single") {
      const first = st.live - st.n;
      fly(backs(st.n === 4 ? 2 : 1), stacksPose(Math.floor(first / 2), Math.floor((st.live - 1) / 2)), hiddenPose(st.seat, shown.count[st.seat], st.n));
    } else if (st.kind === "replace") {
      fly(backs(1), stackPose(stacks[71 - Math.floor((st.dead - 1) / 2)]), hiddenPose(st.seat, shown.count[st.seat]));
    } else if (st.kind === "flower") {
      const t = view.players[st.seat]?.bonus?.[st.i];
      if (t !== undefined) fly(`<div class="mjb-dealfly">${tileSvg(t, FLY.w, FLY.h)}</div>`, hiddenPose(st.seat, Math.max(0, shown.count[st.seat])), bonusPose(st.seat, st.i));
    }
  }

  /** The deal is over, or cut short (the game moved on, the board goes): everything as the view has it. */
  function finishDeal(cut = false) {
    if (!dealing) return;
    const d = dealing;
    dealing = null;
    d.timers.forEach(clearTimeout);
    if (cut) for (const el of box.querySelectorAll(".sling-flight")) if (el.querySelector(".mjb-dealfly")) el.getAnimations().forEach((a) => a.cancel());
    box.classList.remove("mjb-dealing", "mjb-dealing-short");
    d.done();
    if (!gone && view) redraw();
  }

  // ---------------------------------------------------------------- events

  /** A discard's place on the board, facing its seat. */
  function discardPose(seat, i, n) {
    const b = discardAt(info?.seatPositions?.[seat]?.edge, i, n);
    return { ...toBoard(rotOf(seat), b.x + b.w / 2, b.y + b.h / 2), angle: rotOf(seat), scale: DT.w / FLY.w };
  }
  function meldPose(seat) {
    const edge = info?.seatPositions?.[seat]?.edge;
    const b = nextMeldAt(edge, view?.players?.[seat]?.melds ?? []);
    return { ...toBoard(rotOf(seat), b.x + b.w / 2, b.y + b.h / 2), angle: rotOf(seat), scale: geo(edge).MT.w / FLY.w };
  }

  function animate(events, before) {
    for (const e of events ?? []) {
      const d = e.data ?? {};
      // (the deal's sounds come with its animation when it plays, E-194)
      if (e.name === "deal") !dealing && cue(info, "wash");
      else if (e.name === "discard") {
        cue(info, "setdown", { delay: 0.25 * speed() });
        const p = view.players[d.seat];
        const i = p?.discards.lastIndexOf(d.tile) ?? -1;
        if (i < 0 || !info?.seatPositions?.[d.seat]) continue;
        landing.add(d.tile);
        const go = sling.fly(d.seat, { id: String(d.tile), item: { t: d.tile }, to: discardPose(d.seat, i, p.discards.length) }).then(() => {
          landing.delete(d.tile);
          if (!gone && view) drawSeats(), drawRing(); // the seats are written anew, the ring's tile with them
        });
        track(go);
      } else if (e.name === "draw") {
        if (pulledBy === d.seat && d.end === "live") {
          pulledBy = null;
          continue;
        }
        cue(info, "draw");
        if (info?.seatPositions?.[d.seat]) track(sling.toSeat(d.seat, { from: stackPose(d.end === "dead" ? deadStack() : before.live ?? liveStack()) }));
      } else if (e.name === "flower") !dealing && cue(info, "flower", { delay: 0.2 });
      else if (e.name === "claim") {
        cue(info, d.type === "kong" ? "kong" : d.type === "win" ? "setdown" : "meld");
        const from = before.discard;
        if (from && info?.seatPositions?.[d.seat] && d.type !== "win") track(sling.flight(tileSvg(d.tile, FLY.w, FLY.h), from, meldPose(d.seat)), 500);
      } else if (e.name === "kong" || e.name === "kongMade") cue(info, "kong");
      else if (e.name === "win") (cue(info, "win"), track(Promise.resolve(), 900));
      else if (e.name === "washout") cue(info, "drawgame");
    }
  }

  function redraw(force = false) {
    drawWall();
    drawSeats(force);
    drawCompass();
    plates();
    drawPanel();
    drawRing();
  }

  return {
    update(v, events, i) {
      // Where things were before this update: the open discard (a claim takes it from there), the live end.
      const before = {};
      if (view?.lastDiscard && info) {
        const p = view.players[view.lastDiscard.seat];
        const k = p?.discards.lastIndexOf(view.lastDiscard.tile);
        if (k >= 0) before.discard = discardPose(view.lastDiscard.seat, k, p.discards.length);
      }
      if (view && stacks.length) before.live = liveStack();
      // The game moved on during the deal (a move from elsewhere, a timer): the deal ends at once (E-194).
      if (dealing && dealSig(v) !== dealing.sig) finishDeal(true);
      view = v;
      info = i;
      sling.info(i);
      // A new hand: its deal is played once, when first seen within a moment of its start (a board loaded mid-deal
      // shows it dealt). The deal timer's deadline is the clock the phones use too.
      const dealKey = `${v.handNo}|${v.dealer}|${v.dice}`;
      if (!dealing && dealKey !== dealtKey && v.mode === "hk" && i?.seatPositions) {
        const elapsed = dealElapsed(v, remainingMs(i, "deal"));
        dealtKey = dealKey;
        if (elapsed !== null) startDeal(v, elapsed);
      }
      if (pull && (v.v !== pull.v || (pull.what === "draw" ? !canPullDraw() : !canPullClaim()))) {
        dragEl.hidden = true;
        boxesEl.innerHTML = "";
        pull.src.classList.remove("pulling");
        pull = null;
      }
      animate(events, before);
      redraw();
    },
    redraw: () => view && ((wallKey = ""), (panelKey = ""), redraw(true)),
    gesture: (seat, data) => sling.gesture(seat, data),
    whenIdle() {
      const wait = busyUntil - performance.now();
      return Promise.all([flights, wait > 0 ? new Promise((r) => setTimeout(r, wait)) : null]).then(() => {});
    },
    settings({ info: inf, setPrefs, remember }) {
      // The time to claim a discard may change during the game (E-178, Klaus): a rule, so the board sends it for a player
      // at the table and asks the table to remember it for the next game; without one it stays the locked setting.
      const by = (inf?.controlSeats ?? []).find((x) => view?.order?.includes(x));
      const claim =
        view && !view.over && by !== undefined
          ? [{
              type: "choice", setting: "claimSeconds", label: "Time to claim a discard", value: String(view.claimSeconds),
              hint: "How long everyone may claim a discard. Counts from the next discard; a phone's Decline ends the wait sooner.",
              options: [3, 5, 8, 12, 20].map((n) => ({ value: String(n), label: `${n} seconds` })),
              onChange: async (val) => {
                const r = await ctx.act(by, "rule", { claimSeconds: Number(val) });
                if (r?.ok) remember?.({ claimSeconds: String(val) });
              },
            }]
          : [];
      return [
        ...claim,
        {
          type: "choice", label: "Animation speed", value: inf?.prefs?.anim ?? "normal",
          options: [{ value: "slow", label: "Slow" }, { value: "normal", label: "Normal" }, { value: "fast", label: "Fast" }],
          onChange: (a) => setPrefs({ anim: a }),
        },
      ];
    },
    destroy() {
      gone = true;
      if (dealing) dealing.timers.forEach(clearTimeout), dealing.done(), (dealing = null);
      clearInterval(ticking);
      cancelAnimationFrame(ring);
      sling.destroy();
      box.innerHTML = "";
    },
  };
}

const PIPS = { 1: [[9, 9]], 2: [[5, 5], [13, 13]], 3: [[5, 5], [9, 9], [13, 13]], 4: [[5, 5], [13, 5], [5, 13], [13, 13]], 5: [[5, 5], [13, 5], [9, 9], [5, 13], [13, 13]], 6: [[5, 4], [13, 4], [5, 9], [13, 9], [5, 14], [13, 14]] };
function die(n) {
  return `<svg class="mjb-die" viewBox="0 0 18 18" width="22" height="22"><rect x=".5" y=".5" width="17" height="17" rx="4" fill="#f7f1e1"/>${(PIPS[n] ?? []).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.9" fill="${n === 1 || n === 4 ? "#c62828" : "#1d2a44"}"/>`).join("")}</svg>`;
}
