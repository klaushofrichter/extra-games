// Mahjong's phone (E-163, E-166, E-170). Solo: where the deal stands, and Hint, Undo, Reset, New deal and Give up, each
// asked first (the tiles are tapped on the board). Four players: your hidden tiles, your sets and flowers, and only the
// actions that are legal now: Draw, Mahjong! with its faan, Kong; in a claim window Claim (with the tile) and Decline,
// with the time left; Claim takes the one claim there is, or opens the choices (Mahjong, Kong, Pung, Chow) (E-183).
// Drag a tile along the hand to put it elsewhere (the order is kept by the table); push it up past the line, or off the
// top of the phone, to discard it: it comes onto the board at your seat (the platform's sling, as Nebula Express's
// cards). A tap picks a tile, a second tap or Discard discards it (one tap with the setting). The tiles show in the
// table's design. At the start of a hand the tiles arrive in step with the deal on the board (E-194); the phone holds
// its buttons and the hand until the deal is over.
import { esc, noTapAfterDrag, remainingMs, useStyles } from "/shared/board-kit.js";
import { dealElapsed, dealSchedule, dealSig, reducedMotion, revealedAt, shortened } from "/games/mahjong/assets/deal-hk.js";
import { kindName, kindOf, setTileDesign, tileSvg, WIND_CHARS, WIND_NAMES } from "/games/mahjong/assets/tiles.js";
import { BACKGROUNDS, DESIGNS, sideOf, watchLooks } from "/games/mahjong/assets/looks.js";
import { DEFAULT_MUSIC, MAX_VOLUME, pickStyle, RANDOM, restorePayload, STYLES, validMusic } from "/games/mahjong/assets/music-gen.js";

const LAYOUTS = { turtle: "Turtle", pyramid: "Pyramid", fortress: "Fortress", dragon: "Dragon", bridges: "Bridges", pagoda: "Little pagoda" };
const TW = 46, TH = 61; // a tile's picture size; the hand's tiles are drawn larger by CSS (--tw)
/** The hand (E-177, E-178): 15 places in three rows of five, one size for the whole game on a phone. */
const SLOTS = 15, COLS = 5, ROWS = 3, HAND_GAP = 6, HAND_MAX_W = 80, HAND_MIN_W = 40;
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
  /** The order the player gave the hand, until the table's view has it (E-177: no jump back meanwhile). */
  let ordered = null;
  /** The claim window whose choices Claim opened on this phone (E-183): its kind and tile. */
  let opened = null;
  /** The deal being revealed (E-194): its schedule and clock, how many tiles are shown; null when none is. */
  let reveal = null, revealKey = "";

  const looks = watchLooks(ctx, ({ design }) => {
    setTileDesign(design);
    area.style.setProperty("--mj-side", sideOf(design));
    if (view && !drag) render();
  });
  const pick = (cls, label, options, now) =>
    `<label class="mjd-pick"><span>${label}</span><select class="${cls}">${options.map(([id, name]) => `<option value="${id}" ${id === now ? "selected" : ""}>${esc(name)}</option>`).join("")}</select></label>`;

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

  // ---------- the solo game's music (E-189): a style and a volume, kept on the table for the next games ----------
  /** The choice this phone just made, until the table's view has it; and the one the table kept (the game's data). */
  let musicSent = null, musicKept = null, musicRead = false, musicRestored = false;
  const readMusic = () => ctx.store?.get("music").then((x) => ((musicKept = validMusic(x)), (musicRead = true), restoreMusic(), view?.mode === "solo" && !drag && render()), () => {});
  /** A new game starts without music: this phone sends what the table kept, once (E-189: "saved for the board"). */
  function restoreMusic() {
    if (musicRestored || !musicRead || view?.mode !== "solo" || view.over || view.seat !== ctx.seat) return;
    musicRestored = true;
    const p = restorePayload(view.music, musicKept);
    if (p && !musicSent) ctx.send("music", p);
  }
  readMusic();
  const stopMusic = ctx.store?.onChange?.((key, value) => (key === "music" ? ((musicKept = validMusic(value)), view?.mode === "solo" && render()) : key === null ? readMusic() : null));
  const music = () => musicSent ?? validMusic(view?.music) ?? musicKept ?? DEFAULT_MUSIC;
  /**
   * The solo game's choices in one block (E-191): Tiles, Background, Music and Volume as pulldowns (two to a row on a
   * narrow phone, Tiles first), and Highlight free tiles as a switch. No Random on the phone: while the table's choice
   * is Random (chosen in the board's gear), the pulldown shows what is in use, Random's background or the style that
   * plays; picking one there sets that one.
   */
  function soloLooks() {
    const m = music();
    const bg = looks.shown();
    const style = m.style === RANDOM ? (view?.music?.playing ?? pickStyle(RANDOM, view?.deal ?? 1, 0)) : m.style;
    const free = looks.current().highlightFree;
    return `<div class="card mjd-looks"><div class="mjd-picks">
        ${DESIGNS.length > 1 ? pick("mjd-design-pick", "Tiles", DESIGNS.map((d) => [d.id, d.name]), looks.current().design) : ""}
        ${pick("mjd-bg-pick", "Background", BACKGROUNDS.map((b) => [b.id, b.name]), bg)}
        ${pick("mjd-music-pick", "Music", STYLES.map((x) => [x.id, x.name]), style)}
        ${pick("mjd-volume-pick", "Volume", Array.from({ length: MAX_VOLUME + 1 }, (_, k) => [String(k), k === 0 ? "Off" : String(k)]), String(m.volume))}</div>
      <button type="button" class="mjd-free ${free ? "on" : ""}" role="switch" aria-checked="${free}" data-do="highlightFree"><span class="mjd-peek-knob"></span><span><b>Highlight free tiles</b> ${free ? "on" : "off"}</span></button></div>`;
  }
  function setMusic(change) {
    const m = { ...music(), ...change };
    musicSent = m;
    render();
    ctx.send("music", m).then((r) => {
      if (r && !r.ok && !r.replaced) (musicSent = null), render();
    }, () => {});
    // kept on the table, so the next game starts with it (the board sends it then)
    ctx.store?.set("music", m).then((r) => r?.ok && (musicKept = m), () => {});
  }

  // ---------- solo ----------
  function solo() {
    const v = view;
    const s = v.firstAt === null ? 0 : Math.floor((v.lastAt - v.firstAt) / 1000);
    const state = v.over === "won" ? "Cleared!" : v.over === "gaveUp" ? "Given up" : v.stuck ? "No free pair left" : v.noWay !== null ? `Undo ${v.noWay} to get back on a way` : `${v.pairs} ${v.pairs === 1 ? "pair" : "pairs"} free`;
    const share = Math.round((100 * (v.total - v.left)) / Math.max(1, v.total));
    // A tap on this box shows or hides the status on the board (E-185); off at first.
    const on = !!v.showStatus;
    body.innerHTML = `<div class="card mjd-solo mjd-status-toggle ${on ? "on" : ""}" role="button" tabindex="0" aria-pressed="${on}" data-status-toggle><div class="eyebrow">Mahjong solitaire · ${esc(v.layoutName)}</div>
        <div class="display mjd-big">Deal #${v.deal}</div>
        <div class="mjd-progress" aria-label="${share}% cleared"><i style="width:${share}%"></i></div>
        <p class="mjd-line-text">${v.left} of ${v.total} tiles left · ${state}${v.peekMode ? ` · <span class="mjd-peeks">${v.peeks} ${v.peeks === 1 ? "peek" : "peeks"}</span>` : ""}</p>
        <p class="muted">Tap two free tiles that match on the board. A tile is free when nothing lies on it and its left or right side is open.</p>
        <p class="mjd-status-note"><span class="mjd-status-dot"></span>${on ? "Shown on the board · tap here to hide it" : "Not shown on the board · tap here to show it"}</p></div>
      ${v.offWay !== null && v.offWay !== undefined ? offWayNotice(v) : ""}
      <div class="mjd-solo-buttons">
        <button type="button" data-do="hint" ${v.over ? "disabled" : ""}>Hint</button>
        <button type="button" data-do="undo" ${v.canUndo ? "" : "disabled"}>Undo</button>
        <button type="button" data-do="reset" ${v.canUndo ? "" : "disabled"}>Reset</button>
        <button type="button" data-do="deal" ${v.over === "won" ? "disabled" : ""}>New deal…</button>
        <button type="button" data-do="giveUp" class="mjd-quiet" ${v.over ? "disabled" : ""}>Give up</button></div>
      <button type="button" class="mjd-peek ${v.peekMode ? "on" : ""}" role="switch" aria-checked="${!!v.peekMode}" data-do="peek"><span class="mjd-peek-knob"></span><span><b>Peek</b> ${v.peekMode ? "on · drag a stack's top tile aside on the board to see the tile beneath" : "off · turn on to look under a stack's top tile (it counts)"}</span></button>
      <p class="muted mjd-counts">${v.moves} pairs taken · ${v.hints} hints · ${v.undos} undos · ${v.peeks ? `${v.peeks} ${v.peeks === 1 ? "peek" : "peeks"} · ` : ""}${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}</p>
      ${soloLooks()}`;
  }

  /** The deal can no longer be cleared from here (E-186): said on the phone at once, with the way back. */
  function offWayNotice(v) {
    const n = v.offWay;
    const pairs = `${n} ${n === 1 ? "pair" : "pairs"}`;
    const why = v.stuck ? "No free pair is left." : "The tiles left can no longer all be cleared.";
    return `<div class="card mjd-offway" role="alert"><div class="mjd-offway-head">No way through from here</div>
        <p>${why} Undo ${pairs} to get back to where the deal can still be cleared, or start it again.</p>
        <button type="button" class="primary" data-do="undoBack">Undo ${pairs}</button></div>`;
  }

  async function soloAction(what) {
    const v = view;
    let r;
    if (what === "undoBack") return void ctx.send("undo", { steps: v.offWay, v: v.v });
    // Peek on or off (E-188): the table keeps it, so the board knows.
    if (what === "peek") return void ctx.send("peekMode", { on: !v.peekMode });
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
  const canDiscard = () => !reveal && !!view?.me && isMine(view) && view.me.canDiscard;
  /** Why a tile can't be discarded now (shown when one is pushed up anyway). */
  function whyNot() {
    const v = view;
    if (!v?.me || v.phase === "handOver" || v.phase === "over") return "The hand is over";
    if (v.me.claim) return "Claim or decline first";
    if (!isMine(v)) return "Wait for your turn";
    if (v.me.canDraw) return "Draw a tile first";
    return "";
  }

  function status(v) {
    const me = v.me;
    const turnName = esc(v.players[v.turn]?.name ?? "");
    if (v.phase === "over") return "The game is over";
    if (v.phase === "handOver") return v.last?.winner === null ? "A draw: the wall is empty" : v.last?.winner === v.seat ? "Mahjong! You won the hand" : `${esc(v.players[v.last.winner]?.name)} won the hand`;
    if (reveal) return v.dealer === v.seat ? "Dealing… you are the dealer" : "Dealing…";
    if (me.claim && me.claim.pulled && !me.claim.answer) return "Which claim?";
    if (me.claim && !me.claim.answer) return `Claim ${esc(kindName(kindOf(me.claim.tile)))}?`;
    if (me.claim) return "Waiting for the others…";
    if (v.phase === "claim" || v.phase === "rob") return "The others may claim the tile…";
    if (isMine(v)) return me.canDraw ? "Your turn: draw a tile" : "Your turn: discard a tile";
    return `${turnName} is playing`;
  }

  const mini = (kind, hot = false) => `<span class="mjd-mini ${hot ? "hot" : ""}">${tileSvg(kind * 4, 24, 32)}</span>`;
  /** Every claim the window offers this seat, one per answer (a chow per run). */
  const claimChoices = (c) => c.options.flatMap((o) => (o.type === "chow" ? o.runs.map((run) => ({ type: "chow", run })) : [{ type: o.type, faan: o.faan }]));
  const windowKey = (c) => `${c.kind}:${c.tile}:${c.from}`;
  const claimName = (x) => (x.type === "win" ? "Mahjong" : x.type[0].toUpperCase() + x.type.slice(1));
  /**
   * The claim window (E-183, Klaus: "a 'claim' button on the phone while the claim window is open … show the tile that
   * can be claimed"): first **Claim**, with the tile, and **Decline**. One claim possible: Claim makes it. Several:
   * Claim opens them (Mahjong with its faan, Kong, Pung, each Chow with its run), as a pull on the board does. Once a
   * claim is made, the choices stay open so it can be changed until the time is up.
   */
  function claimPanel(v) {
    const c = v.me.claim;
    const a = c.answer;
    const open = c.pulled || opened === windowKey(c) || (a && a.type !== "pass");
    return open ? claimChoicesPanel(v) : claimAsk(v);
  }
  function claimAsk(v) {
    const c = v.me.claim, a = c.answer;
    const k = kindOf(c.tile);
    const choices = claimChoices(c);
    const one = choices.length === 1 ? choices[0] : null;
    const what = one ? (one.type === "win" ? `Mahjong · ${one.faan} faan` : claimName(one)) : `${choices.length} ways`;
    const who = c.kind === "rob" ? `Rob ${esc(v.players[c.from]?.name ?? "")}'s kong?` : `${esc(v.players[c.from]?.name ?? "")} discarded`;
    const note = a ? "You declined. You may still claim until the time is up." : "Claim, or decline to let the game go on at once. Nobody sees whether you could claim.";
    return `<div class="card mjd-claim mjd-claim-ask"><div class="mjd-claim-what"><div class="eyebrow">${who} · ${esc(kindName(k))}</div>
        <div class="mjd-bar"><i></i><span class="mjd-count"></span></div></div>
      <div class="mjd-claim-buttons"><button type="button" class="primary mjd-claim-go" data-claim-go="1" aria-label="Claim ${esc(kindName(k))}">
          <span class="mjd-claim-go-tile" data-claim-tile="${c.tile}">${tileSvg(c.tile, 46, 61)}</span><span class="mjd-claim-go-text">Claim<small>${esc(what)}</small></span></button>
        <button type="button" class="mjd-pass ${a?.type === "pass" ? "on" : ""}" data-pass="1">Decline</button></div>
      <p class="mjd-claim-note muted">${note}</p></div>`;
  }

  function claimChoicesPanel(v) {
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
    // Decline (E-178): the window closes as soon as everyone who may claim has answered.
    b.push(`<button type="button" class="mjd-pass ${on("pass")}" data-pass="1">Decline</button>`);
    const what = c.kind === "rob" ? `Rob ${esc(v.players[c.from]?.name ?? "")}'s kong?` : `${esc(v.players[c.from]?.name ?? "")} discarded`;
    const note = a
      ? `You chose <b>${a.type === "win" ? "Mahjong" : a.type === "pass" ? "to decline" : a.type[0].toUpperCase() + a.type.slice(1)}</b>. You may change it until the time is up.`
      : c.pulled
        ? "You pulled the tile to your seat: which claim?"
        : "Which claim? Or decline to let the game go on at once.";
    return `<div class="card mjd-claim ${(c.pulled || opened === windowKey(c)) && !a ? "pulled" : ""}"><div class="mjd-claim-head"><div class="mjd-claim-tile">${tileSvg(c.tile, 52, 69)}</div>
        <div class="mjd-claim-what"><div class="eyebrow">${what}</div><div class="mjd-claim-name">${esc(kindName(k))}</div>
        <div class="mjd-bar"><i></i><span class="mjd-count"></span></div></div></div>
      <div class="mjd-claim-buttons">${b.join("")}</div><p class="mjd-claim-note muted">${note}</p></div>`;
  }

  function actions(v) {
    const me = v.me;
    if (me.claim && v.phase !== "handOver") return claimPanel(v);
    if (!isMine(v) || reveal) return "";
    const b = [];
    if (me.canDraw) b.push(`<button type="button" class="primary mjd-draw" data-do="draw">Draw a tile</button>`);
    if (me.win) b.push(`<button type="button" class="primary mjd-win" data-do="win">Mahjong! <small>${me.win.faan} faan</small></button>`);
    for (const k of me.kongs) b.push(`<button type="button" data-kong="${k.kind}">Kong ${esc(kindName(k.kind))}</button>`);
    if (me.canDiscard && selected !== null) b.push(`<button type="button" class="${me.win ? "" : "primary"}" data-do="discard">Discard ${esc(kindName(kindOf(selected)))}</button>`);
    return b.length ? `<div class="mjd-actions">${b.join("")}</div>` : "";
  }

  /** The player's places (E-178): a tile or an empty place each, as the table keeps them. */
  const slotsOf = (me) => (Array.isArray(me.slots) && me.slots.length === SLOTS ? me.slots : [...me.hand, ...Array(SLOTS).fill(null)].slice(0, SLOTS));

  /** The hand: every place drawn, empty ones too, so no tile moves when another goes or comes. */
  function hand(v, shown = null) {
    const me = v.me;
    // During the deal (E-194) the first `shown.tiles` tiles in the order of the places; those new since the last
    // drawing arrive.
    let rank = 0;
    const cell = (t, i) => {
      const k = t === null ? -1 : rank++;
      if (t === null || t === leaving || (shown && k >= shown.tiles)) return `<div class="mjd-slot" data-slot="${i}"></div>`;
      const arrive = shown && k >= shown.from ? ` arrive" style="animation-delay:${(k - shown.from) * 45}ms` : "";
      return `<div class="mjd-slot" data-slot="${i}"><button type="button" class="mjd-tile ${t === selected ? "sel" : ""} ${t === me.drawn ? "drawn" : ""}${arrive}" data-tile="${t}" aria-label="${esc(kindName(kindOf(t)))}">${tileSvg(t, TW, TH)}</button></div>`;
    };
    return `<div class="mjd-hand ${canDiscard() ? "can" : ""} ${shown ? "dealing" : ""}">${slotsOf(me).map(cell).join("")}</div>`;
  }

  /**
   * One size for the whole game on this phone (E-178, Klaus: no jumps): from the screen alone, never from what is shown.
   * The hand and its tools sit at the bottom; everything above (the status, a claim panel, buttons, the result) has the
   * rest and scrolls within it when it is long, so nothing in the hand moves or changes size when it comes or goes.
   */
  let geom = null;
  function geometry() {
    const key = `${innerWidth}x${innerHeight}`;
    if (geom?.key === key) return geom;
    const top = area.getBoundingClientRect().top + (document.scrollingElement?.scrollTop ?? 0);
    const A = Math.max(360, innerHeight - top - 8);
    const W = area.clientWidth || innerWidth - 32;
    const fixed = 30 + 56 + 16 + (ROWS - 1) * HAND_GAP; // the line, the tools, padding, the gaps between rows
    const reserve = Math.max(220, A * 0.4); // for the status and a claim panel above
    const w = Math.floor(Math.max(HAND_MIN_W, Math.min(HAND_MAX_W, (W - (COLS - 1) * HAND_GAP) / COLS, ((A - reserve - fixed) / ROWS) * 0.75)));
    return (geom = { key, A, w });
  }

  function hk() {
    const v = view, me = v.me;
    if (!me) return void (body.innerHTML = `<div class="card">You are watching this game.</div>`);
    if (selected !== null && !me.hand.includes(selected)) selected = null;
    const mine = v.players[v.seat];
    const melds = mine.melds.map((m) => `<span class="mjd-meld">${m.tiles.map((t, i) => (m.concealed && (i === 0 || i === 3) ? tileSvg(0, 26, 35, { back: true }) : tileSvg(t, 26, 35))).join("")}</span>`).join("");
    // (the deal, E-194: what has arrived so far)
    const r = reveal ? revealedAt(reveal.sched, v.seat, performance.now() - reveal.t0) : null;
    const shown = r ? { tiles: r.tiles, from: reveal.shown } : null;
    if (r) reveal.shown = r.tiles;
    const bonus = (r ? mine.bonus.slice(0, r.bonus) : mine.bonus).map((t) => tileSvg(t, 22, 29)).join("");
    const waits = me.waits.length && !r ? `<div class="mjd-waits"><span>Waiting for</span>${me.waits.map((w) => `<span class="mjd-wait">${tileSvg(w.kind * 4, 22, 29)}<small>${w.faan === null ? "–" : `${w.faan} faan`}</small></span>`).join("")}</div>` : "";
    const result = v.last && (v.phase === "handOver" || v.phase === "over") ? resultCard(v) : "";
    const g = geometry();
    const claiming = me.claim && v.phase !== "handOver";
    // (a claim panel says what the status would; without the status it fits on a short phone)
    const statusCard = claiming ? "" : `<div class="card mjd-status ${v.myTurn ? "go" : ""}"><div class="eyebrow">${WIND_CHARS[me.wind]} ${WIND_NAMES[me.wind]} wind · ${WIND_NAMES[v.prevailing % 4]} round · ${v.wall} in the wall</div>
        <div class="display mjd-big">${status(v)}</div></div>`;
    const keep = body.querySelector(".mjd-top")?.scrollTop ?? 0;
    body.innerHTML = `<div class="mjd-hk" style="height:${g.A}px;--tw:${g.w}px;--cols:${COLS}"><div class="mjd-top">${statusCard}
      ${actions(v)}
      ${result}
      ${melds || bonus ? `<div class="mjd-open">${melds}<span class="mjd-bonus">${bonus}</span></div>` : ""}
      ${waits}</div>
      <div class="mjd-bottom"><div class="mjd-line ${canDiscard() ? "on" : ""}"><span>↑ Push a tile up past this line to discard it</span></div>
      ${hand(v, shown)}
      <div class="mjd-tools"><button type="button" data-do="sort">Sort</button>${designRow()}<span class="muted">${mine.score.toLocaleString("en-US")} points</span></div></div></div>`;
    const topEl = body.querySelector(".mjd-top");
    if (topEl && !claiming) topEl.scrollTop = keep;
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
    const full = Math.max(1000, (Number(view?.claimSeconds) || Number(info?.settings?.claimSeconds) || 5) * 1000);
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
    const cells = [...body.querySelectorAll(".mjd-hand .mjd-slot")];
    d.cells = cells;
    d.slots = cells.map((el) => el.getBoundingClientRect());
    d.from = cells.indexOf(d.el.closest(".mjd-slot"));
    d.to = d.from;
    d.can = canDiscard();
    d.el.classList.add("lift");
    try {
      d.el.setPointerCapture(d.pid);
    } catch {}
    ctx.vibrate?.(8);
  }
  /** The tile in a place (or null). */
  const tileIn = (cell) => cell?.querySelector(".mjd-tile") ?? null;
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
    // Over the hand: the place under the tile (E-178). An empty one takes it; a tile there changes places with it, and
    // shows it by moving to where the dragged one came from. Nothing else moves.
    let to = d.from;
    if (!above) {
      let best = Infinity;
      d.slots.forEach((r, i) => {
        const dist = Math.hypot(r.left + r.width / 2 - cx, (r.top + r.height / 2 - cy) * 1.2);
        if (dist < best) (best = dist), (to = i);
      });
    }
    if (to !== d.to) {
      const was = tileIn(d.cells[d.to]);
      if (was && was !== d.el) was.style.transform = "";
      d.cells[d.to]?.classList.remove("target");
      d.to = to;
      if (to !== d.from) {
        d.cells[to].classList.add("target");
        const other = tileIn(d.cells[to]);
        if (other) {
          const a = d.slots[to], b = d.slots[d.from];
          other.style.transform = `translate(${b.left - a.left}px, ${b.top - a.top}px)`;
        }
      }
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
    d.cells[d.to]?.classList.remove("target");
    if (e.type === "pointerup" && (d.armed || flick)) return discardOut(d);
    if (e.type === "pointerup" && d.el.classList.contains("blocked")) ctx.toast?.(whyNot() || "You can't discard now");
    if (d.sent) gesture({ id: String(d.id), end: true }, true);
    const moved = e.type === "pointerup" && d.to !== d.from && view?.me;
    const settle = () => {
      drag = null;
      if (moved) {
        const next = [...slotsOf(view.me)];
        [next[d.from], next[d.to]] = [next[d.to], next[d.from]];
        arrange(next);
      }
      render();
    };
    if (moved) return settle();
    d.el.animate([{ transform: d.el.style.transform }, { transform: "none" }], { duration: 180, easing: "ease-out" }).finished.then(settle, settle);
    d.el.style.transform = "";
    for (const c of d.cells) if (tileIn(c)) tileIn(c).style.transform = "";
  }
  /**
   * The player's own places for the hand (the quiet `arrange`, E-170, E-178), at any time, also while others play
   * (E-177). Sent only for the hand the phone shows now; shown at once and kept until the table's view has it.
   */
  const sameTiles = (a, b) => a.length === b.length && [...a].sort((x, y) => x - y).join() === [...b].sort((x, y) => x - y).join();
  function arrange(slots) {
    const tiles = slots.filter((t) => t !== null);
    if (!view?.me || slots.length !== SLOTS || !sameTiles(tiles, view.me.hand)) return;
    view.me.slots = slots;
    view.me.hand = tiles;
    ordered = slots;
    ctx.send("arrange", { slots });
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
    if (!el || drag || reveal || view?.mode !== "hk" || (e.pointerType === "mouse" && e.button !== 0)) return;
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
  // A turned or resized phone: the hand's one size is worked out again.
  addEventListener("resize", () => !drag && render(), { signal: off.signal });

  area.addEventListener("keydown", (e) => {
    if ((e.key === "Enter" || e.key === " ") && e.target.matches?.("[data-status-toggle]") && view?.mode === "solo") {
      e.preventDefault();
      ctx.send("status", { on: !view.showStatus });
    }
  }, { signal: off.signal });
  area.addEventListener("change", (e) => {
    const t = e.target;
    if (t.closest(".mjd-design-pick")) return void looks.choose("design", t.value);
    if (view?.mode !== "solo") return;
    // E-191: the background, the music's style and volume from the phone; a fixed choice, kept on the table.
    if (t.closest(".mjd-bg-pick")) return void looks.choose("background", t.value);
    if (t.closest(".mjd-music-pick")) return setMusic({ style: t.value });
    if (t.closest(".mjd-volume-pick")) return setMusic({ volume: Number(t.value) });
  }, { signal: off.signal });

  root.addEventListener("click", async (e) => {
    if (e.target.closest(".mjd-yes")) return answer(true);
    if (e.target.closest(".mjd-no")) return answer(false);
    if (!view) return;
    if (view.mode === "solo" && e.target.closest("[data-status-toggle]") && !e.target.closest("button, select, input")) {
      // The status on the board, on or off (E-185): the table keeps it, so the board and this phone agree.
      return void ctx.send("status", { on: !view.showStatus });
    }
    const b = e.target.closest("button");
    if (!b || b.disabled) return;
    if (view.mode === "solo" && b.dataset.do === "highlightFree") return void looks.choose("highlightFree", !looks.current().highlightFree);
    if (view.mode === "solo") return b.dataset.do && soloAction(b.dataset.do);
    // (during the deal the hand and the buttons wait, E-194)
    if (reveal) return;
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
    if (b.dataset.claimGo && v.me?.claim) {
      // Claim (E-183): the one claim there is, or the choices.
      const c = v.me.claim, choices = claimChoices(c);
      const x = choices[0];
      if (choices.length === 1) return void ctx.send("claim", { type: x.type, ...(x.type === "chow" ? { run: x.run } : {}), v: v.v });
      opened = windowKey(c);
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
      // Sort is the player's own choice: the tiles in order from the first place on, the gaps after them.
      const sorted = [...v.me.hand].sort((a, c) => kindOf(a) - kindOf(c) || a - c);
      arrange([...sorted, ...Array(SLOTS - sorted.length).fill(null)]);
      return render();
    }
  }, { signal: off.signal });

  // ---------- the deal (E-194, Klaus): the hand revealed in step with its seat's blocks on the board ----------
  function startReveal(v, elapsed) {
    const bonus = Object.fromEntries(v.order.map((s) => [s, v.players[s]?.bonus?.length ?? 0]));
    const short = reducedMotion();
    const full = dealSchedule({ order: v.order, dealer: v.dealer, bonus });
    const sched = short ? shortened(full) : full;
    const t0 = performance.now() - (short ? 0 : elapsed);
    reveal = { sched, t0, sig: dealSig(v), timers: [], shown: 0 };
    const later = (ms, f) => reveal.timers.push(setTimeout(f, Math.max(0, ms - (performance.now() - t0))));
    for (const st of sched.steps) if (st.seat === v.seat && st.kind !== "replace") later(st.land, () => ((pending = true), flush()));
    later(sched.end, () => endReveal());
  }
  function endReveal() {
    if (!reveal) return;
    reveal.timers.forEach(clearTimeout);
    reveal = null;
    if (!gone && view) (pending = true), flush();
  }

  function flush() {
    if (gone || !pending) return;
    // A finger on a tile (dragging or about to): the hand stays as it is until it lets go, so a drag starts and ends on
    // the tiles it began with, whoever is playing meanwhile (E-177).
    if (drag) return void setTimeout(flush, 80);
    pending = false;
    render();
  }

  return {
    update(v, events, i) {
      const had = new Set(view?.me?.hand ?? []);
      view = v;
      info = i;
      looks.info(i);
      if (v.mode === "solo") looks.drawn(v.background);
      if (musicSent && v.music && v.music.style === musicSent.style && v.music.volume === musicSent.volume) musicSent = null;
      restoreMusic();
      if (leaving !== null && !v.me?.hand?.includes(leaving)) leaving = null;
      if (v.mode !== mode) (mode = v.mode), (selected = null);
      // The deal (E-194): once per hand, when first seen within a moment of its start (timed from the rules' deal
      // timer, as the board); the game moving on ends it at once.
      if (reveal && (v.mode !== "hk" || dealSig(v) !== reveal.sig)) reveal.timers.forEach(clearTimeout), (reveal = null);
      const dealKey = v.mode === "hk" ? `${v.handNo}|${v.dealer}|${v.dice}` : "";
      if (!reveal && v.mode === "hk" && v.me && dealKey !== revealKey) {
        revealKey = dealKey;
        const elapsed = dealElapsed(v, remainingMs(i, "deal"));
        if (elapsed !== null) startReveal(v, elapsed);
      }
      if (v.mode === "hk" && v.me && (events ?? []).some((e) => e.name === "draw" && e.data?.seat === v.seat)) {
        const fresh = v.me.hand.filter((t) => !had.has(t));
        if (had.size && fresh.length === 1) entering = fresh[0];
      }
      if (v.myTurn && !wasTurn) ctx.vibrate?.(60);
      wasTurn = !!v.myTurn;
      // The player's own order until the table's view has it: an update sent before the table heard of it keeps it.
      if (ordered && v.me) {
        const tiles = ordered.filter((t) => t !== null);
        if (!sameTiles(tiles, v.me.hand) || JSON.stringify(ordered) === JSON.stringify(v.me.slots)) ordered = null;
        else (v.me.slots = ordered), (v.me.hand = tiles);
      }
      pending = true;
      flush();
    },
    destroy() {
      gone = true;
      reveal?.timers.forEach(clearTimeout);
      off.abort();
      clearTimeout(timer);
      cancelAnimationFrame(raf);
      looks.destroy();
      stopMusic?.();
      asking?.(null);
    },
  };
}
