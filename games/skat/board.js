// Skat's board (E-056). The players' seat plates with their Seeger-Fabian totals and roles; during the bidding a
// bubble at each player with what they said; the skat face down in the middle; once the game is announced, the trick
// in the middle with each card lying toward the player who played it (E-053's way), the tricks won as stacks beside
// the plates, an Ouvert declarer's cards open by their plate. A square panel in the board's top-left corner says the
// hand, the bidding and the game, and at the end who won the whole game (E-083). After each game a result with the
// skat, the points and the list's entries, Pause or Resume and Next hand (games-service D-136, E-054's way, E-063); at
// the end the whole list.
//
// Facing (E-063): the game is played from all four edges (manifest `facing: "any"`, the platform's corner arrows,
// games-service D-227). Cards keep facing their players; every text turns to the board's facing (info.frontEdge): the
// corner panel turns in its place about its own centre, the result in the middle, the bidding bubbles, the labels and
// the counts on the stacks each about their own point.
import { ROT, esc, playSound, remainingMs, seatPlates, touchScroll, useStyles } from "/shared/board-kit.js";
import { slingBoard } from "/shared/sling.js";
import { SOUNDS } from "/games/skat/assets/sounds.js";
import { BACKS, COLOURS, DESIGNS, cardBack, look, cardFace, finalInfo, gameLabel, matadorText } from "/games/skat/assets/cards.js";

// The cards as large as fit (E-063): a trick from the north and one from the south lie between their plates, the
// stacks beside the plates and the skat by the declarer clear of the trick, the plates, the corner panel and the
// platform's corner arrows and buttons (2:3, the cards' own shape).
const CW = 232, CH = 348;
const C = { x: 960, y: 540 };
const TRICK = 165; // a trick's card lies about this far from the middle toward its player (and up to 15 more or less)
const SW = CW, SH = CH; // a stack of tricks: the same cards as in the trick (E-061)
const STACK = { along: 315, into: 100 }; // a stack beside its plate: along the edge (to the player's right) and into the board
const SKAT_BY = { along: 330, into: 100 }; // the skat by a north or south declarer: the other side of the plate
const SKAT_SIDE = 276; // the skat by an east or west declarer: between the plate and the trick (E-063)
const OW = 60, OH = 90; // an Ouvert hand's cards

/** A point `lx` along and `ly` into the board (negative: toward the middle) from a seat's plate, on the board. */
function fromSeat(at, lx, ly) {
  const r = (at.rot * Math.PI) / 180;
  return { x: at.x + lx * Math.cos(r) - ly * Math.sin(r), y: at.y + lx * Math.sin(r) + ly * Math.cos(r) };
}
/**
 * Where the i-th trick lies on a player's pile (E-063): a few pixels off and a few degrees askew, fixed by the seat and
 * the trick's number, so the pile shows how many tricks it holds and looks the same every time it is drawn.
 */
function askew(seat, i) {
  if (i === 0) return { x: 0, y: 0, angle: 0 };
  const k = (a, b, m) => ((i * a + seat * b) % m) - (m - 1) / 2;
  return { x: k(37, 11, 9) * 3, y: k(23, 7, 7) * 2 - i * 3, angle: k(53, 17, 11) * 1.2 };
}
/**
 * Where a played card comes to rest (E-063): toward its player, a little off to either side, nearer or farther, and a
 * few degrees askew, the same for that card in that hand on every board and every redraw (a hash of the card and the
 * hand's number), so the three cards of a trick overlap like cards thrown on a table.
 */
function scatter(card, hand) {
  let h = 2166136261;
  for (const ch of `${card}:${hand}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const u = (shift) => (((h >>> shift) & 255) / 255) * 2 - 1; // −1 … 1
  return { along: u(0) * 22, toward: u(8) * 15, angle: u(16) * 9 };
}

export function mount(root, ctx) {
  useStyles("/shared/cards.css");
  useStyles("/games/skat/board.css");
  root.innerHTML = `<div class="sk-root">
    <div class="sk-layer sk-stacks"></div>
    <div class="sk-layer sk-open"></div>
    <div class="sk-layer sk-mid"></div>
    <div class="sk-layer sk-trick"></div>
    <div class="sk-layer sk-calls"></div>
    <div class="sk-info"><div class="sk-info-in"></div></div>
    <div class="sk-panel" hidden></div></div>`;
  const box = root.querySelector(".sk-root");
  const $ = (s) => root.querySelector(s);
  // Layers are rewritten only when their markup changes (as Chess's and Backgammon's boards do): an update that leaves a
  // layer as it was doesn't rebuild its cards.
  const drawn = new Map();
  const put = (el, markup) => {
    if (drawn.get(el) === markup) return;
    drawn.set(el, markup);
    el.innerHTML = markup;
  };
  let view = null, info = null, gone = false, panelTimer = 0, panelKey = "", rot = 0;
  // Animations run one after another: a card's flight, a finished trick shown and then swept to its winner.
  let chain = Promise.resolve(), pending = 0;
  const landing = new Set();
  let holding = null; // a finished trick still shown in the middle: [{ seat, card }]
  const prefs = () => info?.prefs;
  /**
   * A card the sling shows (at a player's edge, or in flight), marked with what it is: the sling keeps what it drew
   * while the card stays the same, so a new look (the board's settings, mid-game) redraws these marked cards (E-063).
   */
  const slingCard = (c, back) => `<div class="sk-sling" data-card="${back ? "" : esc(c)}">${back ? cardBack(CW, CH, prefs()) : cardFace(c, CW, CH, prefs())}</div>`;
  let lookShown = "";
  function relook() {
    const key = JSON.stringify(look(prefs()));
    if (key === lookShown) return;
    const first = !lookShown;
    lookShown = key;
    if (first) return;
    for (const el of box.querySelectorAll(".sk-sling")) el.outerHTML = slingCard(el.dataset.card, !el.dataset.card);
  }
  const sling = slingBoard(box, {
    render: (c, { back }) => slingCard(c, back),
    size: { w: CW, h: CH },
  });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const queue = (task) => {
    pending++;
    chain = chain.then(() => (gone ? null : task())).catch(() => {}).finally(() => {
      pending--;
      if (!gone) render();
    });
  };

  const at = (seat) => info?.seatPositions?.[seat];
  const name = (seat) => esc(view?.names?.[seat] ?? "?");
  /**
   * Which way a seat's things face (E-053's way): toward that player; the board's facing when the seat has no place
   * (a player who left) or a thing has no owner.
   */
  const facing = (seat) => (seat == null ? undefined : at(seat)?.rot) ?? rot;
  /** Text inside something turned toward a player (`turned` degrees) that should face the board's front instead. */
  const upright = (turned) => `rotate(${rot - turned}deg)`;
  /**
   * Where a card of a trick lies: toward the player who played it, facing them, scattered a little (E-063). The flight
   * of a played card ends exactly here and the trick is drawn here, so a card never moves once it has landed.
   */
  function trickPose(seat, card) {
    const q = scatter(card, view?.handNo ?? 0);
    const a = at(seat);
    if (!a) return { x: C.x + q.along, y: C.y + q.toward, angle: facing(null) + q.angle };
    const r = (a.rot * Math.PI) / 180, d = TRICK + q.toward;
    return { x: C.x - d * Math.sin(r) + q.along * Math.cos(r), y: C.y + d * Math.cos(r) + q.along * Math.sin(r), angle: a.rot + q.angle };
  }
  /** Where the top card of a player's pile of n tricks lies on the board, the pile's own scatter included (askew). */
  function pileTop(seat, n) {
    const a = at(seat), p = stackAt(seat);
    if (!a) return { x: p.x, y: p.y, angle: facing(seat) };
    const q = askew(seat, Math.max(0, Math.min(n, 10) - 1));
    const r = (a.rot * Math.PI) / 180;
    return { x: p.x + q.x * Math.cos(r) - q.y * Math.sin(r), y: p.y + q.x * Math.sin(r) + q.y * Math.cos(r), angle: a.rot + q.angle };
  }
  /** Tricks on their way to a pile: the pile shows them once they have landed (E-063). */
  const sweeping = {};
  const stackAt = (seat) => (at(seat) ? fromSeat(at(seat), STACK.along, -STACK.into) : C);
  const sideways = (a) => a.edge === "east" || a.edge === "west" || Math.abs(a.rot) === 90;
  /**
   * The skat by the declarer while the game is played: beside a north or south plate, on the other side from the
   * tricks; for an east or west declarer between the plate and the trick, clear of the corner panel (E-063).
   */
  const skatByAt = (a) => (sideways(a) ? fromSeat(a, 0, -SKAT_SIDE) : fromSeat(a, -SKAT_BY.along, -SKAT_BY.into));

  function renderTrick() {
    const shown = [...(holding ?? []), ...(view?.trick ?? [])].filter((p) => !landing.has(p.card));
    put($(".sk-trick"), shown
      .map((p) => {
        const q = trickPose(p.seat, p.card);
        return `<div class="sk-at" style="transform-origin:${CW / 2}px ${CH / 2}px;transform:translate(${q.x - CW / 2}px,${q.y - CH / 2}px) rotate(${q.angle}deg)">${cardFace(p.card, CW, CH, prefs())}</div>`;
      })
      .join(""));
  }

  function renderStacks() {
    const v = view;
    let html = "";
    for (const seat of v.active) {
      const n = (v.tricks?.[seat] ?? 0) - (sweeping[seat] ?? 0);
      const a = at(seat);
      if (!a || !n) continue;
      const p = stackAt(seat);
      // One card per trick, each a little askew (E-063), so the pile shows its size; the count between the middle and
      // the top of the pile, clear of the back's medallion, facing the player like the pile.
      const layers = Math.min(n, 10);
      const cards = Array.from({ length: layers }, (_, i) => {
        const q = askew(seat, i);
        return `<div style="transform-origin:${SW / 2}px ${SH / 2}px;transform:translate(${-SW / 2 + q.x}px,${-SH / 2 + q.y}px) rotate(${q.angle}deg)">${cardBack(SW, SH, prefs())}</div>`;
      }).join("");
      html += `<div class="sk-at sk-stack" data-seat="${seat}" data-n="${n}" style="transform:translate(${p.x}px,${p.y}px) rotate(${a.rot}deg)">${cards}<b style="transform:translate(-50%,${-SH * 0.27 - 20}px)">${n}</b></div>`;
    }
    // The skat lies by the declarer while the game is played (put away, or untouched in a Hand game); its label sits
    // between the middle and the top of the pile like a stack's count and faces the declarer (E-065).
    if (v.phase === "playing" && v.declarer !== null && at(v.declarer)) {
      const a = at(v.declarer);
      const p = skatByAt(a);
      html += `<div class="sk-at sk-stack sk-skat-by" style="transform:translate(${p.x}px,${p.y}px) rotate(${a.rot}deg)"><div style="transform-origin:${SW / 2}px ${SH / 2}px;transform:translate(${-SW / 2 - 6}px,${-SH / 2}px) rotate(-6deg)">${cardBack(SW, SH, prefs())}</div><div style="transform-origin:${SW / 2}px ${SH / 2}px;transform:translate(${-SW / 2 + 6}px,${-SH / 2}px) rotate(5deg)">${cardBack(SW, SH, prefs())}</div><i style="transform:translate(-50%,${-SH * 0.27 - 14}px)">Skat</i></div>`;
    }
    put($(".sk-stacks"), html);
  }

  function renderOpen() {
    const v = view;
    const cards = v.open;
    if (!cards?.length || v.declarer === null || !at(v.declarer)) return void put($(".sk-open"), "");
    const a = at(v.declarer);
    const step = 36, w = OW + step * (cards.length - 1);
    const p = fromSeat(a, 0, -250);
    put($(".sk-open"), `<div class="sk-at" style="transform:translate(${p.x}px,${p.y}px) rotate(${a.rot}deg)">${cards
      .map((c, i) => `<div style="transform:translate(${-w / 2 + i * step}px,${-OH / 2}px)">${cardFace(c, OW, OH, prefs())}</div>`)
      .join("")}<i class="sk-open-tag" style="transform:translate(-50%,${-OH / 2 - 30}px) ${upright(a.rot)}">Ouvert</i></div>`);
  }

  function renderMid() {
    const v = view;
    // The skat face down in the middle until the declarer decides; it faces the board's front.
    const show = v.phase === "bidding" || v.phase === "skat";
    put($(".sk-mid"), show
      ? `<div class="sk-at" style="transform:translate(${C.x}px,${C.y}px) rotate(${rot}deg)">
          <div style="transform-origin:${CW / 2}px ${CH / 2}px;transform:translate(${-CW / 2 - 30}px,${-CH / 2}px) rotate(-5deg)">${cardBack(CW, CH, prefs())}</div>
          <div style="transform-origin:${CW / 2}px ${CH / 2}px;transform:translate(${-CW / 2 + 30}px,${-CH / 2}px) rotate(4deg)">${cardBack(CW, CH, prefs())}</div>
          <i class="sk-mid-tag" style="transform:translate(-50%,${CH / 2 + 18}px)">Skat</i></div>`
      : "");
  }

  /** What each player said in the bidding, in a bubble toward the middle from their plate. */
  function renderCalls() {
    const v = view;
    if (v.phase !== "bidding" && v.phase !== "skat") return void put($(".sk-calls"), "");
    const b = v.bidding;
    const last = {};
    for (const c of b?.calls ?? []) last[c.seat] = c.said;
    put($(".sk-calls"), v.active
      .map((seat) => {
        const a = at(seat);
        if (!a) return "";
        const said = last[seat];
        const passed = b?.passed?.includes(seat);
        const thinking = v.turn === seat && v.phase === "bidding";
        let text = said === undefined ? "" : said === "pass" ? "Pass" : said === "yes" ? `Yes, ${heldAt(b, seat)}` : `${said}?`;
        if (v.phase === "skat" && seat === v.declarer) text = `Plays at ${v.bid}`;
        if (!text && !thinking) return "";
        const p = fromSeat(a, 0, -150);
        return `<div class="sk-at" style="transform:translate(${p.x}px,${p.y}px) rotate(${rot}deg)"><span class="sk-call ${passed ? "out" : ""} ${thinking ? "now" : ""}">${text || "…"}</span></div>`;
      })
      .join(""));
  }
  /** The value a "yes" held: the last number said before it. */
  function heldAt(b, seat) {
    let said = 0, held = b.bid;
    for (const c of b.calls) {
      if (typeof c.said === "number") said = c.said;
      else if (c.seat === seat && c.said === "yes") held = said;
    }
    return held;
  }

  /**
   * The square panel in the board's top-left corner (E-063): the hand, the bidding, the game, and at the end the overall
   * result (E-083); its text faces the board's front.
   */
  function renderInfo() {
    const v = view;
    // Once the game is over (the whole list in the middle), the overall result: who won and with what (E-083).
    if (v.phase === "over") {
      put($(".sk-info-in"), finalInfo(v, name).join(""));
      $(".sk-info-in").style.transform = `rotate(${rot}deg)`;
      return;
    }
    const lines = [`<div class="sk-hand-no">Hand ${v.handNo} of ${v.hands}</div>`];
    if (v.out !== null) lines.push(`<div class="sk-dim">${name(v.out)} deals and sits out</div>`);
    else lines.push(`<div class="sk-dim">${name(v.dealer)} deals</div>`);
    const b = v.bidding;
    if (v.phase === "bidding") {
      if (b.stage === 3) lines.push(`<div>${name(b.speaker)} may play at 18, or pass</div>`);
      else if (b.awaiting === "say") lines.push(`<div>${name(b.speaker)} bids to ${name(b.listener)}${b.bid ? ` · ${b.bid} held` : ""}</div>`);
      else lines.push(`<div>${name(b.listener)}: hold ${b.bid}?</div>`);
    } else if (v.declarer !== null) {
      const g = v.contract ? gameLabel(v.contract, prefs()) : v.phase === "skat" ? "takes the skat or plays Hand…" : v.tookSkat ? "took the skat, puts two away…" : "plays Hand…";
      lines.push(`<div class="sk-game"><b>${name(v.declarer)}</b> ${g}</div>`);
      const trick = v.phase === "playing" ? `Trick ${Math.min(10, Math.floor(v.played.length / 3) + 1)} of 10` : "";
      // The card points (E-068, setting *Show the card points*): the bid and the trick share a line to make room.
      const p = v.points;
      if (p) {
        lines.push(`<div class="sk-dim">Bid ${v.bid}${trick ? ` · ${trick}` : ""}</div>`);
        lines.push(`<div class="sk-pts"><span>Declarer<b>${p.declarer}</b></span><span>Defenders<b>${p.defenders}</b></span></div>`);
        if (p.skat !== null) lines.push(`<div class="sk-dim sk-pts-note">The skat's ${p.skat} counted for the declarer</div>`);
      } else {
        lines.push(`<div class="sk-dim">Bid ${v.bid}</div>`);
        if (trick) lines.push(`<div class="sk-dim">${trick}</div>`);
      }
    }
    put($(".sk-info-in"), lines.join(""));
    $(".sk-info-in").style.transform = `rotate(${rot}deg)`;
  }

  /** The seat this board may act for (a person at the table), for Pause and Resume (board intents, E-063). */
  const actor = () => info?.controlSeats?.find((x) => view?.order?.includes(x)) ?? null;

  function renderPanel() {
    const v = view, p = $(".sk-panel");
    const show = (v.phase === "result" || v.phase === "over") && pending === 0 && v.last;
    p.hidden = !show;
    clearInterval(panelTimer);
    if (!show) {
      if (panelKey) p.innerHTML = "";
      return void (panelKey = "");
    }
    p.style.transform = `translate(-50%, -50%) rotate(${rot}deg)`;
    const key = `${v.phase}:${v.list.length}:${info?.boardControl}:${actor()}:${v.paused != null}:${JSON.stringify(info?.prefs ?? {})}:${JSON.stringify(v.names)}`;
    if (v.phase === "over") {
      if (key !== panelKey) {
        panelKey = key;
        p.innerHTML = finalList(v);
        const sc = p.querySelector(".sk-scroll");
        if (sc) touchScroll(sc);
      }
      return;
    }
    const e = v.last;
    const order = v.order;
    const timed = v.resultMs > 0;
    // Pause stops the countdown, Resume continues it (rules, E-063); Next hand deals at once (skipTimers).
    const pause = timed && actor() !== null ? `<button type="button" class="sk-pause" data-a="${v.paused == null ? "pause" : "resume"}">${v.paused == null ? "Pause" : "Resume"}</button>` : "";
    // After the last hand the same panel leads to the final list (E-070).
    const final = v.list.length >= v.hands;
    const goLabel = final ? `Final result after ${v.hands} ${v.hands === 1 ? "hand" : "hands"}` : "Next hand";
    const go = info?.boardControl ? `<button type="button" class="sk-go">${goLabel}</button>` : "";
    const body = `<h2>Hand ${e.no}: ${e.passedIn ? "passed in" : `${name(e.declarer)} ${e.won ? "wins" : "loses"}`}</h2>
      ${e.passedIn ? `<p>Nobody bid, so nobody plays this hand.</p>` : resultLines(e)}
      <div class="sk-skat-open"><span>Skat</span>${(v.skat ?? e.skat ?? []).map((c) => cardFace(c, 72, 108, prefs())).join("")}</div>
      <table><tr><th></th><th>This hand</th><th>Total</th></tr>${order
        .map((s) => `<tr class="${s === e.declarer ? "decl" : ""}"><td>${name(s)}</td><td>${e.scores[s] > 0 ? `+${e.scores[s]}` : e.scores[s] < 0 ? `−${-e.scores[s]}` : "–"}</td><td>${e.totals[s]}</td></tr>`)
        .join("")}</table>
      <div class="sk-next ${v.paused != null ? "paused" : ""}">${timed ? `<div class="sk-bar" aria-hidden="true"><i></i></div>` : ""}<span class="sk-left"></span>${pause || go ? `<div class="sk-buttons">${pause}${go}</div>` : ""}</div>`;
    // The buttons are drawn once per state (redrawing them every tick could swallow a tap); only the bar and the words move.
    if (key !== panelKey) {
      panelKey = key;
      p.innerHTML = body;
    }
    const tick = () => {
      const left = p.querySelector(".sk-left"), bar = p.querySelector(".sk-bar i");
      if (!left) return;
      // Without a countdown only the button goes on; a board without it (no boardControl) waits for the table.
      if (!timed) return void (left.textContent = !go ? "Waiting for the table" : final ? "Tap the button for the final result" : "Tap Next hand to go on");
      const ms = v.paused ?? remainingMs(info, "next");
      if (bar) bar.style.width = `${(Math.max(0, Math.min(1, (ms ?? 0) / v.resultMs)) * 100).toFixed(1)}%`;
      const secs = ms === null ? null : Math.ceil(ms / 1000);
      left.textContent = v.paused != null ? `Paused, ${secs} s left` : `${final ? "Final result" : "Next hand"} in ${secs === null ? "a moment" : `${secs} s`}`;
    };
    tick();
    if (timed && v.paused == null) panelTimer = setInterval(tick, 250);
  }

  function resultLines(e) {
    const c = e.contract;
    const pts = c.game === "null" ? `${e.tricks ? `took a trick` : "took no trick"}` : `${e.points} card points to ${120 - e.points}${e.schwarz ? (e.tricks === 10 ? ", Schwarz" : ", Schwarz against") : e.schneider ? ", Schneider" : ""}`;
    const value = c.game === "null" ? `Game value ${e.value}` : e.overbid ? `Overbid at ${e.bid}: lost at ${e.value}` : `${matadorText(e.matadors)}, game ${e.level} × ${e.value / e.level} = ${e.value}`;
    const sf = e.won ? `+${e.value} + 50 = ${e.value + 50}` : `−2 × ${e.value} − 50 = −${2 * e.value + 50}, the others +${view.order.length >= 4 ? 30 : 40} each`;
    return `<p class="sk-big">${gameLabel(c, prefs())} · bid ${e.bid}</p><p>${pts}</p><p>${value}</p><p class="sk-dim">List: ${sf}</p>`;
  }

  /** The list (Spielliste): every hand, who played what, its value, and everyone's running totals. */
  function finalList(v) {
    const order = v.order;
    const rows = v.list
      .map((e) => `<tr><td>${e.no}</td><td class="l">${e.passedIn ? "Passed in" : `${name(e.declarer)}: ${esc(e.game)}`}</td><td>${e.passedIn ? "" : `${e.won ? "+" : "−"}${e.value}`}</td>${order.map((s) => `<td>${e.totals[s]}</td>`).join("")}</tr>`)
      .join("");
    const best = Math.max(...order.map((s) => v.totals[s]));
    return `<h2>The list after ${v.list.length} ${v.list.length === 1 ? "hand" : "hands"}</h2><p class="sk-dim">Seed ${v.seed}: the same seed deals the same cards</p><div class="sk-scroll"><table class="sk-list"><tr><th>#</th><th class="l">Game</th><th>Value</th>${order.map((s) => `<th>${name(s)}</th>`).join("")}</tr>${rows}
      <tr class="sum"><td></td><td class="l">Total</td><td></td>${order.map((s) => `<td class="${v.totals[s] === best ? "best" : ""}">${v.totals[s]}</td>`).join("")}</tr></table></div>`;
  }

  function plates() {
    const v = view;
    const role = (seat) => {
      if (seat === v.out) return "Deals";
      if (v.declarer === seat && v.phase !== "bidding") return "Declarer";
      const i = v.active.indexOf(seat);
      return ["Forehand", "Middlehand", "Rearhand"][i] ?? "";
    };
    const badge = (seat) => (v.phase === "over" && v.winners?.includes(seat) ? `<span class="sk-badge win">Winner</span>` : v.declarer === seat && v.phase !== "bidding" && v.phase !== "over" ? `<span class="sk-badge">Declarer</span>` : "");
    // At the end only the game's total: no role from the last hand (E-083, "no need to report about the last hand").
    const line = (seat) => (v.phase === "over" ? `Total ${v.totals[seat] ?? 0}` : `${esc(role(seat))} · ${v.totals[seat] ?? 0}`);
    seatPlates(box, info, (seat) => `${badge(seat)}${line(seat)}${thinkingBar(seat)}`, { active: v.turn });
  }

  /**
   * An AI player that takes longer than a moment (the platform's `info.aiThinking`, after 0.8 s) shows it on its plate
   * (E-058): "Thinking" with moving dots, and a thin bar that fills toward the time the table waits for it. Both run in
   * CSS from the start time, so redrawing the plate does not restart them.
   */
  function thinkingBar(seat) {
    const t = (info?.aiThinking ?? []).find((a) => a.seat === seat);
    if (!t) return "";
    const now = info.now ?? Date.now();
    const total = Math.max(1000, t.deadline - t.since); // the platform always gives the deadline (games-service D-112)
    const gone = Math.max(0, Math.min(total, now - t.since));
    return `<span class="sk-think" style="--total:${total}ms;--gone:-${gone}ms"><b>Thinking</b><i></i></span>`;
  }

  function render() {
    if (!view || !info) return;
    plates();
    renderMid();
    renderCalls();
    renderStacks();
    renderOpen();
    renderTrick();
    renderInfo();
    renderPanel();
  }

  // The table's sounds (E-062), through the platform's sound setting and volume.
  const sound = (name) => playSound(info, `skat-${name}`, SOUNDS[name]);

  function played(e) {
    landing.add(e.card);
    queue(async () => {
      sound("throw");
      await sling.fly(e.seat, { id: e.card, item: e.card, to: trickPose(e.seat, e.card) });
      landing.delete(e.card);
      renderTrick();
      sound("land");
    });
  }
  function trickDone(e) {
    // The finished trick stays in the middle a moment (its last card may still be on its way), then goes to its winner.
    // Each card flies from exactly where it lies to exactly where the trick lies on the winner's pile, and the pile
    // counts the trick once it is there (E-063): nothing jumps at either end.
    holding = e.cards;
    sweeping[e.winner] = (sweeping[e.winner] ?? 0) + 1;
    const n = view?.tricks?.[e.winner] ?? 1;
    queue(async () => {
      renderTrick();
      await wait(1100);
      if (gone) return;
      const to = pileTop(e.winner, n);
      const cards = holding ?? [];
      holding = null;
      renderTrick();
      sound("gather");
      await Promise.all(cards.map((p, i) => wait(i * 60).then(() => sling.flight(slingCard(p.card, false), trickPose(p.seat, p.card), { ...to, scale: SW / CW }))));
      sweeping[e.winner] = Math.max(0, (sweeping[e.winner] ?? 1) - 1);
      renderStacks();
    });
  }

  box.addEventListener("click", (ev) => {
    if (ev.target.closest(".sk-go")) return void ctx.skipTimer?.("next");
    const b = ev.target.closest(".sk-pause");
    const seat = actor();
    if (b && seat !== null) ctx.act?.(seat, b.dataset.a);
  });

  return {
    update(v, events, i) {
      view = v;
      info = i;
      rot = ROT[i.frontEdge] ?? i.rotation ?? 0;
      sling.info(i);
      relook();
      for (const e of events) {
        if (e.name === "played") played(e.data);
        else if (e.name === "trick") trickDone(e.data);
        else if (e.name === "deal") (holding = null, Object.keys(sweeping).forEach((k) => delete sweeping[k]), sound("deal"));
        else if (e.name === "call") sound(e.data.said === "pass" ? "pass" : "bid");
        else if (e.name === "declared") sound(e.data.contract?.game === "grand" ? "declaredGrand" : "declared");
        else if (e.name === "passedIn") sound("passedIn");
        else if (e.name === "result" && !e.data.passedIn) queue(async () => sound(e.data.won ? "handWon" : "handLost"));
        else if (e.name === "won") queue(async () => (await wait(900), sound("gameOver")));
      }
      render();
    },
    gesture: (seat, data) => sling.gesture(seat, data),
    // The platform waits for this before an AI player moves: cards land and tricks are swept one after another.
    whenIdle: () =>
      new Promise((resolve) => {
        const t0 = Date.now();
        const check = () => (pending === 0 || Date.now() - t0 > 8000 ? resolve() : setTimeout(check, 50));
        check();
      }),
    settings: ({ info: i, setPrefs }) => [...settings({ info: i, setPrefs }), ...(view ? [{ type: "text", label: "Seed", value: String(view.seed), hint: "Type it in before a game to play the same deals again." }] : [])],
    destroy() {
      gone = true;
      clearInterval(panelTimer);
      sling.destroy();
    },
  };
}

/**
 * The board's settings: looks only (prefs), which the phones read too: the card design (Berlin or English pattern),
 * the suit colours (classic or the tournament's four) and the card back.
 */
export function settings({ info, setPrefs }) {
  const l = look(info.prefs);
  return [
    {
      type: "choice",
      label: "Card design",
      value: l.design,
      options: Object.entries(DESIGNS).map(([value, d]) => ({ value, label: d.label })),
      onChange: (v) => setPrefs({ design: v }),
    },
    { type: "choice", label: "Suit colours", value: l.colours, options: Object.entries(COLOURS).map(([value, c]) => ({ value, label: c.label, hint: c.hint })), onChange: (v) => setPrefs({ colours: v }) },
    { type: "choice", label: "Card back", value: l.back, options: Object.entries(BACKS).map(([value, c]) => ({ value, label: c.label, hint: c.hint })), onChange: (v) => setPrefs({ back: v }) },
  ];
}
