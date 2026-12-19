// Mahjong's phone (E-163, E-166). Solo: where the deal stands, and Hint, Undo, Reset, New deal and Give up, each asked
// first (the tiles are tapped on the board). Four players: your hidden tiles, your sets and flowers, and only the
// actions that are legal now: Draw, Mahjong! with its faan, Kong, Discard; in a claim window Mahjong, Kong, Pung, Chow
// or Pass with the time left. Tap a tile to pick it, tap it again (or Discard) to discard it; Sort puts the hand in
// order. Phase 2 adds dragging to rearrange and pushing a tile off the phone.
import { esc, useStyles } from "/shared/board-kit.js";
import { kindName, kindOf, tileSvg, WIND_CHARS, WIND_NAMES } from "/games/mahjong/assets/tiles.js";

const LAYOUTS = { turtle: "Turtle", pyramid: "Pyramid", fortress: "Fortress", pagoda: "Little pagoda" };
const TW = 46, TH = 61;

export function mount(root, ctx) {
  useStyles("/games/mahjong/deck.css");
  root.innerHTML = `<div class="mjd"><div class="mjd-body"></div>
    <div class="mjd-ask" hidden><div class="mjd-ask-box"><div class="eyebrow mjd-ask-title"></div><p class="mjd-ask-text"></p><div class="mjd-ask-extra"></div>
      <div class="mjd-ask-buttons"><button type="button" class="mjd-no">Cancel</button><button type="button" class="primary mjd-yes"></button></div></div></div></div>`;
  const body = root.querySelector(".mjd-body");
  const off = new AbortController();
  let view = null, info = null, mode = null, selected = null, asking = null, timer = 0, wasTurn = false;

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

  // ---------- solo ----------
  function solo() {
    const v = view;
    const s = v.firstAt === null ? 0 : Math.floor((v.lastAt - v.firstAt) / 1000);
    const state = v.over === "won" ? "Cleared!" : v.over === "gaveUp" ? "Given up" : v.stuck ? "No free pair left" : v.noWay !== null ? `Undo ${v.noWay} to get back on a way` : `${v.pairs} ${v.pairs === 1 ? "pair" : "pairs"} free`;
    body.innerHTML = `<div class="card mjd-solo"><div class="eyebrow">Mahjong solitaire · ${esc(v.layoutName)}</div>
        <div class="display mjd-big">Deal #${v.deal}</div>
        <p class="mjd-line">${v.left} of ${v.total} tiles left · ${state}</p>
        <p class="muted">Tap two free tiles that match on the board. A tile is free when nothing lies on it and its left or right side is open.</p></div>
      <div class="mjd-solo-buttons">
        <button type="button" data-do="hint" ${v.over ? "disabled" : ""}>Hint</button>
        <button type="button" data-do="undo" ${v.canUndo ? "" : "disabled"}>Undo</button>
        <button type="button" data-do="reset" ${v.canUndo ? "" : "disabled"}>Reset</button>
        <button type="button" data-do="deal" ${v.over === "won" ? "disabled" : ""}>New deal…</button>
        <button type="button" data-do="giveUp" class="mjd-quiet" ${v.over ? "disabled" : ""}>Give up</button></div>
      <p class="muted mjd-counts">${v.moves} pairs taken · ${v.hints} hints · ${v.undos} undos · ${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}</p>`;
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
  function status(v) {
    const me = v.me;
    const turnName = esc(v.players[v.turn]?.name ?? "");
    if (v.phase === "over") return "The game is over";
    if (v.phase === "handOver") return v.last?.winner === null ? "A draw: the wall is empty" : v.last?.winner === v.seat ? "Mahjong! You won the hand" : `${esc(v.players[v.last.winner]?.name)} won the hand`;
    if (me.claim && !me.claim.answer) return `Claim ${esc(kindName(kindOf(me.claim.tile)))}?`;
    if (me.claim) return "Waiting for the others…";
    if (v.phase === "claim" || v.phase === "rob") return "The others may claim the tile…";
    if (isMine(v)) return me.canDraw ? "Your turn: draw a tile" : "Your turn: discard a tile";
    return `${turnName} is playing`;
  }

  function actions(v) {
    const me = v.me;
    const b = [];
    if (me.claim && v.phase !== "handOver") {
      const a = me.claim.answer;
      const on = (t, run) => (a && a.type === t && (run === undefined || a.run === run) ? "on" : "");
      for (const o of me.claim.options) {
        if (o.type === "win") b.push(`<button type="button" class="primary mjd-win ${on("win")}" data-claim="win">Mahjong! <small>${o.faan} faan</small></button>`);
        if (o.type === "kong") b.push(`<button type="button" class="${on("kong")}" data-claim="kong">Kong</button>`);
        if (o.type === "pung") b.push(`<button type="button" class="${on("pung")}" data-claim="pung">Pung</button>`);
        if (o.type === "chow")
          for (const run of o.runs) b.push(`<button type="button" class="${on("chow", run)}" data-claim="chow" data-run="${run}">Chow ${[run, run + 1, run + 2].map((k) => (k % 9) + 1).join("")}</button>`);
      }
      b.push(`<button type="button" class="${on("pass")}" data-pass="1">Pass</button>`);
      return `<div class="mjd-claim"><div class="mjd-claim-tile">${tileSvg(me.claim.tile, 40, 53)}<span class="mjd-count"></span></div><div class="mjd-claim-buttons">${b.join("")}</div></div>`;
    }
    if (!isMine(v)) return "";
    if (me.canDraw) b.push(`<button type="button" class="primary" data-do="draw">Draw</button>`);
    if (me.win) b.push(`<button type="button" class="primary mjd-win" data-do="win">Mahjong! <small>${me.win.faan} faan</small></button>`);
    for (const k of me.kongs) b.push(`<button type="button" data-kong="${k.kind}">Kong ${esc(kindName(k.kind))}</button>`);
    if (me.canDiscard) b.push(`<button type="button" class="${me.win ? "" : "primary"}" data-do="discard" ${selected === null ? "disabled" : ""}>Discard${selected !== null ? ` ${esc(kindName(kindOf(selected)))}` : ""}</button>`);
    return `<div class="mjd-actions">${b.join("")}</div>`;
  }

  function hand(v) {
    const me = v.me;
    const tiles = me.hand.filter((t) => t !== me.drawn);
    const cell = (t) => `<button type="button" class="mjd-tile ${t === selected ? "sel" : ""} ${t === me.drawn ? "drawn" : ""}" data-tile="${t}" aria-label="${esc(kindName(kindOf(t)))}">${tileSvg(t, TW, TH)}</button>`;
    return `<div class="mjd-hand">${tiles.map(cell).join("")}${me.drawn !== null && me.hand.includes(me.drawn) ? `<span class="mjd-sep"></span>${cell(me.drawn)}` : ""}</div>`;
  }

  function hk() {
    const v = view, me = v.me;
    if (!me) return void (body.innerHTML = `<div class="card">You are watching this game.</div>`);
    if (selected !== null && !me.hand.includes(selected)) selected = null;
    const mine = v.players[v.seat];
    const melds = mine.melds.map((m) => `<span class="mjd-meld">${m.tiles.map((t, i) => (m.concealed && (i === 0 || i === 3) ? tileSvg(0, 26, 35, { back: true }) : tileSvg(t, 26, 35))).join("")}</span>`).join("");
    const bonus = mine.bonus.map((t) => tileSvg(t, 22, 29)).join("");
    const waits = me.waits.length ? `<div class="mjd-waits"><span>Waiting for</span>${me.waits.map((w) => `<span class="mjd-wait">${tileSvg(w.kind * 4, 22, 29)}<small>${w.faan === null ? "–" : `${w.faan}`}</small></span>`).join("")}</div>` : "";
    const result = v.last && (v.phase === "handOver" || v.phase === "over") ? resultCard(v) : "";
    body.innerHTML = `<div class="card mjd-status ${v.myTurn ? "go" : ""}"><div class="eyebrow">${WIND_CHARS[me.wind]} ${WIND_NAMES[me.wind]} wind · ${WIND_NAMES[v.prevailing % 4]} round · ${v.wall} in the wall</div>
        <div class="display mjd-big">${status(v)}</div></div>
      ${actions(v)}
      ${melds || bonus ? `<div class="mjd-open">${melds}<span class="mjd-bonus">${bonus}</span></div>` : ""}
      ${hand(v)}
      <div class="mjd-tools"><button type="button" data-do="sort">Sort</button><span class="muted">${mine.score.toLocaleString("en-US")} points</span></div>
      ${waits}${result}`;
    tick();
  }

  function resultCard(v) {
    const r = v.last;
    const order = [...v.order].sort((a, b) => v.players[b].score - v.players[a].score);
    const items = r.winner === null ? "" : `<ul class="mjd-items">${r.items.map((i) => `<li><span>${esc(i.name)}</span><b>${i.faan}</b></li>`).join("")}</ul><p><b>${r.faan} faan · ${r.points} points</b></p>`;
    return `<div class="card mjd-result"><div class="eyebrow">Hand ${r.hand}</div>${items}<table>${order.map((s) => `<tr class="${s === v.seat ? "me" : ""}"><td>${esc(v.players[s].name)}</td><td>${r.changes[s] > 0 ? "+" : ""}${r.changes[s] || "–"}</td><td>${v.players[s].score}</td></tr>`).join("")}</table></div>`;
  }

  /** The claim window's time left on its button row. */
  function tick() {
    clearTimeout(timer);
    const el = body.querySelector(".mjd-count");
    if (!el || !info?.timers?.claim) return;
    const ms = Math.max(0, info.timers.claim - (info.now ?? 0) - (Date.now() - (info.receivedAt ?? Date.now())));
    el.textContent = `${Math.ceil(ms / 1000)}`;
    if (ms > 0) timer = setTimeout(tick, 250);
  }

  function render() {
    if (!view) return;
    if (view.mode === "solo") solo();
    else hk();
  }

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
      const canDiscard = isMine(v) && v.me.canDiscard;
      if (canDiscard && (selected === t || info?.settings?.tapToDiscard)) {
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

  return {
    update(v, events, i) {
      view = v;
      info = i;
      if (v.mode !== mode) (mode = v.mode), (selected = null);
      if (v.myTurn && !wasTurn) ctx.vibrate?.(60);
      wasTurn = !!v.myTurn;
      render();
    },
    destroy() {
      off.abort();
      clearTimeout(timer);
      asking?.(null);
    },
  };
}
