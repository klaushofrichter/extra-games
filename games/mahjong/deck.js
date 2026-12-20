// Mahjong's phone (E-163, E-166, E-170). Solo: where the deal stands, and Hint, Undo, Reset, New deal and Give up, each
// asked first (the tiles are tapped on the board). Four players: your hidden tiles, your sets and flowers, and only the
// actions that are legal now: Draw, Mahjong! with its faan, Kong; in a claim window Mahjong, Kong, Pung, Chow or Pass
// with the time left. Drag a tile along the hand to put it elsewhere (the order is kept by the table); push it up past
// the line, or off the top of the phone, to discard it: it comes onto the board at your seat (the platform's sling, as
// Nebula Express's cards). A tap picks a tile, a second tap or Discard discards it (one tap with the setting). The
// tiles show in the table's design.
import { esc, noTapAfterDrag, useStyles } from "/shared/board-kit.js";
import { kindName, kindOf, setTileDesign, tileSvg, WIND_CHARS, WIND_NAMES } from "/games/mahjong/assets/tiles.js";
import { DESIGNS, sideOf, watchLooks } from "/games/mahjong/assets/looks.js";

const LAYOUTS = { turtle: "Turtle", pyramid: "Pyramid", fortress: "Fortress", dragon: "Dragon", bridges: "Bridges", pagoda: "Little pagoda" };
const TW = 46, TH = 61;
const DRAG_START = 8, FLICK = 0.8;

export function mount(root, ctx) {
  useStyles("/games/mahjong/deck.css");
  root.innerHTML = `<div class="mjd"><div class="mjd-body"></div>
    <div class="mjd-ask" hidden><div class="mjd-ask-box"><div class="eyebrow mjd-ask-title"></div><p class="mjd-ask-text"></p><div class="mjd-ask-extra"></div>
      <div class="mjd-ask-buttons"><button type="button" class="mjd-no">Cancel</button><button type="button" class="primary mjd-yes"></button></div></div></div></div>`;
  const area = root.querySelector(".mjd");
  const body = root.querySelector(".mjd-body");
  const off = new AbortController();
  let view = null, info = null, mode = null, selected = null, asking = null, timer = 0, wasTurn = false, gone = false;
  let drag = null, pending = false, entering = null, wasDrag = false, leaving = null;

  const looks = watchLooks(ctx, ({ design }) => {
    setTileDesign(design);
    area.style.setProperty("--mj-side", sideOf(design));
    if (view && !drag) render();
  });

  // ---------- asking first (solo's Hint, Undo, Reset, New deal, Give up) ----------
  function ask(title, text, ok, extra = "") {
    root.querySelector(".mjd-ask-title").textContent = title;
    root.querySelector(".mjd-ask-text").textContent = text;
    root.querySelector(".mjd-ask-extra").innerHTML = extra;
    root.querySelector(".mjd-yes").textContent = ok;
    root.querySelector(".mjd-ask").hidden = false;
    return new Promise((resolve) => (asking = resolve));
  }
  function answer(yes) {
    const r = asking;
    asking = null;
    const extra = root.querySelector(".mjd-ask-extra");
    const n = Number(extra.querySelector("input")?.value);
    const layout = extra.querySelector("select")?.value;
    root.querySelector(".mjd-ask").hidden = true;
    r?.(yes ? { n, layout } : null);
  }

  /** The tile design, when the table has more than one: chosen here, kept on the table. */
  function designRow() {
    if (DESIGNS.length < 2) return "";
    const now = looks.current().design;
    return `<label class="mjd-design">Tiles <select class="mjd-design-pick">${DESIGNS.map((d) => `<option value="${d.id}" ${d.id === now ? "selected" : ""}>${esc(d.name)}</option>`).join("")}</select></label>`;
  }

  // ---------- solo ----------
  function solo() {
    const v = view;
    const s = v.firstAt === null ? 0 : Math.floor((v.lastAt - v.firstAt) / 1000);
    const state = v.over === "won" ? "Cleared!" : v.over === "gaveUp" ? "Given up" : v.stuck ? "No free pair left" : v.noWay !== null ? `Undo ${v.noWay} to get back on a way` : `${v.pairs} ${v.pairs === 1 ? "pair" : "pairs"} free`;
    const share = Math.round((100 * (v.total - v.left)) / Math.max(1, v.total));
    body.innerHTML = `<div class="card mjd-solo"><div class="eyebrow">Mahjong solitaire · ${esc(v.layoutName)}</div>
        <div class="display mjd-big">Deal #${v.deal}</div>
        <div class="mjd-progress" aria-label="${share}% cleared"><i style="width:${share}%"></i></div>
        <p class="mjd-line-text">${v.left} of ${v.total} tiles left · ${state}</p>
        <p class="muted">Tap two free tiles that match on the board. A tile is free when nothing lies on it and its left or right side is open.</p></div>
      <div class="mjd-solo-buttons">
        <button type="button" data-do="hint" ${v.over ? "disabled" : ""}>Hint</button>
        <button type="button" data-do="undo" ${v.canUndo ? "" : "disabled"}>Undo</button>
        <button type="button" data-do="reset" ${v.canUndo ? "" : "disabled"}>Reset</button>
        <button type="button" data-do="deal" ${v.over === "won" ? "disabled" : ""}>New deal…</button>
        <button type="button" data-do="giveUp" class="mjd-quiet" ${v.over ? "disabled" : ""}>Give up</button></div>
      <p class="muted mjd-counts">${v.moves} pairs taken · ${v.hints} hints · ${v.undos} undos · ${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}</p>
      ${designRow()}`;
  }

  async function soloAction(what) {
    const v = view;
    let r;
    if (what === "hint") r = await ask("Show a hint?", "Two tiles that can go together light up on the board.", "Show a hint");
    if (what === "undo") r = await ask("Take the last pair back?", "The last pair you took goes back on the board.", "Undo");
    if (what === "reset") r = await ask("Start this deal again?", "Every tile goes back where it was. The deal stays the same.", "Reset");
    if (what === "giveUp") r = await ask("Give up this deal?", "The game ends with the tiles cleared so far.", "Give up");
    if (what === "deal") {
      const options = Object.entries(LAYOUTS).map(([id, n]) => `<option value="${id}" ${id === v.layout ? "selected" : ""}>${n}</option>`).join("");
      r = await ask("Play another deal?", `The deal that is on (#${v.deal}) ends without a result.`, "Deal", `<label class="mjd-field">Deal number <input type="number" inputmode="numeric" min="1" max="999999" value="${Math.floor(Math.random() * 999999) + 1}"></label><label class="mjd-field">Layout <select>${options}</select></label>`);
      if (r && !(r.n >= 1 && r.n <= 999999)) return ctx.toast?.("A deal number is 1 to 999,999");
      if (r) return void ctx.send("deal", { n: Math.floor(r.n), layout: r.layout, v: view.v });
      return;
    }
    if (r) ctx.send(what, { v: view.v });
  }

  // ---------- four players ----------
  const isMine = (v) => v.me && v.phase === "turn" && v.turn === v.seat;
  const canDiscard = () => !!view?.me && isMine(view) && view.me.canDiscard;
  /** Why a tile can't be discarded now (shown when one is pushed up anyway). */
  function whyNot() {
    const v = view;
    if (!v?.me || v.phase === "handOver" || v.phase === "over") return "The hand is over";
    if (v.me.claim) return "Claim or pass first";
    if (!isMine(v)) return "Wait for your turn";
    if (v.me.canDraw) return "Draw a tile first";
    return "";
  }

  function status(v) {
    const me = v.me;
    const turnName = esc(v.players[v.turn]?.name ?? "");
    if (v.phase === "over") return "The game is over";
    if (v.phase === "handOver") return v.last?.winner === null ? "A draw: the wall is empty" : v.last?.winner === v.seat ? "Mahjong! You won the hand" : `${esc(v.players[v.last.winner]?.name)} won the hand`;
    if (me.claim && me.claim.pulled && !me.claim.answer) return "Which claim?";
    if (me.claim && !me.claim.answer) return `Claim ${esc(kindName(kindOf(me.claim.tile)))}?`;
    if (me.claim) return "Waiting for the others…";
    if (v.phase === "claim" || v.phase === "rob") return "The others may claim the tile…";
    if (isMine(v)) return me.canDraw ? "Your turn: draw a tile" : "Your turn: discard a tile";
    return `${turnName} is playing`;
  }

  const mini = (kind, hot = false) => `<span class="mjd-mini ${hot ? "hot" : ""}">${tileSvg(kind * 4, 24, 32)}</span>`;
  function claimPanel(v) {
    const me = v.me, c = me.claim;
    const a = c.answer;
    const on = (t, run) => (a && a.type === t && (run === undefined || a.run === run) ? "on" : "");
    const b = [];
    const k = kindOf(c.tile);
    for (const o of c.options) {
      if (o.type === "win") b.push(`<button type="button" class="primary mjd-win wide ${on("win")}" data-claim="win">Mahjong! <small>${o.faan} faan</small></button>`);
      if (o.type === "kong") b.push(`<button type="button" class="${on("kong")}" data-claim="kong">Kong <span class="mjd-minis">${[k, k, k, k].map((x, i) => mini(x, i === 3)).join("")}</span></button>`);
      if (o.type === "pung") b.push(`<button type="button" class="${on("pung")}" data-claim="pung">Pung <span class="mjd-minis">${[k, k, k].map((x, i) => mini(x, i === 2)).join("")}</span></button>`);
      if (o.type === "chow")
        for (const run of o.runs) b.push(`<button type="button" class="${on("chow", run)}" data-claim="chow" data-run="${run}">Chow <span class="mjd-minis">${[run, run + 1, run + 2].map((x) => mini(x, x === k)).join("")}</span></button>`);
    }
    b.push(`<button type="button" class="mjd-pass ${on("pass")}" data-pass="1">Pass</button>`);
    const what = c.kind === "rob" ? `Rob ${esc(v.players[c.from]?.name ?? "")}'s kong?` : `${esc(v.players[c.from]?.name ?? "")} discarded`;
    const note = a
      ? `You chose <b>${a.type === "win" ? "Mahjong" : a.type === "pass" ? "to pass" : a.type[0].toUpperCase() + a.type.slice(1)}</b>. You may change it until the time is up.`
      : c.pulled
        ? "You pulled the tile to your seat: which claim?"
        : "Answer before the time is up. Nobody sees whether you could claim.";
    return `<div class="card mjd-claim ${c.pulled && !a ? "pulled" : ""}"><div class="mjd-claim-head"><div class="mjd-claim-tile">${tileSvg(c.tile, 52, 69)}</div>
        <div class="mjd-claim-what"><div class="eyebrow">${what}</div><div class="mjd-claim-name">${esc(kindName(k))}</div>
        <div class="mjd-bar"><i></i><span class="mjd-count"></span></div></div></div>
      <div class="mjd-claim-buttons">${b.join("")}</div><p class="mjd-claim-note muted">${note}</p></div>`;
  }

  function actions(v) {
    const me = v.me;
    if (me.claim && v.phase !== "handOver") return claimPanel(v);
    if (!isMine(v)) return "";
    const b = [];
    if (me.canDraw) b.push(`<button type="button" class="primary mjd-draw" data-do="draw">Draw a tile</button>`);
    if (me.win) b.push(`<button type="button" class="primary mjd-win" data-do="win">Mahjong! <small>${me.win.faan} faan</small></button>`);
    for (const k of me.kongs) b.push(`<button type="button" data-kong="${k.kind}">Kong ${esc(kindName(k.kind))}</button>`);
    if (me.canDiscard && selected !== null) b.push(`<button type="button" class="${me.win ? "" : "primary"}" data-do="discard">Discard ${esc(kindName(kindOf(selected)))}</button>`);
    return b.length ? `<div class="mjd-actions">${b.join("")}</div>` : "";
  }

  /** The hand in its order; the tile just drawn set a little apart while it is last. */
  function hand(v) {
    const me = v.me;
    const apart = me.drawn !== null && me.hand.at(-1) === me.drawn;
    const cell = (t) => `<button type="button" class="mjd-tile ${t === selected ? "sel" : ""} ${apart && t === me.drawn ? "drawn" : ""}" data-tile="${t}" aria-label="${esc(kindName(kindOf(t)))}">${tileSvg(t, TW, TH)}</button>`;
    return `<div class="mjd-hand ${canDiscard() ? "can" : ""}">${me.hand.filter((t) => t !== leaving).map(cell).join("")}</div>`;
  }

  function hk() {
    const v = view, me = v.me;
    if (!me) return void (body.innerHTML = `<div class="card">You are watching this game.</div>`);
    if (selected !== null && !me.hand.includes(selected)) selected = null;
    const mine = v.players[v.seat];
    const melds = mine.melds.map((m) => `<span class="mjd-meld">${m.tiles.map((t, i) => (m.concealed && (i === 0 || i === 3) ? tileSvg(0, 26, 35, { back: true }) : tileSvg(t, 26, 35))).join("")}</span>`).join("");
    const bonus = mine.bonus.map((t) => tileSvg(t, 22, 29)).join("");
    const waits = me.waits.length ? `<div class="mjd-waits"><span>Waiting for</span>${me.waits.map((w) => `<span class="mjd-wait">${tileSvg(w.kind * 4, 22, 29)}<small>${w.faan === null ? "–" : `${w.faan} faan`}</small></span>`).join("")}</div>` : "";
    const result = v.last && (v.phase === "handOver" || v.phase === "over") ? resultCard(v) : "";
    body.innerHTML = `<div class="card mjd-status ${v.myTurn ? "go" : ""}"><div class="eyebrow">${WIND_CHARS[me.wind]} ${WIND_NAMES[me.wind]} wind · ${WIND_NAMES[v.prevailing % 4]} round · ${v.wall} in the wall</div>
        <div class="display mjd-big">${status(v)}</div></div>
      ${actions(v)}
      ${result}
      ${melds || bonus ? `<div class="mjd-open">${melds}<span class="mjd-bonus">${bonus}</span></div>` : ""}
      ${waits}
      <div class="mjd-line ${canDiscard() ? "on" : ""}"><span>↑ Push a tile up past this line to discard it</span></div>
      ${hand(v)}
      <div class="mjd-tools"><button type="button" data-do="sort">Sort</button>${designRow()}<span class="muted">${mine.score.toLocaleString("en-US")} points</span></div>`;
    tick();
    if (entering !== null) {
      const el = body.querySelector(`.mjd-tile[data-tile="${entering}"]`);
      entering = null;
      if (el) {
        const top = area.getBoundingClientRect().top, r = el.getBoundingClientRect();
        el.animate([{ transform: `translateY(${top - r.bottom - 10}px) rotate(-8deg)` }, { transform: "none" }], { duration: 500, delay: 450, easing: "cubic-bezier(.2,.8,.3,1)", fill: "backwards" });
      }
    }
  }

  function resultCard(v) {
    const r = v.last;
    const order = [...v.order].sort((a, b) => v.players[b].score - v.players[a].score);
    const head = r.winner === null ? "A draw: nobody won" : r.winner === v.seat ? "You won the hand!" : `${esc(v.players[r.winner]?.name)} won${r.selfDrawn ? ", self-drawn" : ""}`;
    const items = r.winner === null ? "" : `<ul class="mjd-items">${r.items.map((i) => `<li><span>${esc(i.name)}</span><b>${i.faan}</b></li>`).join("")}</ul><p class="mjd-sum"><b>${r.faan} faan · ${r.points} points</b></p>`;
    const ch = (s) => (r.changes[s] > 0 ? `+${r.changes[s]}` : r.changes[s] || "–");
    return `<div class="card mjd-result"><div class="eyebrow">${v.phase === "over" ? "Final standings" : `Hand ${r.hand}`}</div><div class="mjd-result-head">${head}</div>${items}<table>${order.map((s) => `<tr class="${s === v.seat ? "me" : ""}"><td>${esc(v.players[s].name)}</td><td class="${r.changes[s] > 0 ? "up" : r.changes[s] < 0 ? "down" : ""}">${ch(s)}</td><td>${v.players[s].score}</td></tr>`).join("")}</table></div>`;
  }

  /** The claim window's time left: a bar running down and the seconds. */
  function tick() {
    clearTimeout(timer);
    const el = body.querySelector(".mjd-count");
    if (!el || !info?.timers?.claim) return;
    const ms = Math.max(0, info.timers.claim - (info.now ?? 0) - (Date.now() - (info.receivedAt ?? Date.now())));
    const full = Math.max(1000, (Number(info?.settings?.claimSeconds) || 5) * 1000);
    el.textContent = `${Math.ceil(ms / 1000)} s`;
    const bar = body.querySelector(".mjd-bar i");
    if (bar) bar.style.width = `${Math.min(100, (100 * ms) / full)}%`;
    if (ms > 0) timer = setTimeout(tick, 100);
  }

  function render() {
    if (!view) return;
    if (view.mode === "solo") solo();
    else hk();
  }

  // ---------- dragging tiles: along the hand to rearrange, up and away to discard ----------
  let raf = 0, latest = null;
  function gesture(data, now = false) {
    latest = data;
    if (now) {
      cancelAnimationFrame(raf);
      raf = 0;
      ctx.gesture?.(data);
      // (the platform drops a gesture that follows another within 8 ms: the end goes again a moment later)
      if (data.end) setTimeout(() => ctx.gesture?.(data), 60);
      return;
    }
    raf ||= requestAnimationFrame(() => ((raf = 0), ctx.gesture?.(latest)));
  }
  const lineY = () => (body.querySelector(".mjd-line")?.getBoundingClientRect().bottom ?? 0) - 4;

  function startDrag(d) {
    d.on = true;
    wasDrag = true;
    const tiles = [...body.querySelectorAll(".mjd-hand .mjd-tile")];
    d.tiles = tiles;
    d.slots = tiles.map((el) => el.getBoundingClientRect());
    d.from = tiles.indexOf(d.el);
    d.to = d.from;
    d.can = canDiscard();
    d.el.classList.add("lift");
    try {
      d.el.setPointerCapture(d.pid);
    } catch {}
    ctx.vibrate?.(8);
  }
  function moveDrag(d, e) {
    const dx = e.clientX - d.sx, dy = e.clientY - d.sy;
    d.dx = dx;
    d.dy = dy;
    d.a = Math.max(-10, Math.min(10, dx / 25));
    const r0 = d.slots[d.from];
    const cx = r0.left + r0.width / 2 + dx, cy = r0.top + r0.height / 2 + dy;
    const line = lineY();
    const above = cy < line;
    d.el.style.transform = `translate(${dx}px, ${dy}px) rotate(${above ? d.a : 0}deg) scale(1.12)`;
    d.armed = above && d.can;
    d.el.classList.toggle("armed", d.armed);
    d.el.classList.toggle("blocked", above && !d.can);
    area.classList.toggle("sling-armed", d.armed);
    // Along the hand: the nearest place, the tiles between moving aside.
    let to = d.from;
    if (!above) {
      let best = Infinity;
      d.slots.forEach((r, i) => {
        const dist = Math.hypot(r.left + r.width / 2 - cx, (r.top + r.height / 2 - cy) * 1.4);
        if (dist < best) (best = dist), (to = i);
      });
    }
    if (to !== d.to) {
      d.to = to;
      d.tiles.forEach((el, i) => {
        if (el === d.el) return;
        let j = i;
        if (d.from < to && i > d.from && i <= to) j = i - 1;
        if (d.from > to && i >= to && i < d.from) j = i + 1;
        const a = d.slots[i], b = d.slots[j];
        el.style.transform = j === i ? "" : `translate(${b.left - a.left}px, ${b.top - a.top}px)`;
      });
    }
    // The board sees the tile rising at this seat's edge once it is above the line (its back: not yet played).
    const top = area.getBoundingClientRect().top;
    const f = d.armed ? Math.max(0, Math.min(1, (line - cy) / Math.max(60, line - top))) : 0;
    const x = Math.max(-1, Math.min(1, (cx - innerWidth / 2) / (innerWidth / 2)));
    if (f > 0 || d.sent) ((d.sent = true), gesture({ id: String(d.id), f, x, a: d.a }));
    d.f = f;
    d.x = x;
  }
  function endDrag(d, e) {
    const s = d.samples, a = s[0], b = s.at(-1), dt = Math.max(1, b.t - a.t);
    const vy = (b.y - a.y) / dt;
    const flick = vy < -FLICK && d.dy < -30 && d.can;
    area.classList.remove("sling-armed");
    if (e.type === "pointerup" && (d.armed || flick)) return discardOut(d);
    if (e.type === "pointerup" && d.el.classList.contains("blocked")) ctx.toast?.(whyNot() || "You can't discard now");
    if (d.sent) gesture({ id: String(d.id), end: true }, true);
    const order = d.tiles.map((el) => Number(el.dataset.tile));
    let moved = false;
    if (e.type === "pointerup" && d.to !== d.from) {
      const [t] = order.splice(d.from, 1);
      order.splice(d.to, 0, t);
      moved = true;
    }
    const settle = () => {
      drag = null;
      if (moved && view?.me) {
        view.me.hand = order;
        ctx.send("arrange", { order });
      }
      render();
    };
    if (moved) return settle();
    d.el.animate([{ transform: d.el.style.transform }, { transform: "none" }], { duration: 180, easing: "ease-out" }).finished.then(settle, settle);
    d.el.style.transform = "";
    for (const el of d.tiles) el.style.transform = "";
  }
  /** Up and off the top while its last poses reach the board; then the discard. */
  function discardOut(d) {
    const top = area.getBoundingClientRect().top, r = d.el.getBoundingClientRect();
    const dy = d.dy - (r.bottom - top) - 10;
    const t0 = performance.now(), y0 = d.dy, ms = 160;
    const step = (t) => {
      const k = Math.min(1, (t - t0) / ms), ease = 1 - (1 - k) ** 3;
      const y = y0 + (dy - y0) * ease;
      d.el.style.transform = `translate(${d.dx}px, ${y}px) rotate(${d.a}deg) scale(1.12)`;
      gesture({ id: String(d.id), f: Math.max(d.f, ease), x: d.x, a: d.a });
      if (k < 1 && !gone) return void requestAnimationFrame(step);
      gesture({ id: String(d.id), f: 1, x: d.x, a: d.a }, true);
      d.el.style.visibility = "hidden";
      ctx.vibrate?.(20);
      const v = view;
      selected = null;
      leaving = d.id;
      ctx.send("discard", { tile: d.id, v: v.v }).then((res) => {
        if (res?.ok === false) {
          gesture({ id: String(d.id), end: true }, true);
          d.el.style.visibility = "";
          leaving = null;
        }
        drag = null;
        render();
      });
    };
    requestAnimationFrame(step);
  }

  area.addEventListener("pointerdown", (e) => {
    wasDrag = false;
    const el = e.target.closest(".mjd-hand .mjd-tile");
    if (!el || drag || view?.mode !== "hk" || (e.pointerType === "mouse" && e.button !== 0)) return;
    drag = { el, id: Number(el.dataset.tile), pid: e.pointerId, sx: e.clientX, sy: e.clientY, on: false, dx: 0, dy: 0, a: 0, f: 0, x: 0, sent: false, samples: [{ t: e.timeStamp, x: e.clientX, y: e.clientY }] };
  }, { signal: off.signal });
  area.addEventListener("pointermove", (e) => {
    const d = drag;
    if (!d || d.pid !== e.pointerId) return;
    d.samples.push({ t: e.timeStamp, x: e.clientX, y: e.clientY });
    while (d.samples.length > 2 && e.timeStamp - d.samples[0].t > 100) d.samples.shift();
    if (!d.on) {
      if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < DRAG_START) return;
      startDrag(d);
    }
    e.preventDefault();
    moveDrag(d, e);
  }, { signal: off.signal, passive: false });
  const letGo = (e) => {
    const d = drag;
    if (!d || d.pid !== e.pointerId) return;
    if (!d.on) return void (drag = null);
    d.el.classList.remove("lift", "armed", "blocked");
    endDrag(d, e);
  };
  area.addEventListener("pointerup", letGo, { signal: off.signal });
  area.addEventListener("pointercancel", letGo, { signal: off.signal });
  noTapAfterDrag(area, () => wasDrag && !(wasDrag = false));

  area.addEventListener("change", (e) => {
    const pick = e.target.closest(".mjd-design-pick");
    if (pick) looks.choose("design", pick.value);
  }, { signal: off.signal });

  root.addEventListener("click", async (e) => {
    if (e.target.closest(".mjd-yes")) return answer(true);
    if (e.target.closest(".mjd-no")) return answer(false);
    if (!view) return;
    const b = e.target.closest("button");
    if (!b || b.disabled) return;
    if (view.mode === "solo") return b.dataset.do && soloAction(b.dataset.do);
    const v = view;
    if (b.dataset.tile) {
      const t = Number(b.dataset.tile);
      if (canDiscard() && (selected === t || info?.settings?.tapToDiscard)) {
        selected = null;
        render();
        return void ctx.send("discard", { tile: t, v: v.v });
      }
      selected = selected === t ? null : t;
      ctx.send("select", { tile: selected });
      return render();
    }
    if (b.dataset.claim) return void ctx.send("claim", { type: b.dataset.claim, ...(b.dataset.run ? { run: Number(b.dataset.run) } : {}), v: v.v });
    if (b.dataset.pass) return void ctx.send("pass", { v: v.v });
    if (b.dataset.kong) return void ctx.send("kong", { kind: Number(b.dataset.kong), v: v.v });
    const what = b.dataset.do;
    if (what === "draw") return void ctx.send("draw", { v: v.v });
    if (what === "win") return void ctx.send("win", { v: v.v });
    if (what === "discard" && selected !== null) {
      const t = selected;
      selected = null;
      render();
      return void ctx.send("discard", { tile: t, v: v.v });
    }
    if (what === "sort") {
      const order = [...v.me.hand].sort((a, c) => kindOf(a) - kindOf(c) || a - c);
      v.me.hand = order;
      render();
      return void ctx.send("arrange", { order });
    }
  }, { signal: off.signal });

  function flush() {
    if (gone || !pending) return;
    if (drag?.on) return void setTimeout(flush, 80);
    pending = false;
    render();
  }

  return {
    update(v, events, i) {
      const had = new Set(view?.me?.hand ?? []);
      view = v;
      info = i;
      looks.info(i);
      if (leaving !== null && !v.me?.hand?.includes(leaving)) leaving = null;
      if (v.mode !== mode) (mode = v.mode), (selected = null);
      if (v.mode === "hk" && v.me && (events ?? []).some((e) => e.name === "draw" && e.data?.seat === v.seat)) {
        const fresh = v.me.hand.filter((t) => !had.has(t));
        if (had.size && fresh.length === 1) entering = fresh[0];
      }
      if (v.myTurn && !wasTurn) ctx.vibrate?.(60);
      wasTurn = !!v.myTurn;
      if (drag && !drag.on) drag = null;
      pending = true;
      flush();
    },
    destroy() {
      gone = true;
      off.abort();
      clearTimeout(timer);
      cancelAnimationFrame(raf);
      looks.destroy();
      asking?.(null);
    },
  };
}
