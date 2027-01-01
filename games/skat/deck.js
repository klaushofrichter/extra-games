// Skat phone (E-056): your ten cards, sorted (trumps first once the game is known), and what you do now: bid or pass,
// hold or pass, take the skat or play Hand, put two cards away and announce the game, and play a card by pushing it
// up and off the top of the phone onto the board (games-service's sling, D-189), or letting go above the line under
// the status (D-193). Cards you may play now lift; others bounce back with the reason. The hand fills the screen
// under the buttons in up to four rows of large cards (E-063). With the setting *Bid hint on the phone* (E-068) a Hint
// button in the status opens the bid hint below the hand (the page scrolls to it; the hand keeps its size): the basic
// player's reckoning at once, and the strong AI's view on request, worked out in a Web Worker. Only this phone sees it.
import { esc, touchScroll, useStyles } from "/shared/board-kit.js";
import { slingDeck } from "/shared/sling.js";
import { BID_VALUES } from "/games/skat/assets/bids.js";
import { SUIT_INK, SYMBOL, cardFace, gameLabel, look, matadorText, sortHand } from "/games/skat/assets/cards.js";

// The hand's grid (E-063): rows of cards in the hand's order, as large as the space under the buttons allows. Within a
// row each card shows at least SHOW of its width beside the next; rows overlap only when they must, and then each shows
// at least ROW_SHOW of its height above the next: the index in the top-left corner (rank and suit, about a quarter of
// the height and a fifth of the width) always shows.
const SHOW = 0.74, ROW_SHOW = 0.36, GAP = 6;
const LIFT = 16; // room above the first row for a card that lifts
const MAX_W = 132; // larger phones: no larger than this
const GAMES = [
  { game: "c", label: "Clubs" },
  { game: "s", label: "Spades" },
  { game: "h", label: "Hearts" },
  { game: "d", label: "Diamonds" },
  { game: "grand", label: "Grand" },
  { game: "null", label: "Null" },
];
// Beside the board (games-service D-175, *Play from the board*) this deck is the page `/deck/?board=1` on the table's
// touchscreen. There the bid hint scrolls with the board kit's wide bar and its one- or two-finger drag (E-075).
const BESIDE_BOARD = (() => {
  try {
    const q = new URLSearchParams(location.search);
    return q.get("board") === "1" && q.get("remote") !== "1";
  } catch {
    return false;
  }
})();
const ROLE = { forehand: "Forehand", middlehand: "Middlehand", rearhand: "Rearhand", out: "You deal and sit out" };

export function mount(root, ctx) {
  useStyles("/shared/cards.css");
  useStyles("/games/skat/deck.css");
  root.innerHTML = `<div class="skd-page"><div class="skd">
    <div class="card skd-status"><div class="eyebrow skd-top"></div><button type="button" class="skd-hintbtn" data-h="toggle" hidden><span>Hint</span></button>
      <div class="skd-row"><div class="display skd-big"></div><div class="skd-trick"></div></div><div class="skd-sub"></div></div>
    <div class="skd-line"><span class="skd-hint">↑ Let go of a card above this line to play it</span></div>
    <div class="skd-actions"></div>
    <div class="skd-hand"></div>
    <div class="card skd-result" hidden></div></div>
    <section class="card skd-help" hidden aria-live="polite"></section></div>`;
  const $ = (s) => root.querySelector(s);
  let view = null, info = null, pending = null, wasMyTurn = false, gone = false;
  // The declarer's choices before they are sent: a bid above the next value, two cards to put away, a game.
  let raise = 0, away = [], choice = { game: null, ouvert: false, schneider: false, schwarz: false }, choiceFor = "", raiseFor = "";
  const prefs = () => info?.prefs;

  const sling = slingDeck($(".skd"), ctx, {
    canSling: (id) => {
      if (!view || view.phase !== "playing") return view?.phase === "declare" ? "Tap two cards to put them away" : "Wait until the game is announced";
      if (!view.myTurn) return "Wait for your turn";
      if (!view.legal.includes(id)) return followText();
      return true;
    },
    onSling: async (id) => !!(await ctx.send("play", { card: id }))?.ok,
    line: () => ($(".skd-line")?.getBoundingClientRect().top ?? -Infinity) + 8,
  });
  // Beside the board (E-075) the page scrolls by the board kit's `touchScroll`: a wide bar while the hint is open, and
  // one finger or two (or a touchscreen that reaches the browser as a mouse) drag it in any direction, also from the
  // hand's buttons and status. A press on a card stays the card's (the sling): the kit's flag for "taken inside".
  if (BESIDE_BOARD) {
    touchScroll($(".skd-page"));
    $(".skd").addEventListener("pointerdown", (e) => {
      if (e.target.closest(".skd-card")) e.gtScrolls = true;
    });
  }

  function followText() {
    const led = view.trick[0]?.card;
    if (!led) return "You can't play that card now";
    const g = view.contract.game;
    if (g !== "null" && (led[1] === "J" || led[0] === g)) return "Follow suit: play a trump";
    return `Follow suit: play ${{ c: "clubs", s: "spades", h: "hearts", d: "diamonds" }[led[0]]}`;
  }

  const name = (s) => esc(view?.names?.[s] ?? "?");
  const chip = (c) => {
    const ink = SUIT_INK[look(prefs()).colours];
    const r = { T: "10" }[c[1]] ?? c[1];
    return `<span class="skd-chip" style="color:${ink[c[0]]}">${SYMBOL[c[0]]}${r}</span>`;
  };

  // ---------- the buttons for what this player does now ----------
  function actions(v) {
    if (!v.myTurn) return "";
    const b = v.bidding;
    if (v.phase === "bidding") {
      if (b.awaiting === "answer") return `<button type="button" class="primary" data-a="hold">Yes, ${b.bid}</button><button type="button" data-a="pass">Pass</button>`;
      if (b.stage === 3) return `<button type="button" class="primary" data-a="bid" data-v="18">Play at 18</button><button type="button" data-a="pass">Pass</button>`;
      const values = BID_VALUES;
      const i = Math.min(values.length - 1, Math.max(0, values.indexOf(v.nextBid) + raise));
      const value = values[i];
      return `<button type="button" class="skd-step" data-a="down" aria-label="Lower" ${raise <= 0 ? "disabled" : ""}>−</button><button type="button" class="primary" data-a="bid" data-v="${value}">Bid ${value}</button><button type="button" class="skd-step" data-a="up" aria-label="Higher">+</button><button type="button" data-a="pass">Pass</button>`;
    }
    if (v.phase === "skat") return `<button type="button" class="primary" data-a="pickup">Take the skat</button><button type="button" data-a="hand">Play Hand</button>`;
    if (v.phase === "declare") {
      const hand = !v.tookSkat;
      const g = choice.game;
      const trumpish = g && g !== "null";
      const games = GAMES.map((x) => {
        const ink = SUIT_INK[look(prefs()).colours][x.game];
        return `<button type="button" class="skd-game ${g === x.game ? "on" : ""}" data-g="${x.game}">${SYMBOL[x.game] ? `<span style="color:${ink}">${SYMBOL[x.game]}</span> ` : ""}${x.label}</button>`;
      }).join("");
      const opts = [
        g === "null" || (trumpish && hand) ? `<button type="button" class="skd-opt ${choice.ouvert ? "on" : ""}" data-o="ouvert">Ouvert</button>` : "",
        trumpish && hand && !choice.ouvert ? `<button type="button" class="skd-opt ${choice.schneider || choice.schwarz ? "on" : ""}" data-o="schneider">Schneider</button>` : "",
        trumpish && hand && !choice.ouvert ? `<button type="button" class="skd-opt ${choice.schwarz ? "on" : ""}" data-o="schwarz">Schwarz</button>` : "",
      ].join("");
      const ready = g && (hand || away.length === 2);
      const what = !g ? "Choose a game" : !hand && away.length < 2 ? `Put away ${2 - away.length} more` : `Announce ${gameLabel({ game: g, hand, ...choice }, prefs())}`;
      return `<div class="skd-games">${games}</div>${opts ? `<div class="skd-opts">${opts}</div>` : ""}<button type="button" class="primary skd-announce" data-a="declare" ${ready ? "" : "disabled"}>${what}</button>`;
    }
    return "";
  }

  function status(v) {
    const top = v.phase === "over" ? "The list is complete" : `Hand ${v.handNo} of ${v.hands} · ${ROLE[v.role] ?? ""}`;
    let big = "", sub = "";
    const b = v.bidding;
    if (v.phase === "over") big = v.winners.includes(v.seat) ? "You win!" : `${v.winners.map(name).join(" and ")} ${v.winners.length === 1 ? "wins" : "win"}`;
    else if (v.phase === "result") {
      const e = v.last;
      big = e.passedIn ? "Passed in" : e.declarer === v.seat ? (e.won ? "You win the game" : "You lose the game") : e.won ? `${name(e.declarer)} wins` : `${name(e.declarer)} loses`;
      sub = e.passedIn ? (v.list.length >= v.hands ? "Nobody bid. The final result comes next." : "Nobody bid. The next hand is dealt soon.") : `${gameLabel(e.contract, prefs())}: ${e.contract.game === "null" ? "" : `${e.points} points, `}${e.won ? "+" : "−"}${e.value}${v.list.length >= v.hands ? ". The final result comes next." : ""}`;
    } else if (v.role === "out") {
      big = "You sit this hand out";
      sub = v.contract ? `${name(v.declarer)} plays ${gameLabel(v.contract, prefs())}` : "";
    } else if (v.phase === "bidding") {
      if (!v.myTurn) big = b.awaiting === "answer" ? `${name(b.listener)}: hold ${b.bid}?` : b.stage === 3 ? `${name(b.speaker)} may play at 18` : `${name(b.speaker)} is bidding`;
      else if (b.awaiting === "answer") big = `${name(b.speaker)} bids ${b.bid}: hold it?`;
      else if (b.stage === 3) big = "Nobody bid: play at 18?";
      else big = b.bid ? `Bid more than ${b.bid}, or pass` : `Your bid to ${name(b.listener)}`;
      sub = b.bid ? `Highest bid: ${b.bid}` : "Bids start at 18";
    } else if (v.phase === "skat") {
      big = v.myTurn ? `You play at ${v.bid}` : `${name(v.declarer)} plays at ${v.bid}`;
      sub = v.myTurn ? "Take the skat, or play Hand without it" : "Takes the skat or plays Hand…";
    } else if (v.phase === "declare") {
      big = v.myTurn ? (v.tookSkat ? "Tap two cards to put away" : "Announce your Hand game") : `${name(v.declarer)} chooses the game`;
      // The rules show the declarer the skat they picked up until the game is announced (also after a reload).
      sub = `Bid ${v.bid}${v.myTurn && v.tookSkat && v.skat?.length ? ` · skat: ${v.skat.map(chip).join(" ")}` : ""}`;
    } else if (v.phase === "playing") {
      const g = gameLabel(v.contract, prefs());
      big = v.myTurn ? "Your turn" : `${name(v.turn)} to play`;
      sub = `${v.declarer === v.seat ? "You play" : `${name(v.declarer)} plays`} ${g} · bid ${v.bid}`;
      if (v.open && v.declarer !== v.seat) sub += `<div class="skd-open">Open: ${sortHand(v.open, v.contract.game).map(chip).join(" ")}</div>`;
    }
    return { top, big, sub };
  }

  // ---------- the bid hint (E-068) ----------
  // The basic hint comes from assets/hint.js (the AI's own code, bundled), loaded once the setting is on; the strong
  // view runs the same module in a worker. Both read only this phone's view; nothing is sent to the table.
  let hintMod = null, hintLoading = null, helping = false, helpShown = "";
  let strong = { key: "", state: "idle", progress: 0, options: null, ms: 0, error: "" };
  let worker = null;
  let hintFailed = "", hintTries = 0;
  // Loaded once; a failed import shows in the hint with Retry, which loads it afresh (a new URL, as a browser may keep
  // the failure for the old one). Nothing draws after destroy().
  const hintUrl = () => {
    const u = ctx.assetUrl("hint.js");
    return hintTries++ ? `${u}${u.includes("?") ? "&" : "?"}retry=${hintTries}` : u;
  };
  const loadHint = () =>
    (hintLoading ??= import(hintUrl()).then(
      (m) => {
        hintMod = m;
        if (!gone && view) render();
        return m;
      },
      (e) => {
        hintLoading = null;
        hintFailed = String(e?.message ?? e) || "it could not be loaded";
        if (!gone && view) renderHelp();
        return null;
      },
    ));
  /** The hint is offered to a player in the bidding who hasn't passed, and to the declarer deciding Hand or skat. */
  const canHint = (v) =>
    !!v?.bidHint && v.hand?.length === 10 && v.active?.includes(v.seat) &&
    ((v.phase === "bidding" && !v.bidding?.passed?.includes(v.seat)) || (v.phase === "skat" && v.declarer === v.seat));
  const hintKey = (v) => `${v.handNo}:${[...v.hand].sort().join("")}:${v.active.indexOf(v.seat)}`;
  function stopStrong() {
    worker?.terminate();
    worker = null;
    if (strong.state === "running") strong = { ...strong, state: "idle", progress: 0 };
  }
  function startStrong() {
    const v = view;
    stopStrong();
    const key = hintKey(v);
    strong = { key, state: "running", progress: 0, options: null, ms: 0, error: "" };
    try {
      worker = new Worker(new URL(ctx.assetUrl("hint-worker.js"), location.href), { type: "module" });
    } catch (e) {
      strong = { ...strong, state: "error", error: String(e?.message ?? e) };
      return renderHelp();
    }
    const id = key;
    worker.onmessage = (e) => {
      const m = e.data;
      if (m.id !== strong.key || strong.state !== "running") return;
      // Progress moves only the bar and its words: the block with Stop stays as it is, so a tap on Stop isn't lost.
      if (m.progress !== undefined) return ((strong = { ...strong, progress: m.progress }), showProgress());
      if (m.options) ((strong = { ...strong, state: "done", options: m.options, ms: m.ms, progress: 1 }), worker?.terminate(), (worker = null));
      else if (m.error) ((strong = { ...strong, state: "error", error: m.error }), stopStrong());
      renderHelp();
    };
    worker.onerror = (e) => {
      strong = { ...strong, state: "error", error: e.message || "The strong AI's view could not run here" };
      stopStrong();
      renderHelp();
    };
    // Only this seat's own view goes to the worker: its cards, its position and the bidding.
    const { seat, phase, active, hand, bidding, nextBid, bid, turn, declarer, handNo } = v;
    worker.postMessage({ id, view: { seat, phase, active, hand, bidding, nextBid, bid, turn, declarer, handNo } });
    renderHelp();
  }
  /** "[hJ]" in a hint's text as a small card in the suit's colour. */
  const words = (t) => esc(t).replace(/\[([cshd][789TJQKA])\]/g, (_, c) => chip(c));
  function setHelping(on) {
    helping = on;
    const page = $(".skd-page");
    page.classList.toggle("helping", on);
    $(".skd-help").hidden = !on;
    if (!on) {
      stopStrong();
      page.scrollTo({ top: 0, behavior: "smooth" });
    }
    renderHelp();
    if (BESIDE_BOARD) requestAnimationFrame(() => touchScroll(page)); // (the bar comes and goes with the hint)
    if (on) requestAnimationFrame(() => page.scrollTo({ top: Math.max(0, $(".skd-help").offsetTop - 8), behavior: "smooth" }));
  }
  function strongPart(v) {
    if (strong.key !== hintKey(v) || strong.state === "idle")
      return `<button type="button" class="skd-strong-go" data-h="strong">Strong AI's view</button><p class="skd-help-note">Plays your hand out on 16 possible deals; takes a few seconds.</p>`;
    // Drawn once per run; showProgress() fills in the bar and the percentage.
    if (strong.state === "running")
      return `<div class="skd-strong-run" data-progress="0"><div class="skd-strong-bar"><i></i></div><span class="skd-strong-pct"></span><button type="button" data-h="cancel">Stop</button></div>`;
    if (strong.state === "error") return `<p class="skd-help-note">The strong AI's view could not run on this phone (${esc(strong.error)}).</p><button type="button" class="skd-strong-go" data-h="strong">Try again</button>`;
    const x = hintMod.explainStrong(v, strong.options);
    const bidCol = `at ${x.bid}`;
    const rows = x.games
      .map((g) => `<tr><td>${esc(g.name.replace(", taking the skat", " + skat"))}</td><td>${Math.round(g.chance * 100)} %</td><td>${g.expected === -Infinity ? "–" : g.expected > 0 ? `+${Math.round(g.expected)}` : g.expected < 0 ? `−${Math.round(-g.expected)}` : "0"}</td><td>${g.limit || "–"}</td></tr>`)
      .join("");
    return `<div class="skd-strong-done" data-ms="${strong.ms}">
      <div class="skd-help-big">${x.limit ? `Strong AI: up to ${x.limit}${x.best ? ` · ${esc(x.best)}` : ""}` : "Strong AI: pass"}</div>
      ${x.now ? `<div class="skd-help-now">Now: <b>${esc(x.now)}</b></div>` : ""}
      ${x.none ? `<p>${words(x.none)}</p>` : `<table class="skd-help-table"><tr><th>Game</th><th>Wins</th><th>${bidCol}</th><th>Up to</th></tr>${rows}</table>`}
      <ul class="skd-help-list">${x.games.map((g) => `<li>${words(g.text)}</li>`).join("")}${x.skat ? `<li>${words(x.skat)}</li>` : ""}</ul>
      <p class="skd-help-note">${esc(x.method)} Worked out in ${(strong.ms / 1000).toFixed(1)} s.</p></div>`;
  }
  function showProgress() {
    const run = $(".skd-strong-run");
    if (!run || strong.state !== "running") return;
    const pct = Math.round(strong.progress * 100);
    run.dataset.progress = String(pct);
    run.querySelector(".skd-strong-bar i").style.width = `${pct}%`;
    run.querySelector(".skd-strong-pct").textContent = `The strong AI is thinking… ${pct} %`;
  }
  function renderHelp() {
    const v = view;
    const box = $(".skd-help");
    if (!helping || !v) return;
    let html;
    if (!hintMod && hintFailed) html = `<p class="skd-help-note skd-help-failed">The hint could not be loaded (${esc(hintFailed)}).</p><button type="button" class="skd-strong-go" data-h="retry">Retry</button>`;
    else if (!hintMod) html = `<p class="skd-help-note">Loading the hint…</p>`;
    else {
      const h = hintMod.basicHint(v);
      html = `<div class="skd-help-head"><span class="eyebrow">Bid hint · only you see it</span><button type="button" data-h="close" class="skd-help-close">↑ Hand</button></div>
        <div class="skd-help-basic"><div class="skd-help-sub">Basic</div>
        <div class="skd-help-big">${esc(h.headline)}</div>
        ${h.now ? `<div class="skd-help-now">Now: <b>${esc(h.now)}</b></div>` : ""}
        <ol class="skd-help-list">${h.steps.map((t) => `<li>${words(t)}</li>`).join("")}</ol>
        <div class="skd-help-sub">The other games</div>
        <ul class="skd-help-list">${h.others.map((t) => `<li>${words(t)}</li>`).join("")}</ul></div>
        <div class="skd-help-strong"><div class="skd-help-sub">Strong AI's view</div>${strongPart(v)}</div>`;
    }
    if (html !== helpShown) ((helpShown = html), (box.innerHTML = html));
    showProgress();
  }
  function renderHint(v) {
    const can = canHint(v);
    if (v.bidHint && !hintFailed) loadHint(); // after a failure, only Retry loads it again
    $(".skd-hintbtn").hidden = !can;
    $(".skd-status").classList.toggle("hinting", can);
    $(".skd-hintbtn").classList.toggle("on", helping);
    if (!can && helping) setHelping(false);
    if (strong.key && view && (!can || strong.key !== hintKey(v))) {
      // The hand or the bidding moved on: a strong view still running for the old one stops.
      if (strong.state === "running") stopStrong();
      if (!can || strong.key !== hintKey(v)) strong = { key: "", state: "idle", progress: 0, options: null, ms: 0, error: "" };
    }
    renderHelp();
  }

  // ---------- drawing ----------
  /**
   * The grid for n cards (E-063): 1 to 4 rows, whichever gives the widest card. A row of k cards in a width W needs
   * w + (k − 1)·SHOW·w ≤ W; r rows in a height H need h + (r − 1)·(h + GAP) ≤ H, or, overlapping,
   * h + (r − 1)·ROW_SHOW·h ≤ H, with h = 1.5·w. The first rows take the extra cards (10 in 3 rows: 4, 3, 3).
   */
  function layout(n) {
    const box = $(".skd-hand");
    const W = Math.max(60, box.clientWidth - 8), H = Math.max(90, box.clientHeight - LIFT - 4);
    let best = null;
    for (let rows = 1; rows <= Math.min(4, Math.max(1, n)); rows++) {
      const per = Math.ceil(n / rows);
      const byW = W / (1 + (per - 1) * SHOW);
      const byH = H / (1 + (rows - 1) * ROW_SHOW) / 1.5;
      const w = Math.floor(Math.min(byW, byH, MAX_W));
      if (!best || w > best.w) best = { rows, w };
    }
    const { rows, w } = best;
    const h = Math.round(w * 1.5);
    const rowStep = rows > 1 ? Math.min(h + GAP, (H - h) / (rows - 1)) : 0;
    const base = Math.floor(n / rows), extra = n % rows;
    const at = [];
    for (let r = 0, i = 0; r < rows; r++) {
      const k = base + (r < extra ? 1 : 0);
      const step = k > 1 ? Math.min(w + GAP, (W - w) / (k - 1)) : 0;
      const start = 4 + (W - w - step * (k - 1)) / 2;
      for (let j = 0; j < k; j++, i++) at.push({ left: start + j * step, top: LIFT + r * rowStep, z: i + 1 });
    }
    return { w, h, at };
  }

  function render() {
    const v = view;
    if (!v) return;
    // A new chance to announce: start the choice afresh.
    const key = `${v.handNo}:${v.phase}`;
    if (key !== choiceFor) {
      choiceFor = key;
      if (v.phase !== "declare") ((away = []), (choice = { game: null, ouvert: false, schneider: false, schwarz: false }));
    }
    // The steps above the lowest bid belong to that bid: they start afresh with the next one.
    if (raiseFor !== `${key}:${v.nextBid}`) (raiseFor = `${key}:${v.nextBid}`), (raise = 0);
    const st = status(v);
    $(".skd-top").textContent = st.top;
    $(".skd-big").innerHTML = st.big;
    $(".skd-sub").innerHTML = st.sub;
    $(".skd-status").classList.toggle("go", !!v.myTurn);
    $(".skd-trick").innerHTML = (v.trick ?? []).map((p) => cardFace(p.card, 30, 45, prefs())).join("");
    const acts = actions(v);
    $(".skd-actions").innerHTML = acts;
    $(".skd-actions").classList.toggle("declare", v.phase === "declare" && v.myTurn);
    const playing = v.phase === "playing" && v.myTurn;
    $(".skd-line").classList.toggle("on", playing);

    const game = v.contract?.game ?? (v.phase === "declare" ? choice.game : null);
    const hand = sortHand(v.hand, game);
    const { at: pos, w: cw, h: ch } = layout(hand.length);
    const box = $(".skd-hand");
    const have = new Map([...box.querySelectorAll(".skd-card")].map((el) => [el.dataset.card, el]));
    const face = `${JSON.stringify(look(prefs()))}:${cw}`;
    hand.forEach((c, i) => {
      let el = have.get(c);
      if (el) have.delete(c);
      else {
        el = document.createElement("div");
        el.dataset.card = c;
        box.appendChild(el);
      }
      if (el.dataset.face !== face) ((el.dataset.face = face), (el.innerHTML = cardFace(c, cw, ch, prefs())));
      // Only cards that may be slung carry data-sling; while putting away, a tap marks a card instead.
      if (v.phase === "playing") el.dataset.sling = c;
      else delete el.dataset.sling;
      const ok = playing && v.legal.includes(c);
      const sel = v.phase === "declare" && away.includes(c);
      el.className = `skd-card ${ok ? "ok" : playing ? "no" : ""} ${sel ? "sel" : ""}`;
      el.style.cssText = `left:${pos[i].left}px;top:${pos[i].top}px;width:${cw}px;height:${ch}px;z-index:${pos[i].z}`;
    });
    for (const el of have.values()) el.remove();
    renderHint(v);

    const res = $(".skd-result");
    res.hidden = !(v.last && (v.phase === "result" || v.phase === "over"));
    if (!res.hidden) {
      const e = v.last;
      const rows = [...v.order].sort((a, b) => v.totals[b] - v.totals[a]);
      const head = e.passedIn ? `Hand ${e.no}: passed in` : `Hand ${e.no}: ${name(e.declarer)}, ${gameLabel(e.contract, prefs())}${e.matadors ? `, ${matadorText(e.matadors)}` : ""} — ${e.won ? "won" : "lost"}${e.overbid ? " (overbid)" : ""} ${e.value}`;
      res.innerHTML = `<div class="eyebrow">${v.phase === "over" ? "Final list" : "This hand"}</div><div class="skd-res-head">${head}</div>
        ${(v.skat ?? []).length ? `<div class="skd-skat">Skat: ${v.skat.map(chip).join(" ")}</div>` : ""}
        <table class="skd-table"><tr><th></th><th>Hand</th><th>Total</th></tr>${rows
          .map((s) => `<tr class="${s === v.seat ? "me" : ""}"><td>${name(s)}</td><td>${e.scores[s] > 0 ? `+${e.scores[s]}` : e.scores[s] < 0 ? `−${-e.scores[s]}` : "–"}</td><td>${v.totals[s]}</td></tr>`)
          .join("")}</table>`;
    }
  }

  // The hand changes while a card is under a finger: show it once the card is gone or back.
  function flush() {
    if (!pending || gone) return;
    if (sling.busy()) return void setTimeout(flush, 60);
    view = pending;
    pending = null;
    render();
  }

  let lastSize = "";
  const resized = new ResizeObserver(() => {
    const size = `${$(".skd").clientWidth}x${$(".skd").clientHeight}`;
    if (size === lastSize || !view || sling.busy()) return;
    lastSize = size;
    render();
  });
  resized.observe($(".skd"));

  const off = new AbortController();
  // A tap on a card while putting away marks it (or unmarks it); two are put away.
  let touch = null;
  root.addEventListener("pointerdown", (e) => {
    const el = e.target.closest(".skd-card");
    touch = el ? { el, x: e.clientX, y: e.clientY } : null;
  }, { capture: true, signal: off.signal });
  root.addEventListener("pointerup", (e) => {
    const t = touch;
    touch = null;
    if (!t || !view || view.phase !== "declare" || !view.myTurn || !view.tookSkat) return;
    if (Math.hypot(e.clientX - t.x, e.clientY - t.y) > 10) return;
    const c = t.el.dataset.card;
    if (away.includes(c)) away = away.filter((x) => x !== c);
    else if (away.length < 2) away = [...away, c];
    else away = [away[1], c];
    ctx.vibrate?.(15);
    render();
  }, { capture: true, signal: off.signal });

  root.addEventListener("click", async (e) => {
    const b = e.target.closest("button");
    if (!b || !view) return;
    if (b.dataset.h) {
      if (b.dataset.h === "toggle") return setHelping(!helping);
      if (b.dataset.h === "close") return setHelping(false);
      if (b.dataset.h === "strong") return startStrong();
      if (b.dataset.h === "cancel") return (stopStrong(), renderHelp());
      if (b.dataset.h === "retry") return ((hintFailed = ""), loadHint(), renderHelp());
    }
    if (b.dataset.g) {
      choice = { game: b.dataset.g, ouvert: false, schneider: false, schwarz: false };
      return render();
    }
    if (b.dataset.o) {
      const o = b.dataset.o;
      if (o === "ouvert") choice = { ...choice, ouvert: !choice.ouvert };
      else if (o === "schneider") choice = { ...choice, schneider: !(choice.schneider || choice.schwarz), schwarz: false };
      else choice = { ...choice, schwarz: !choice.schwarz, schneider: !choice.schwarz || choice.schneider };
      return render();
    }
    switch (b.dataset.a) {
      case "up":
        raise++;
        return render();
      case "down":
        raise = Math.max(0, raise - 1);
        return render();
      case "bid":
        return void ctx.send("bid", { value: Number(b.dataset.v) });
      case "hold":
      case "pass":
      case "pickup":
      case "hand":
        return void ctx.send(b.dataset.a);
      case "declare": {
        const payload = { game: choice.game, ouvert: choice.ouvert, schneider: choice.schneider, schwarz: choice.schwarz, ...(view.tookSkat ? { discard: away } : {}) };
        const r = await ctx.send("declare", payload);
        if (r?.ok) away = [];
        return;
      }
    }
  }, { signal: off.signal });

  return {
    update(v, events, i) {
      info = i;
      pending = v;
      if (v.myTurn && !wasMyTurn) {
        ctx.vibrate?.(60);
        // The turn came while reading the hint below the hand: back up to the buttons.
        if (helping) $(".skd-page").scrollTo({ top: 0, behavior: "smooth" });
      }
      wasMyTurn = !!v.myTurn;
      flush();
    },
    destroy() {
      gone = true;
      worker?.terminate();
      off.abort();
      resized.disconnect();
      sling.destroy();
    },
  };
}

