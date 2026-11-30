// Skat's board (E-056). The players' seat plates with their Seeger-Fabian totals and roles; during the bidding a
// bubble at each player with what they said; the skat face down in the middle; once the game is announced, the trick
// in the middle with each card lying toward the player who played it (E-053's way), the tricks won as small stacks
// beside the plates, an Ouvert declarer's cards open by their plate. A panel in the board's top-left corner (facing
// the board's front) says the hand, the bidding and the game. After each game a result with the skat, the points and
// the list's entries, and Next hand (games-service D-136, E-054's way); at the end the whole list.
import { esc, playSound, remainingMs, seatPlates, touchScroll, useStyles } from "/shared/board-kit.js";
import { slingBoard } from "/shared/sling.js";
import { SOUNDS } from "/games/skat/assets/sounds.js";
import { BACKS, COLOURS, DESIGNS, cardBack, look, cardFace, gameLabel, matadorText } from "/games/skat/assets/cards.js";

const CW = 160, CH = 240; // E-061: larger, for a table seen from its sides
const C = { x: 960, y: 540 };
const SW = CW, SH = CH; // a stack of tricks: the same cards as in the trick (E-061)
const OW = 60, OH = 90; // an Ouvert hand's cards

/** A point `lx` along and `ly` into the board (negative: toward the middle) from a seat's plate, on the board. */
function fromSeat(at, lx, ly) {
  const r = (at.rot * Math.PI) / 180;
  return { x: at.x + lx * Math.cos(r) - ly * Math.sin(r), y: at.y + lx * Math.sin(r) + ly * Math.cos(r) };
}
/** A small fixed tilt per card, so a trick looks laid down by hand (the same every time it is drawn). */
const tilt = (card) => ((card.charCodeAt(0) * 7 + card.charCodeAt(1) * 13) % 13) - 6;

export function mount(root, ctx) {
  useStyles("/games/skat/board.css");
  root.innerHTML = `<div class="sk-root">
    <div class="sk-layer sk-stacks"></div>
    <div class="sk-layer sk-open"></div>
    <div class="sk-layer sk-mid"></div>
    <div class="sk-layer sk-trick"></div>
    <div class="sk-layer sk-calls"></div>
    <div class="sk-front"><div class="sk-info"></div></div>
    <div class="sk-panel" hidden></div></div>`;
  const box = root.querySelector(".sk-root");
  const $ = (s) => root.querySelector(s);
  let view = null, info = null, gone = false, panelTimer = 0, panelKey = "";
  // Animations run one after another: a card's flight, a finished trick shown and then swept to its winner.
  let chain = Promise.resolve(), pending = 0;
  const landing = new Set();
  let holding = null; // a finished trick still shown in the middle: [{ seat, card }]
  const prefs = () => info?.prefs;
  const sling = slingBoard(box, {
    render: (c, { back }) => (back ? cardBack(CW, CH, prefs()) : cardFace(c, CW, CH, prefs())),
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
  const facing = (seat) => (seat == null ? undefined : at(seat)?.rot) ?? info?.rotation ?? 0;
  /** Where a card of a trick lies: toward the player who played it, facing them. */
  function trickPose(seat, card) {
    const a = at(seat);
    if (!a) return { x: C.x, y: C.y, angle: facing(null) + tilt(card) };
    const r = (a.rot * Math.PI) / 180;
    return { x: C.x - 125 * Math.sin(r), y: C.y + 125 * Math.cos(r), angle: a.rot + tilt(card) };
  }
  const stackAt = (seat) => (at(seat) ? fromSeat(at(seat), 235, -(CH / 2 - 40)) : C);

  function renderTrick() {
    const shown = [...(holding ?? []), ...(view?.trick ?? [])].filter((p) => !landing.has(p.card));
    $(".sk-trick").innerHTML = shown
      .map((p) => {
        const q = trickPose(p.seat, p.card);
        return `<div class="sk-at" style="transform:translate(${q.x - CW / 2}px,${q.y - CH / 2}px) rotate(${q.angle}deg)">${cardFace(p.card, CW, CH, prefs())}</div>`;
      })
      .join("");
  }

  function renderStacks() {
    const v = view;
    let html = "";
    for (const seat of v.active) {
      const n = v.tricks?.[seat] ?? 0;
      const a = at(seat);
      if (!a || !n) continue;
      const p = stackAt(seat);
      const layers = Math.min(n, 5);
      html += `<div class="sk-at sk-stack" style="transform:translate(${p.x}px,${p.y}px) rotate(${a.rot}deg)">${Array.from({ length: layers }, (_, i) => `<div style="transform:translate(${-SW / 2 + i * 2}px,${-SH / 2 - i * 2}px)">${cardBack(SW, SH, prefs())}</div>`).join("")}<b>${n}</b></div>`;
    }
    // The skat lies by the declarer while the game is played (put away, or untouched in a Hand game).
    if (v.phase === "playing" && v.declarer !== null && at(v.declarer)) {
      const a = at(v.declarer);
      const p = fromSeat(a, -235, -(CH / 2 - 40)); // the other side of the plate from the tricks
      html += `<div class="sk-at sk-stack sk-skat-by" style="transform:translate(${p.x}px,${p.y}px) rotate(${a.rot}deg)"><div style="transform:translate(${-SW / 2 - 8}px,${-SH / 2}px) rotate(-8deg)">${cardBack(SW, SH, prefs())}</div><div style="transform:translate(${-SW / 2 + 8}px,${-SH / 2}px) rotate(7deg)">${cardBack(SW, SH, prefs())}</div><i>Skat</i></div>`;
    }
    $(".sk-stacks").innerHTML = html;
  }

  function renderOpen() {
    const v = view;
    const cards = v.open;
    if (!cards?.length || v.declarer === null || !at(v.declarer)) return void ($(".sk-open").innerHTML = "");
    const a = at(v.declarer);
    const step = 36, w = OW + step * (cards.length - 1);
    const p = fromSeat(a, 0, -250);
    $(".sk-open").innerHTML = `<div class="sk-at" style="transform:translate(${p.x}px,${p.y}px) rotate(${a.rot}deg)">${cards
      .map((c, i) => `<div style="transform:translate(${-w / 2 + i * step}px,${-OH / 2}px)">${cardFace(c, OW, OH, prefs())}</div>`)
      .join("")}<i class="sk-open-tag" style="transform:translate(-50%,${-OH / 2 - 30}px)">Ouvert</i></div>`;
  }

  function renderMid() {
    const v = view;
    // The skat face down in the middle until the declarer decides; it faces the board's front.
    const show = v.phase === "bidding" || v.phase === "skat";
    $(".sk-mid").innerHTML = show
      ? `<div class="sk-at" style="transform:translate(${C.x}px,${C.y}px) rotate(${info?.rotation ?? 0}deg)">
          <div style="transform:translate(${-CW / 2 - 34}px,${-CH / 2}px) rotate(-7deg)">${cardBack(CW, CH, prefs())}</div>
          <div style="transform:translate(${-CW / 2 + 34}px,${-CH / 2}px) rotate(6deg)">${cardBack(CW, CH, prefs())}</div>
          <i class="sk-mid-tag" style="transform:translate(-50%,${CH / 2 + 18}px)">Skat</i></div>`
      : "";
  }

  /** What each player said in the bidding, in a bubble toward the middle from their plate. */
  function renderCalls() {
    const v = view;
    if (v.phase !== "bidding" && v.phase !== "skat") return void ($(".sk-calls").innerHTML = "");
    const b = v.bidding;
    const last = {};
    for (const c of b?.calls ?? []) last[c.seat] = c.said;
    $(".sk-calls").innerHTML = v.active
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
        return `<div class="sk-at" style="transform:translate(${p.x}px,${p.y}px) rotate(${a.rot}deg)"><span class="sk-call ${passed ? "out" : ""} ${thinking ? "now" : ""}">${text || "…"}</span></div>`;
      })
      .join("");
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

  /** The panel in the top-left corner as the board faces: the hand, the bidding, the game. */
  function renderInfo() {
    const v = view;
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
      lines.push(`<div class="sk-dim">Bid ${v.bid}</div>`);
      if (v.phase === "playing") lines.push(`<div class="sk-dim">Trick ${Math.min(10, Math.floor(v.played.length / 3) + 1)} of 10</div>`);
    }
    $(".sk-info").innerHTML = lines.join("");
    $(".sk-front").style.transform = `rotate(${info?.rotation ?? 0}deg)`;
  }

  function renderPanel() {
    const v = view, p = $(".sk-panel");
    const show = (v.phase === "result" || v.phase === "over") && pending === 0 && v.last;
    p.hidden = !show;
    clearInterval(panelTimer);
    if (!show) {
      if (panelKey) p.innerHTML = "";
      return void (panelKey = "");
    }
    p.style.transform = `translate(-50%, -50%) rotate(${info?.rotation ?? 0}deg)`;
    const key = `${v.phase}:${v.list.length}:${info?.boardControl}:${JSON.stringify(info?.prefs ?? {})}:${JSON.stringify(v.names)}`;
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
    const body = `<h2>Hand ${e.no}: ${e.passedIn ? "passed in" : `${name(e.declarer)} ${e.won ? "wins" : "loses"}`}</h2>
      ${e.passedIn ? `<p>Nobody bid, so nobody plays this hand.</p>` : resultLines(e)}
      <div class="sk-skat-open"><span>Skat</span>${(v.skat ?? e.skat ?? []).map((c) => cardFace(c, 72, 108, prefs())).join("")}</div>
      <table><tr><th></th><th>This hand</th><th>Total</th></tr>${order
        .map((s) => `<tr class="${s === e.declarer ? "decl" : ""}"><td>${name(s)}</td><td>${e.scores[s] > 0 ? `+${e.scores[s]}` : e.scores[s] < 0 ? `−${-e.scores[s]}` : "–"}</td><td>${e.totals[s]}</td></tr>`)
        .join("")}</table>
      <div class="sk-next"></div>`;
    if (key !== panelKey) {
      panelKey = key;
      p.innerHTML = body;
    }
    const tick = () => {
      const ms = remainingMs(info, "next");
      const left = ms === null ? 0 : Math.max(0, Math.min(1, ms / (v.resultMs || 30000)));
      const n = p.querySelector(".sk-next");
      if (!n) return;
      n.innerHTML = `<div class="sk-bar" aria-hidden="true"><i style="width:${(left * 100).toFixed(1)}%"></i></div>
        <span>Next hand in ${ms === null ? "a moment" : `${Math.ceil(ms / 1000)} s`}</span>${info?.boardControl ? `<button type="button" class="sk-go">Next hand</button>` : ""}`;
    };
    tick();
    panelTimer = setInterval(tick, 250);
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
    return `<h2>The list after ${v.list.length} hands</h2><p class="sk-dim">Seed ${v.seed}: the same seed deals the same cards</p><div class="sk-scroll"><table class="sk-list"><tr><th>#</th><th class="l">Game</th><th>Value</th>${order.map((s) => `<th>${name(s)}</th>`).join("")}</tr>${rows}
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
    seatPlates(box, info, (seat) => `${badge(seat)}${esc(role(seat))} · ${v.totals[seat] ?? 0}${thinkingBar(seat)}`, { active: v.turn });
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
    const total = Math.max(1000, (t.deadline ?? t.since + 20000) - t.since);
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
    holding = e.cards;
    queue(async () => {
      renderTrick();
      await wait(1100);
      if (gone) return;
      const to = stackAt(e.winner);
      const rot = facing(e.winner);
      const cards = holding ?? [];
      holding = null;
      renderTrick();
      sound("gather");
      await Promise.all(cards.map((p, i) => wait(i * 60).then(() => sling.flight(cardFace(p.card, CW, CH, prefs()), trickPose(p.seat, p.card), { x: to.x, y: to.y, angle: rot, scale: SW / CW }))));
    });
  }

  box.addEventListener("click", (ev) => ev.target.closest(".sk-go") && ctx.skipTimer?.("next"));

  return {
    update(v, events, i) {
      view = v;
      info = i;
      sling.info(i);
      for (const e of events) {
        if (e.name === "played") played(e.data);
        else if (e.name === "trick") trickDone(e.data);
        else if (e.name === "deal") (holding = null, sound("deal"));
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
      options: Object.entries(DESIGNS).filter(([, d]) => d.ready).map(([value, d]) => ({ value, label: d.label })),
      onChange: (v) => setPrefs({ design: v }),
    },
    { type: "choice", label: "Suit colours", value: l.colours, options: Object.entries(COLOURS).map(([value, c]) => ({ value, label: c.label, hint: c.hint })), onChange: (v) => setPrefs({ colours: v }) },
    { type: "choice", label: "Card back", value: l.back, options: Object.entries(BACKS).map(([value, c]) => ({ value, label: c.label, hint: c.hint })), onChange: (v) => setPrefs({ back: v }) },
  ];
}
