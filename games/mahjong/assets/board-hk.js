// Mahjong for four players on the board (E-166, docs/mahjong-plan.md 6.2), the plain phase-1 table: in the middle the
// compass (prevailing wind, hand, the wall's count, the dealer, the dice); in front of each seat, facing it, its
// discard rows, its sets laid down, its flowers and seasons and the number of its hidden tiles. The claim window shows
// as a ring running down round the last discard, without saying who may claim. After a hand the winning hand with its
// faan and everyone's change; at the end the ranking. Phase 2 adds the wall's stacks, pulling and slinging tiles.
import { esc, ping, playSound, remainingMs, seatPlates } from "/shared/board-kit.js";
import { tileSvg, WIND_CHARS, WIND_NAMES } from "/games/mahjong/assets/tiles.js";

const SOUNDS = {
  "mj-discard": (ctx, t, out) => ping(ctx, out, t, { freq: 520, partials: [1, 2.7, 4.1], decay: 0.07, gain: 0.28 }),
  "mj-claim": (ctx, t, out) => [0, 0.07, 0.14].forEach((d) => ping(ctx, out, t + d, { freq: 600, partials: [1, 2.6], decay: 0.06, gain: 0.22 })),
  "mj-flower": (ctx, t, out) => ping(ctx, out, t, { freq: 2200, decay: 0.5, gain: 0.08 }),
  "mj-win": (ctx, t, out) => [523, 659, 784, 1047].forEach((f, i) => ping(ctx, out, t + i * 0.12, { freq: f, decay: 0.7, gain: 0.25 })),
  "mj-washout": (ctx, t, out) => ping(ctx, out, t, { freq: 110, partials: [1, 2.1, 3.3], decay: 1.2, gain: 0.3 }),
};

const DT = { w: 36, h: 48 }; // a discard
const MT = { w: 30, h: 40 }; // a set laid down
const BT = { w: 24, h: 32 }; // a flower or season
const depth = (edge) => (edge === "east" || edge === "west" ? 960 : 540);

const tile = (id, w, h, cls = "") => `<div class="mjb-t ${cls}" style="width:${w}px;height:${h}px">${tileSvg(id, w, h)}</div>`;
const back = (w, h, cls = "") => `<div class="mjb-t ${cls}" style="width:${w}px;height:${h}px">${tileSvg(0, w, h, { back: true })}</div>`;

function meldMarkup(m) {
  // A concealed kong: the two outer tiles face down.
  return `<div class="mjb-meld">${m.tiles.map((t, i) => (m.concealed && (i === 0 || i === 3) ? back(MT.w, MT.h) : tile(t, MT.w, MT.h, t === m.claimed ? "claimed" : ""))).join("")}</div>`;
}

export function hkBoard(box, ctx) {
  box.innerHTML = `<div class="mjb-seats"></div><div class="mjb-compass"></div><div class="mjb-panel" hidden></div>`;
  const seatsEl = box.querySelector(".mjb-seats");
  const compass = box.querySelector(".mjb-compass");
  const panel = box.querySelector(".mjb-panel");
  let view = null, info = null, idleAt = 0, panelKey = "", ring = 0;
  const groups = new Map();
  const sound = (name) => playSound(info, name, SOUNDS[name]);
  const name = (seat) => info?.players?.find((p) => p.seat === seat)?.name ?? view?.players?.[seat]?.name ?? "?";

  function seatGroup(seat) {
    let g = groups.get(seat);
    const at = info?.seatPositions?.[seat];
    if (!at) return null;
    if (!g) {
      g = { el: document.createElement("div"), key: "" };
      g.el.className = "mjb-seat";
      seatsEl.appendChild(g.el);
      groups.set(seat, g);
    }
    g.el.style.transform = `rotate(${at.rot}deg)`;
    return { g, d: depth(at.edge) };
  }

  function drawSeats() {
    for (const seat of view.order) {
      const s = seatGroup(seat);
      if (!s) continue;
      const p = view.players[seat];
      const last = view.lastDiscard?.seat === seat ? view.lastDiscard.tile : null;
      const open = view.window && view.window.kind === "discard" && view.window.from === seat;
      const key = JSON.stringify([p.discards, p.melds, p.bonus, p.count, last, open, s.d]);
      if (key === s.g.key) continue;
      s.g.key = key;
      const per = 6, x0 = -(per * (DT.w + 2)) / 2;
      const discards = p.discards
        .map((t, i) => `<div class="mjb-slot" style="left:${x0 + (i % per) * (DT.w + 2)}px;top:${150 + Math.floor(i / per) * (DT.h + 3)}px">${tile(t, DT.w, DT.h, t === last ? `last${open ? " open" : ""}` : "")}</div>`)
        .join("");
      const melds = `<div class="mjb-melds" style="top:${s.d - 180}px">${p.melds.map(meldMarkup).join("")}</div>`;
      const bonus = `<div class="mjb-bonus" style="top:${s.d - 92 - BT.h / 2}px">${p.bonus.map((t) => tile(t, BT.w, BT.h)).join("")}</div>`;
      const hidden = `<div class="mjb-hidden" style="top:${s.d - 92 - 16}px">${back(18, 24)}<b>${p.count}</b></div>`;
      s.g.el.innerHTML = discards + melds + bonus + hidden;
    }
  }

  function drawCompass() {
    const v = view;
    compass.style.transform = `translate(-50%, -50%) rotate(${info?.rotation ?? 0}deg)`;
    const left = v.wall;
    compass.innerHTML = `<div class="mjb-wind">${WIND_CHARS[v.prevailing % 4]}</div>
      <div class="mjb-round">${WIND_NAMES[v.prevailing % 4]} round · hand ${v.handNo}</div>
      <div class="mjb-wall"><span>${left}</span> tiles in the wall</div>
      <div class="mjb-dealer">Dealer: ${esc(name(v.dealer))} <span class="mjb-dice">⚀ ${v.dice[0]} · ${v.dice[1]}</span></div>`;
  }

  /** The ring round the last discard while its window is open. */
  function drawRing() {
    cancelAnimationFrame(ring);
    const el = seatsEl.querySelector(".mjb-t.open");
    if (!el || !view.window) return;
    const total = remainingMs(info, "claim");
    if (total === null) return;
    const end = performance.now() + total;
    const step = () => {
      const left = Math.max(0, end - performance.now());
      el.style.setProperty("--ring", `${Math.min(1, left / Math.max(total, 1)) * 360}deg`);
      if (left > 0 && el.isConnected) ring = requestAnimationFrame(step);
    };
    step();
  }

  function plates() {
    const v = view;
    seatPlates(box, info, (seat) => {
      const p = v.players[seat];
      if (!p) return "";
      const dealer = seat === v.dealer ? `<span class="mjb-badge">Dealer</span>` : "";
      return `${dealer}<span class="mjb-plate-wind">${WIND_CHARS[p.wind]} ${WIND_NAMES[p.wind]}</span> · ${p.score.toLocaleString("en-US")}`;
    }, { active: v.phase === "turn" ? v.turn : null });
  }

  function drawPanel() {
    const v = view, r = v.last;
    const show = !!r && (v.phase === "handOver" || v.phase === "over");
    panel.hidden = !show;
    if (!show) return void (panelKey = "");
    panel.style.transform = `translate(-50%, -50%) rotate(${info?.rotation ?? 0}deg)`;
    const key = JSON.stringify([r.hand, v.phase, info?.boardControl]);
    if (key === panelKey) return tickPanel();
    panelKey = key;
    let head, hand = "", items = "";
    if (r.winner === null) head = "A draw: the wall is empty";
    else {
      const who = esc(name(r.winner));
      head = r.selfDrawn ? `${who}: Mahjong, self-drawn` : `${who}: Mahjong on ${esc(name(r.from))}'s discard`;
      const h = r.hands[r.winner];
      hand = `<div class="mjb-hand">${h.hand.map((t) => tile(t, 40, 53, t === r.tile ? "win" : "")).join("")}<span class="mjb-gap"></span>${h.melds.map(meldMarkup).join("")}<span class="mjb-gap"></span>${h.bonus.map((t) => tile(t, 30, 40)).join("")}</div>`;
      items = `<ul class="mjb-items">${r.items.map((i) => `<li><span>${esc(i.name)}${i.bonus ? " (bonus)" : ""}</span><b>${i.faan}</b></li>`).join("")}<li class="sum"><span>${r.limit ? "Limit hand" : "Faan"}</span><b>${r.faan} → ${r.points} points</b></li></ul>`;
    }
    const order = [...v.order].sort((a, b) => v.players[b].score - v.players[a].score);
    const table = `<table class="mjb-scores">${order.map((s) => `<tr><td>${esc(name(s))}</td><td class="${r.changes[s] > 0 ? "up" : r.changes[s] < 0 ? "down" : ""}">${r.changes[s] > 0 ? "+" : ""}${r.changes[s] || "–"}</td><td>${v.players[s].score}</td></tr>`).join("")}</table>`;
    const next = v.phase === "handOver" ? `<div class="mjb-next"><span class="mjb-wait"></span>${info?.boardControl ? `<button type="button" class="mjb-go">Next hand</button>` : ""}</div>` : `<div class="mjb-final">Game over</div>`;
    panel.innerHTML = `<h2>${head}</h2>${hand}${items}${table}${next}`;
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

  return {
    update(v, events, i) {
      view = v;
      info = i;
      for (const e of events ?? []) {
        if (e.name === "discard") (sound("mj-discard"), (idleAt = performance.now() + 300));
        else if (e.name === "claim" || e.name === "kongMade" || (e.name === "kong" && e.data?.how === "concealed")) (sound("mj-claim"), (idleAt = performance.now() + 400));
        else if (e.name === "flower") sound("mj-flower");
        else if (e.name === "win") (sound("mj-win"), (idleAt = performance.now() + 800));
        else if (e.name === "washout") sound("mj-washout");
      }
      drawSeats();
      drawCompass();
      plates();
      drawPanel();
      drawRing();
    },
    whenIdle() {
      const wait = idleAt - performance.now();
      return wait > 0 ? new Promise((r) => setTimeout(r, wait)) : Promise.resolve();
    },
    settings() {
      return [];
    },
    destroy() {
      clearInterval(ticking);
      cancelAnimationFrame(ring);
    },
  };
}

