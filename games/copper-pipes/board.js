// Copper Pipes board (E-088, E-089): a dark riveted iron plate with baroque brass ornament (Higgsfield art), the hex
// board on it in a brass rim, the Boiler in the middle with its pressure gauge, and an inlet valve wheel in every
// player's colour on the rim. Fittings are SVG: copper pipes with highlights on brass plates, crossing pipes as
// bridges. A placed fitting turns into place with a clank; then every front it moves travels along its pipes as a
// glowing puff of steam in its player's colour, and vents with a whistle, bursts, or is sealed in the Boiler (the
// gauge swings). The board's geometry stays as the table sees it (each inlet sits by its player); words turn to the
// board's front. Reduced motion (the browser's setting) shortens every animation to a moment.
import { esc, playerColor, remainingMs, seatPlates, useStyles } from "/shared/board-kit.js";
import { BOILER, CELLS, cellXY, dropTurn, fittingSVG, GAUGE, gaugeXY, hexPoints, inletXY, matchingFor, portXY, RANK, RANK_TEAMS, routePath, STATUS, STATUS_STARTER, VALVE, winnersText, drawSteps } from "/games/copper-pipes/assets/geometry.js";
import { cue, hiss, loadSounds } from "/games/copper-pipes/assets/sounds.js";
import { copperPattern, DEFS as INSTR_DEFS, feedSVG, joinFor, labelStep, leaders, LEVER, leverSVG, leverY, linkScalesSVG, linkThermoSVG, pileStart, rowsOf, scaleFor, scalesLayout, scalesSVG, thermoLayout, thermoSVG, UNION } from "/games/copper-pipes/assets/instruments.js";

const CX = 960, CY = 540, R = 52;
const ENDS = { vented: "vented", burst: "burst", sealed: "in the Boiler", running: "" };
const NS = "http://www.w3.org/2000/svg";
/**
 * The pressure gauge's art (E-095, E-102): the dial and its riveted brass bezel are a picture made with Higgsfield
 * (assets/gauge.webp, no needle); the needle is SVG on top so it can turn (-135° empty to 135° time up). Over the dial,
 * under the needle, a red heat tint, strongest at the rim, rises in the last 2 s, with a red halo round the bezel (E-105). The mount, a
 * short brass pipe from the plate's right end into the gauge, is SVG under it, drawn in the plate's frame.
 */
const gaugeSVG = (asset) => `<svg class="cp-g-mount" aria-hidden="true"><path class="cp-g-pipe-under"/><path class="cp-g-pipe"/><path class="cp-g-pipe-hi"/><rect class="cp-g-flange" width="7" height="22" rx="2"/></svg>
  <svg class="cp-g-face" viewBox="-50 -50 100 100"><defs><radialGradient id="cp-g-hot"><stop offset="0" stop-color="#ff7a2a" stop-opacity=".18"/><stop offset=".62" stop-color="#ff5a1f" stop-opacity=".42"/><stop offset=".86" stop-color="#ff2a0a" stop-opacity=".9"/><stop offset="1" stop-color="#ff2a0a" stop-opacity="0"/></radialGradient></defs>
  <g class="cp-g-body"><image href="${asset("gauge.webp")}" x="-50" y="-50" width="100" height="100"/><circle r="50" class="cp-g-heat"/>
  <g class="cp-g-needle"><path d="M-2.6 7 L0 -33 L2.6 7 Z" fill="#8f1610" stroke="#3a0804" stroke-width="1"/><circle r="5.5" fill="#6d4517" stroke="#2a1a08" stroke-width="1.2"/></g></g>
  <g class="cp-g-shards">${Array.from({ length: 8 }, (_, i) => { const a = (i * Math.PI) / 4; return `<path d="M0 -6 L5 0 L0 6 L-4 0 Z" fill="#b88638" style="--dx:${(70 * Math.cos(a)).toFixed(0)}px;--dy:${(70 * Math.sin(a)).toFixed(0)}px"/>`; }).join("")}</g>
</svg>`;
/** How long a player may think before the pressure gauge shows (E-095), and when it starts to shake. */
const GAUGE_AFTER_MS = 2000, GAUGE_SHAKE_MS = 2000, PING_MS = 3000;
/**
 * Every sound's gain, in one place (E-105): the burst is the loudest sound of the game (its peak about -12 dBFS after
 * the platform's own 0.5), the Boiler's seal and the end's jingle about 5 dB below it, everything else lower still.
 * The files' own peaks and loudness are in tests/copper-pipes-sounds.test.ts, which checks this order.
 * `steam` is the most it gets (a long run); `hiss` is where the rising hiss ends, at the burst.
 */
export const GAINS = {
  burst: 0.9, // a pipe burst (two fronts meet)
  gaugeBurst: 0.9, // the pressure gauge bursts at the time limit
  seal: 0.35, // a front sealed in the Boiler
  end: 0.45, // the end's jingle
  vent: 0.4, // a front vents at the rim
  steam: 0.4, // steam through the pipes
  hiss: 0.45, // the gauge's rising hiss, at its loudest
  ping: 0.4, // the gauge's bell when 3 s are left (E-109, E-116)
  place: 0.3, // a fitting set down
  turn: 0.2, // the clicks of a fitting turning into place
  chime: 0.25, // the light show's chime on the player drawn
  tick: 0.15, // the light show's ticks
  plateTap: 0.2, // a plate tapped to pick who starts
};
/** How much longer an AI player seems to think, once the board has shown everything: 0.35 to 1.05 s, different from move
 * to move (E-102, E-104, E-106). It comes from the move number and the seat, not from a random draw, so every board and a
 * replay wait the same; the spread is what makes it look like thinking. */
export const aiThinkMs = (moveNo, seat) => {
  let h = (Math.imul((moveNo | 0) + 1, 2654435761) ^ Math.imul((seat | 0) + 7, 40503)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
  h = (h ^ (h >>> 13)) >>> 0;
  return 350 + (h % 701);
};

export function mount(root, ctx) {
  useStyles("/games/copper-pipes/board.css");
  const asset = (p) => ctx.assetUrl?.(p) ?? `/games/copper-pipes/assets/${p}`;
  loadSounds(asset);
  root.innerHTML = `<div class="cp-root" data-copper-pipes style="--plate:url('${asset("plate.webp")}')">
    <svg class="cp-svg" viewBox="0 0 1920 1080" aria-hidden="true">
      <defs>
        <pattern id="cp-brass" patternUnits="userSpaceOnUse" width="128" height="128"><image href="${asset("brass.webp")}" width="128" height="128"/></pattern>
        <linearGradient id="cp-rim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3d28b"/><stop offset=".45" stop-color="#a8752f"/><stop offset=".7" stop-color="#e6b864"/><stop offset="1" stop-color="#6d4517"/></linearGradient>
        <radialGradient id="cp-puff"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".35" stop-color="currentColor"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></radialGradient>
      </defs>
      <g transform="translate(${CX} ${CY})">
        <polygon class="cp-rim" points="${hexPoints(R * 8.2)}" transform="rotate(30)"/>
        <polygon class="cp-bed" points="${hexPoints(R * 7.95)}" transform="rotate(30)"/>
        <g class="cp-grid"></g>
        <g class="cp-tiles"></g>
        <g class="cp-trails"></g>
        <g class="cp-win"></g>
        <g class="cp-boiler"></g>
        <g class="cp-inlets"></g>
        <g class="cp-fronts"></g>
        <g class="cp-fx"></g>
      </g>
    </svg>
    <svg class="cp-instr-svg" viewBox="0 0 1920 1080" aria-hidden="true"><defs>${INSTR_DEFS}${copperPattern(asset("copper.webp"))}</defs><g class="cpi" hidden></g></svg>
    <div class="cp-status"><b class="cp-what"></b><span class="cp-how"></span><span class="cp-notice" hidden></span><span class="cp-util" hidden></span><button type="button" class="cp-start" hidden>Start</button></div>
    <div class="cp-rank" hidden><b>Ranking</b><ol></ol></div>
    <div class="cp-gauge" hidden aria-hidden="true">${gaugeSVG(asset)}</div></div>`;
  const box = root.querySelector(".cp-root");
  // The brass plate for the platform's end-of-game buttons, which sit outside the game's root (E-097; board.css).
  document.body.style.setProperty("--cp-button", `url('${asset("button.webp")}')`);
  const $ = (s) => root.querySelector(s);
  let view = null, info = null, gone = false, endPlayed = false, playing = false;
  let anims = 0; // animations running (whenIdle waits for them)
  const hidden = new Set(); // seats whose front is travelling: drawn by the animation, not the fronts layer
  const queue = []; // moves waiting to be shown, one after another
  // Everything the board does later goes through these two, so that destroy() can cancel it (E-226): the platform empties
  // the root right after, and a step that ran then would look for elements that are gone.
  const timers = new Set(), frames = new Set();
  function later(fn, ms) {
    if (gone) return;
    const id = setTimeout(() => {
      timers.delete(id);
      fn();
    }, ms);
    timers.add(id);
  }
  function nextFrame(fn) {
    if (gone) return 0;
    const id = requestAnimationFrame((now) => {
      frames.delete(id);
      fn(now);
    });
    frames.add(id);
    return id;
  }
  /** A pause in an animation; when the board goes, the rest of the animation never runs. */
  const wait = (ms) => new Promise((r) => later(r, ms));
  const idlers = new Set(); // whenIdle promises still open: destroy() answers them
  const reduced = () => !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const color = (seat) => playerColor(info, seat);

  // The grid and the Boiler: drawn once the view says whether the Boiler is on; without it (E-094) the middle is a
  // cell like any other.
  let gridFor = null;
  function renderGrid() {
    const boiler = view.boiler !== false;
    if (gridFor === boiler) return;
    gridFor = boiler;
    let grid = "";
    CELLS.forEach((_, c) => {
      if (c === BOILER && boiler) return;
      const [x, y] = cellXY(c, R);
      grid += `<polygon class="cp-cell" points="${hexPoints(R * 0.96, x, y)}"/>`;
    });
    $(".cp-grid").innerHTML = grid;
    $(".cp-boiler").innerHTML = boiler
      ? `<circle class="cp-heat" r="${(R * 1.02).toFixed(1)}"/><image href="${asset("boiler.webp")}" x="${-R}" y="${-R}" width="${2 * R}" height="${2 * R}"/>
    <g class="cp-needle"><path d="M-2.4 4 L0 ${(-R * 0.36).toFixed(1)} L2.4 4 Z"/><circle r="3.6"/></g><g class="cp-lamps"></g>`
      : "";
  }

  /** Where a front stands: the middle of the side of the cell it faces. */
  function frontXY(f) {
    const [x, y] = cellXY(f.cell, R), [px, py] = portXY(f.side, R);
    return [x + px, y + py];
  }

  // ---------- drawing the view ----------
  let tilesKey = "";
  function renderTiles(fresh = -1) {
    const key = view.board.map((p) => (p ? `${p.id}.${p.rot}` : "")).join(",");
    if (key === tilesKey && fresh < 0) return;
    tilesKey = key;
    let s = "";
    view.board.forEach((p, c) => {
      if (!p) return;
      const [x, y] = cellXY(c, R);
      // A new fitting turns into place from where it started on the phone (unturned), the short way, dropping in.
      // data-fit: the fitting and its turn, as placed (public: the board shows it), for the browser check (E-113).
      s += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})" data-cell="${c}" data-seat="${p.seat}" data-fit="${p.id}.${p.rot}"><g class="${c === fresh ? "cp-drop" : ""}" style="--turn:${60 * dropTurn(p.rot)}deg">${fittingSVG(matchingFor(p.id, p.rot), R, { fill: "url(#cp-brass)" })}</g></g>`;
    });
    $(".cp-tiles").innerHTML = s;
  }

  function renderTrails(skip = new Map()) {
    // Each front's pipe so far as one glowing path in its colour (a moving front's newest pipes come with its puff).
    let s = "";
    for (const seat of view.order) {
      const t = view.fronts[seat].trail;
      const n = t.length - (skip.get(seat) ?? 0);
      if (n > 0) s += `<path class="cp-trail" d="${routePath(t.slice(0, n), R)}" style="--c:${color(seat)}"/>`;
    }
    $(".cp-trails").innerHTML = s;
  }

  function renderInlets() {
    let s = "";
    for (const seat of view.order) {
      const f = view.fronts[seat];
      const first = f.trail[0];
      const cell = first ? first[0] : f.cell, side = first ? first[1] : f.side;
      const [vx, vy] = inletXY(cell, side, R);
      const turn = view.phase === "playing" && view.turn === seat;
      const r = VALVE.r, k = r * 0.74, d = r * 0.53;
      s += `<g transform="translate(${vx.toFixed(1)} ${vy.toFixed(1)})"><g class="cp-valve${turn ? " turn" : ""}" style="--c:${color(seat)}">
        <circle r="${r}" class="cp-valve-ring"/><path d="M${-k} 0H${k}M0 ${-k}V${k}M${-d} ${-d}L${d} ${d}M${-d} ${d}L${d} ${-d}"/><circle r="${(r * 0.32).toFixed(1)}" class="cp-valve-hub"/></g></g>`;
    }
    $(".cp-inlets").innerHTML = s;
  }

  function renderFronts() {
    let s = "";
    for (const seat of view.order) {
      if (hidden.has(seat)) continue;
      const f = view.fronts[seat];
      const [x, y] = frontXY(f);
      const turn = view.phase === "playing" && view.turn === seat;
      if (f.status === "running") s += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><g class="cp-front${turn ? " turn" : ""}" style="--c:${color(seat)};color:${color(seat)}"><circle r="24" class="cp-halo" fill="url(#cp-puff)"/><circle r="10" class="cp-core"/></g></g>`;
      else if (f.status === "vented" || f.status === "burst") s += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})" class="cp-out ${f.status}" style="--c:${color(seat)}"><circle r="9"/><path d="M-5 -5L5 5M-5 5L5 -5"/></g>`;
    }
    $(".cp-fronts").innerHTML = s;
    if (view.boiler === false) return;
    // Sealed fronts: lamps round the gauge in their colours.
    const sealed = view.order.filter((x) => view.fronts[x].status === "sealed" && !hidden.has(x));
    $(".cp-lamps").innerHTML = sealed
      .map((seat, i) => {
        const a = (i / Math.max(1, sealed.length)) * Math.PI * 2 + Math.PI / 2;
        return `<circle class="cp-lamp" cx="${(Math.cos(a) * R * 0.52).toFixed(1)}" cy="${(Math.sin(a) * R * 0.52).toFixed(1)}" r="6" style="--c:${color(seat)}"/>`;
      })
      .join("");
    // The gauge: the pressure is the share of the board laid, and more for every front in the Boiler.
    const laid = view.board.filter(Boolean).length;
    const p = Math.min(1, laid / 60 + sealed.length * 0.05);
    $(".cp-needle").style.transform = `rotate(${(-135 + 270 * p).toFixed(1)}deg)`;
  }

  /** The time per turn, in the status line (E-120, Klaus): "no time limit" or "30 seconds timeout". */
  function timeText(ms) {
    return ms > 0 ? `${Math.round(ms / 1000)} seconds timeout` : "no time limit";
  }

  function renderStatus() {
    const v = view;
    const name = (x) => esc(v.names[x] ?? "?");
    const starter = v.phase === "starter";
    const t = v.phase === "over" ? winnersText(v.winners.map(name)) : starter ? "Who starts?" : drawing || v.phase === "drawing" ? "Drawing who starts…" : `${name(v.turn)} places a fitting`;
    $(".cp-what").innerHTML = t;
    // Without the Boiler (E-094) nothing on the board speaks of it.
    const how = v.mode === "survival" ? "last front running wins" : v.boiler === false ? "longest pipe wins" : "longest pipe wins · the Boiler doubles it";
    // Who starts (E-098): the pick or Random, how to change it, and Start (on a board that may act for the table).
    const pick = v.starter?.pick;
    const control = !!info?.boardControl;
    $(".cp-how").innerHTML = starter
      ? `${pick != null ? `<b>${name(pick)}</b> starts` : "<b>Random draw</b>"} · ${control ? (pick != null ? "tap the plate again for Random, or another player's" : "or tap a player's plate to choose") : "chosen on the table's board"}`
      : esc(`${v.pile} ${v.pile === 1 ? "fitting" : "fittings"} in the pile · ${how}${v.teams ? " · teams" : ""} · ${timeText(v.turnMs)}`);
    $(".cp-start").hidden = !starter || !control;
    $(".cp-start").textContent = pick != null ? `Start with ${v.names[pick] ?? "?"}` : "Start: draw who starts";
    $(".cp-status").classList.toggle("starter", starter);
    // The plates take taps only now, on a board that may act (the platform's plates take none otherwise).
    box.classList.toggle("cp-choosing", starter && control);
    // At the end, how much of the laid pipe the steam used (E-111).
    const util = v.phase === "over" && typeof v.utilization === "number" ? `Utilization ${v.utilization.toFixed(1)}%` : "";
    $(".cp-util").hidden = !util;
    $(".cp-util").textContent = util;
    // Teams ticked with 2, 3, 5 or 7 players: said for the whole game (E-092).
    $(".cp-notice").hidden = !v.notice;
    $(".cp-notice").textContent = v.notice ? `${v.notice}.` : "";
    // Beside the board, as its reader sees it: placed and turned for the board's facing (E-091).
    const r = info?.rotation ?? 0;
    const S = starter ? STATUS_STARTER : STATUS;
    const [x, y] = S.at[r] ?? S.at[0];
    const el = $(".cp-status");
    el.dataset.facing = String(r);
    el.style.cssText = `left:${x}px;top:${y}px;width:${S.w}px;max-height:${S.h}px;transform:translate(-50%, -50%) rotate(${r}deg)`;
  }

  // ---------- who starts (E-098) ----------
  // A tap on a plate picks that player (the board fires the seat's pick timer early, so it is a step of the table's,
  // not a move of anybody's), a second tap goes back to Random; Start fires the start timer. Only while the table chooses
  // and on a board that may act for the table.
  box.addEventListener("click", (e) => {
    if (view?.phase !== "starter" || !info?.boardControl) return;
    if (e.target.closest(".cp-start")) return void ctx.skipTimer?.("start");
    const plate = e.target.closest(".kit-plates > .kit-plate");
    if (!plate) return;
    const p = seated()[[...box.querySelectorAll(".kit-plates > .kit-plate")].indexOf(plate)];
    if (p) {
      cue(info, "rotate", { volume: GAINS.plateTap });
      ctx.skipTimer?.(`pick${p.seat}`);
    }
  });

  let drawing = false, drawShown = "";
  async function showDraw(dr) {
    const key = `${dr.seed}:${dr.seat}`;
    if (drawShown === key) return;
    drawShown = key;
    drawing = true;
    anims++;
    try {
      renderStatus();
      const steps = dr.random ? drawSteps(dr, view.order) : [{ seat: dr.seat, at: 0, final: true }];
      const t0 = performance.now();
      const fast = reduced();
      for (const st of fast ? steps.slice(-1) : steps) {
        const wait_ = st.at - (performance.now() - t0);
        if (wait_ > 0) await wait(wait_);
        for (const p of box.querySelectorAll(".kit-plates > .kit-plate.cp-lit")) p.classList.remove("cp-lit", "cp-chosen");
        const plate = plateOf(st.seat);
        plate?.classList.add("cp-lit");
        box.dataset.lit = String(st.seat);
        if (st.final) {
          plate?.classList.add("cp-chosen");
          cue(info, "seal", { volume: GAINS.chime });
        } else cue(info, "rotate", { volume: GAINS.tick });
      }
      await wait(fast ? 0 : 900);
    } finally {
      drawing = false;
      anims--;
      for (const p of box.querySelectorAll(".kit-plates > .kit-plate.cp-lit")) p.classList.remove("cp-lit");
      draw(); // the plate on turn lights up now (it waited for the show)
    }
  }

  // The ranking at the end (E-094): below the status box, left of the hex board; names and points only (in Last front
  // running, how long each front lasted). Shared places share a number. Shown once the last move has played.
  function renderRank() {
    const box = $(".cp-rank");
    const v = view;
    const show = v.phase === "over" && v.winners.length > 0 && !playing && !queue.length;
    box.hidden = !show;
    if (!show) return;
    const survival = v.mode === "survival" && v.order.length > 1;
    // Sides: a player, or with teams both partners together.
    const sides = [];
    for (const x of v.order) {
      const key = v.teams ? `t${v.team[x]}` : `s${x}`;
      let side = sides.find((s) => s.key === key);
      if (!side) sides.push((side = { key, seats: [] }));
      side.seats.push(x);
    }
    const lasted = (side) => Math.max(...side.seats.map((x) => v.fronts[x].outAt ?? Infinity));
    const won = (side) => side.seats.some((x) => v.winners.includes(x));
    const key = (side) => (survival ? [won(side) ? 1 : 0, lasted(side)] : [v.sideScores[side.seats[0]], 0]);
    sides.sort((a, b) => key(b)[0] - key(a)[0] || key(b)[1] - key(a)[1]);
    let place = 0;
    const rows = sides.map((side, i) => {
      const k = key(side), prev = i ? key(sides[i - 1]) : null;
      if (!prev || prev[0] !== k[0] || prev[1] !== k[1]) place = i + 1;
      // With teams (E-110): the team's letter, then both partners on one line, each name cut with an ellipsis only if
      // it truly does not fit.
      const names = v.teams
        ? `${v.teamMark?.[side.seats[0]] ? `<b class="cp-team">${v.teamMark[side.seats[0]]}</b>` : ""}${side.seats.map((x) => `<span class="cp-nm"><i class="cp-dot" style="--c:${color(x)}"></i>${esc(v.names[x] ?? "?")}</span>`).join('<span class="cp-amp">&amp;</span>')}`
        : side.seats.map((x) => `<i class="cp-dot" style="--c:${color(x)}"></i>${esc(v.names[x] ?? "?")}`).join(" & ");
      const out = lasted(side);
      const pts = survival ? (out === Infinity ? "running" : `out at ${out}`) : `${v.sideScores[side.seats[0]]}`;
      return `<li class="${won(side) ? "won" : ""}"><span class="cp-place">${place}.</span><span class="cp-who">${names}</span><span class="cp-pts">${pts}</span></li>`;
    });
    box.querySelector("b").textContent = survival ? "Ranking · lasted" : v.teams ? "Ranking · team points" : "Ranking · points";
    const r = info?.rotation ?? 0;
    // With teams (at most four lines of two names) further south on the west side, where it is wider (E-110).
    const K = v.teams && (r === 0 || r === 180) ? RANK_TEAMS : RANK;
    const [x, y] = K.at[r] ?? K.at[0];
    box.classList.toggle("teams", !!v.teams);
    box.style.cssText = `left:${x}px;top:${y}px;width:${K.w}px;max-height:${K.h}px;transform:translate(-50%, -50%) rotate(${r}deg)`;
    // Placed before its lines are filled, so that they are measured at the box's width.
    const html = rows.join("") + `|${K.w}`;
    if (box.dataset.html !== html) {
      box.dataset.html = html;
      box.querySelector("ol").innerHTML = rows.join("");
      // A team line that does not fit at 16 px is set a little smaller, down to 13 px, before a name is cut (E-110):
      // fonts differ from screen to screen.
      if (v.teams)
        for (const li of box.querySelectorAll("li")) {
          const cut = () => [...li.querySelectorAll(".cp-nm")].some((e) => e.scrollWidth > e.clientWidth + 0.5);
          for (let px = 16; px > 13 && cut(); px -= 0.5) li.style.fontSize = `${px - 0.5}px`;
        }
    }
  }

  // The pressure gauge (E-095): only with a time per turn. Beside the plate of the player on turn, it fades in once they
  // have thought for 2 s (by the platform's turn timer, info.timers.turn); the needle shows the time used, it shakes in
  // the last second and bursts when the time is up. The browser's clock only draws it between the table's messages.
  let gaugeKey = "", gaugeBurst = "", gaugeFrame = 0;
  /** The seated players in the order of the platform's plates (seatPlates draws one per seated player). */
  const seated = () => (info?.players ?? []).filter((p) => p.seat !== null && info.seatPositions?.[p.seat]);
  function plateOf(seat) {
    const i = seated().findIndex((p) => p.seat === seat);
    return i < 0 ? null : box.querySelectorAll(".kit-plates > .kit-plate")[i] ?? null;
  }
  /** The gauge bursts: a copy of it flies apart where it stood (so the next turn's gauge starts afresh), with the burst's bang. */
  function burstGauge(g) {
    const copy = g.cloneNode(true);
    copy.classList.remove("shake", "shown", "cp-gauge");
    copy.classList.add("cp-gauge", "burst");
    copy.hidden = false;
    box.appendChild(copy);
    later(() => copy.remove(), 1000);
    g.hidden = true;
    g.classList.remove("shown", "shake");
    stopHiss?.();
    stopHiss = null;
    cue(info, "burst", { volume: GAINS.gaugeBurst });
  }
  let hissFor = "", stopHiss = null, pingFor = "";
  /** The mount: a brass pipe from the plate's right end (in the plate's frame) into the gauge, `up` px above its middle. */
  let mountedFor = "";
  function mountGauge(g, up) {
    const k = `${up}`;
    if (mountedFor === k) return;
    mountedFor = k;
    const r = GAUGE.r, x0 = -(GAUGE.gap + r) + 1, y0 = up - 6; // the plate's edge, a little above its middle
    const d = `M${x0} ${y0} C${x0 + GAUGE.gap * 0.9} ${y0} ${-r * 0.9} ${y0 * 0.35} ${-r * 0.55} 0`;
    for (const c of ["cp-g-pipe-under", "cp-g-pipe", "cp-g-pipe-hi"]) g.querySelector(`.${c}`).setAttribute("d", d);
    const f = g.querySelector(".cp-g-flange");
    f.setAttribute("x", String(x0 - 3));
    f.setAttribute("y", String(y0 - 11));
  }
  function tickGauge() {
    gaugeFrame = 0;
    const g = $(".cp-gauge");
    const v = view;
    const on = v.turnMs > 0 && v.phase === "playing";
    const key = `${v.moveNo}:${v.turn}`;
    if (key !== gaugeKey) {
      gaugeKey = key;
      g.classList.remove("shown", "shake");
      g.hidden = true;
      // A placement before the burst ends the hiss.
      if (hissFor && hissFor !== key) {
        stopHiss?.();
        stopHiss = null;
        hissFor = "";
      }
    }
    const left = on ? remainingMs(info, "turn") : null;
    const plate = on ? plateOf(v.turn) : null;
    const at = info?.seatPositions?.[v.turn];
    if (left === null || !plate || !at) {
      g.hidden = true;
      if (on) gaugeFrame = nextFrame(tickGauge);
      return;
    }
    const used = Math.min(1, Math.max(0, 1 - left / v.turnMs));
    const thought = v.turnMs - left;
    // Placed and turned with the plate, to the right of it as the plate reads.
    const [x, y, up] = gaugeXY(at, plate.offsetWidth);
    g.style.cssText = `left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;width:${2 * GAUGE.r}px;height:${2 * GAUGE.r}px;transform:translate(-50%, -50%) rotate(${at.rot}deg);--c:${color(v.turn)}`;
    mountGauge(g, up);
    g.dataset.seat = String(v.turn);
    g.querySelector(".cp-g-needle").setAttribute("transform", `rotate(${(-135 + 270 * used).toFixed(1)})`);
    if (thought > GAUGE_AFTER_MS && left > 0 && gaugeBurst !== key && !playing && !drawing && !queue.length) {
      g.hidden = false;
      g.classList.add("shown");
    }
    // The last 2 s: it heats up and shakes, and a hiss rises to the burst (E-102).
    // A small bell as an early warning when 3 s are left (E-116), once per turn's countdown; the heat-up follows at 2 s.
    if (!g.hidden && left <= PING_MS && left > 0 && pingFor !== key) (pingFor = key), cue(info, "ping", { volume: GAINS.ping });
    const hot = !g.hidden && left <= GAUGE_SHAKE_MS && left > 0;
    g.classList.toggle("shake", hot);
    if (hot && hissFor !== key) {
      hissFor = key;
      stopHiss?.();
      stopHiss = hiss(info, left, GAINS.hiss);
    }
    if (!hot && hissFor === key && left > 0) {
      stopHiss?.();
      stopHiss = null;
      hissFor = "";
    }
    if (!g.hidden && left <= 0 && gaugeBurst !== key) {
      gaugeBurst = key;
      burstGauge(g);
    }
    gaugeFrame = nextFrame(tickGauge);
  }
  function gauge() {
    if (!gaugeFrame && view?.turnMs > 0) gaugeFrame = nextFrame(tickGauge);
    if (!(view?.turnMs > 0)) $(".cp-gauge").hidden = true;
  }

  // Each plate carries one badge (games-service's badge convention, D-235): Winner at the end; while the game runs,
  // the front's state: steam puffing while it runs, a quiet Vented, Burst or Boiler once it is out (E-090).
  const ICON = {
    run: `<svg viewBox="0 0 24 24" aria-hidden="true"><g class="cp-steam-icon"><circle cx="7" cy="16" r="4"/><circle cx="13" cy="11" r="5"/><circle cx="18" cy="16" r="3.5"/></g></svg>`,
    vented: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h10a3 3 0 1 0-3-3M3 14h14a3 3 0 1 1-3 3M3 19h6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>`,
    burst: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l2.4 6.2L21 7l-4.3 5 4.3 5-6.6-1.2L12 22l-2.4-6.2L3 17l4.3-5L3 7l6.6 1.2z" fill="currentColor"/></svg>`,
    sealed: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13" r="8" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M12 13l4-4M10 3h4" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>`,
    won: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v3a6 6 0 0 1-12 0zM10 13h4v3h3v3H7v-3h3z" fill="#1b1407"/></svg>`,
  };
  const WORD = { vented: "Vented", burst: "Burst", sealed: "Boiler" };
  function badge(seat) {
    const v = view, f = v.fronts[seat];
    // With teams, both partners' badges carry their team's mark, A to D, before the front's state (E-092).
    const t = v.teams && v.teamMark?.[seat] ? `<b class="cp-team" data-team="${v.teamMark[seat]}">${v.teamMark[seat]}</b>` : "";
    if (v.phase === "over" && v.winners.includes(seat)) return `<span class="cp-badge won">${t}${ICON.won}Winner</span>`;
    // The player picked to start (E-098).
    if (v.phase === "starter" && v.starter?.pick === seat) return `<span class="cp-badge first">${t}${ICON.won}Starts</span>`;
    // Puffs of steam rise from a running front's badge (HTML elements, so that every browser animates them, E-091).
    if (f.status === "running") return `<span class="cp-badge run" style="--c:${color(seat)}">${t}${ICON.run}<i class="cp-puffs" aria-hidden="true"><b></b><b></b><b></b></i>${v.phase === "over" ? "Running" : "Steam"}</span>`;
    return `<span class="cp-badge out ${f.status}">${t}${ICON[f.status]}${WORD[f.status]}</span>`;
  }
  function plateText(seat) {
    const v = view, f = v.fronts[seat];
    const pts = v.teams ? `${v.scores[seat]} · team ${v.sideScores[seat]}` : `${v.scores[seat]} ${v.scores[seat] === 1 ? "pt" : "pts"}`;
    const hand = f.status === "running" && v.phase === "playing" ? ` · ${v.handCounts[seat]} in hand` : ` · pipe ${f.len}`;
    return `${pts}${hand}${badge(seat)}`;
  }

  // The end: every winning pipe pulses, and puffs of steam in its colour travel along it, until the board moves on to
  // Awards and Results (the platform keeps this screen until someone taps it). Reduced motion: a steady glow (E-090).
  let winKey = "";
  function renderWin() {
    const key = view.phase === "over" && !playing && !queue.length ? `${view.moveNo}:${view.winners.join(",")}:${reduced()}` : "";
    if (key === winKey) return;
    winKey = key;
    if (!key) return void ($(".cp-win").innerHTML = "");
    let s = "";
    for (const seat of view.winners) {
      const t = view.fronts[seat].trail;
      if (!t.length) continue;
      const id = `cp-win-${seat}`;
      s += `<path id="${id}" class="cp-win-line" d="${routePath(t, R)}" style="--c:${color(seat)}"/>`;
      if (reduced()) continue;
      const dur = Math.max(2.5, t.length * 0.35).toFixed(2);
      for (let k = 0; k < 5; k++)
        s += `<circle class="cp-bubble" r="${7 - k * 0.6}" style="--c:${color(seat)};color:${color(seat)}" fill="url(#cp-puff)"><animateMotion dur="${dur}s" begin="${((k * Number(dur)) / 5).toFixed(2)}s" repeatCount="indefinite" rotate="auto"><mpath href="#${id}"/></animateMotion></circle>`;
    }
    $(".cp-win").innerHTML = s;
  }

  // ---------- the instruments (E-107) ----------
  // East of the hex, fed by one pipe from its south-east rim: the player scales (a tube per player or team, in table
  // order) or the pile thermometer; a tap switches them (the board's own display state, no intent). With one player
  // both stand side by side. Values glide to their new level (0.7 s, ease-out, the dial counting along) once a move has
  // been shown, and whenIdle waits for it; lamps fade; the switch cross-fades. Not on a board turned east or west.
  let instrShow = "scales", instrKey = "", instrL = null, instrT = null, seenMax = 0;
  let cur = null, tw = null;
  const TWEEN_MS = 700;
  const ease = (k) => 1 - (1 - k) ** 3;
  function instrValves() {
    return view.order.map((seat) => {
      const fr = view.fronts[seat], first = fr.trail[0];
      const [x, y] = inletXY(first ? first[0] : fr.cell, first ? first[1] : fr.side, R);
      return [CX + x, CY + y];
    });
  }
  function buildInstr(rows, solo) {
    const g = $(".cpi");
    const teams = !!view.teams;
    const L = scalesLayout(rows.length, { teams, solo }), T = thermoLayout({ solo });
    const join = joinFor(instrValves());
    let s = solo ? feedSVG(join, T.bx - 24, { union: false }) : feedSVG(join, UNION.x1);
    s += `<g class="cpi-scales">${solo ? "" : linkScalesSVG(L, UNION.x1)}${scalesSVG(L, rows)}</g>`;
    // With one player the pipe goes on from the bulb, behind the case, to the scales' foot.
    s += `<g class="cpi-thermo">${solo ? linkScalesSVG(L, T.bx + 24) : linkThermoSVG(T, UNION.x1)}${thermoSVG(T, pileStart(view))}</g>`;
    if (!solo) s += `<g class="cpi-leverplate">${leverSVG()}</g>`;
    g.innerHTML = s;
    g.dataset.join = join.map((v) => v.toFixed(1)).join(",");
    instrL = L;
    instrT = T;
    cur = null;
  }
  /** Draws the instruments at `st` ({ vals, max, pile }): liquid levels, dials, the scale, the mercury. */
  function applyInstr(st) {
    const g = $(".cpi"), L = instrL, T = instrT;
    if (!L) return;
    const len = L.tx1 - L.tx0 - 8;
    const tubes = g.querySelectorAll(".cpi-tube");
    // The numbers the dials show now; the highest ones get the leader's frame as they glide (E-109).
    const shown = [...tubes].map((_, i) => Math.round(Math.max(0, st.vals[i] ?? 0)));
    const lead = leaders(shown);
    tubes.forEach((t, i) => {
      const v = Math.max(0, st.vals[i] ?? 0);
      t.querySelector(".cpi-level").setAttribute("width", (Math.min(1, v / st.max) * len).toFixed(1));
      const n = String(shown[i]);
      const num = t.querySelector(".cpi-num");
      if (num.textContent !== n) num.textContent = n;
      if (t.classList.contains("lead") !== lead[i]) t.classList.toggle("lead", lead[i]);
    });
    // The scale: numbers on the frame's band, ticks under every tube (redrawn only when the scale changes).
    const mk = `${st.max.toFixed(2)}:${info?.rotation ?? 0}`;
    if (g.dataset.max !== mk) {
      g.dataset.max = mk;
      g.dataset.full = String(Math.round(st.max));
      const sx = (v) => L.tx0 + 4 + (len * v) / st.max;
      const lab = labelStep(st.max, len);
      const turned = (info?.rotation ?? 0) === 180;
      let labels = "";
      for (let v = 0; v <= st.max + 1e-6; v += lab) {
        const x = sx(v), y = L.top + 17;
        labels += `<text class="cpi-tick" x="${x.toFixed(1)}" y="${y}" text-anchor="middle"${turned ? ` transform="rotate(180 ${x.toFixed(1)} ${(y - 4.2).toFixed(1)})"` : ""}>${v}</text>`;
      }
      g.querySelector(".cpi-labels").innerHTML = labels;
      const every = [1, 2, 5, 10].find((k) => (len * k) / st.max >= 3) ?? 10;
      let d = "", dm = "";
      for (let v = 0; v <= st.max + 1e-6; v += every) {
        const x = sx(v).toFixed(1);
        if (v % lab === 0) dm += `M${x} 0v7`;
        else d += `M${x} 0v${v % (every * 5) === 0 ? 5 : 3}`;
      }
      for (const t of g.querySelectorAll(".cpi-ticks")) t.innerHTML = `<g transform="translate(0 ${t.dataset.y})"><path d="${d}" stroke="#3a2408" stroke-width=".8"/><path d="${dm}" stroke="#3a2408" stroke-width="1.4"/></g>`;
    }
    // The mercury, to the fittings in the pile.
    const pmax = pileStart(view);
    const vy = T.tubeBot - ((T.tubeBot - T.tubeTop) * Math.max(0, Math.min(pmax, st.pile))) / pmax;
    const m = g.querySelector(".cpi-merc");
    m.setAttribute("y", vy.toFixed(1));
    m.setAttribute("height", (T.tubeBot - vy + 26).toFixed(1));
    g.querySelector(".cpi-ptr").setAttribute("transform", `translate(0 ${vy.toFixed(1)})`);
    const pn = String(Math.round(st.pile));
    const pt = g.querySelector(".cpi-pile-n");
    if (pt.textContent !== pn) pt.textContent = pn;
  }
  function stepInstr(now) {
    if (!tw) return;
    const k = Math.min(1, (now - tw.t0) / TWEEN_MS), e = ease(k);
    const a = tw.from, b = tw.to;
    cur = { vals: b.vals.map((v, i) => (a.vals[i] ?? 0) + (v - (a.vals[i] ?? 0)) * e), max: a.max + (b.max - a.max) * e, pile: a.pile + (b.pile - a.pile) * e };
    applyInstr(cur);
    if (k < 1) nextFrame(stepInstr);
    else {
      cur = b;
      tw = null;
      anims--;
    }
  }
  function instrTo(target) {
    const same = cur && cur.max === target.max && cur.pile === target.pile && cur.vals.length === target.vals.length && cur.vals.every((v, i) => v === target.vals[i]);
    if (tw && tw.to.max === target.max && tw.to.pile === target.pile && tw.to.vals.every((v, i) => v === target.vals[i])) return;
    if (same && !tw) return;
    if (!cur || reduced()) {
      if (tw) (tw = null), anims--;
      cur = target;
      return applyInstr(cur);
    }
    if (!tw) {
      anims++;
      nextFrame(stepInstr);
    }
    tw = { from: { ...cur, vals: [...cur.vals] }, to: target, t0: performance.now() };
  }
  function renderInstr() {
    const g = $(".cpi");
    const rot = info?.rotation ?? 0;
    // An SVG element: its hidden attribute, not an HTML element's property.
    g.toggleAttribute("hidden", Math.abs(rot) === 90 || !view.order.length);
    if (g.hasAttribute("hidden")) return;
    const solo = view.order.length === 1;
    const rows = rowsOf(view, color);
    const key = [rows.length, !!view.teams, solo, rows.map((r) => r.colors.join("+") + r.mark).join(","), joinFor(instrValves()).join(","), pileStart(view)].join("|");
    if (key !== instrKey) {
      instrKey = key;
      buildInstr(rows, solo);
      delete g.dataset.max;
    }
    g.dataset.show = solo ? "both" : instrShow;
    g.dataset.facing = String(rot);
    // Text turns in place on a board facing north; nothing else moves.
    for (const t of g.querySelectorAll(".cp-t")) {
      if (rot === 180) t.setAttribute("transform", `rotate(180 ${t.dataset.cx} ${t.dataset.cy})`);
      else t.removeAttribute("transform");
    }
    g.querySelector(".cpi-unit").textContent = view.mode === "survival" ? "PIPE" : "PTS";
    g.querySelectorAll(".cpi-tube").forEach((t, i) => {
      const r = rows[i];
      t.dataset.value = String(r.value);
      t.dataset.names = r.seats.map((x) => view.names[x] ?? "?").join(" & ");
      t.dataset.lit = r.lit ? "1" : "0";
      t.querySelector(".cpi-lamp").style.opacity = r.lit ? "1" : "0";
      t.querySelector(".cpi-crack").setAttribute("opacity", r.burst ? ".85" : "0");
    });
    g.dataset.pile = String(view.pile);
    const lp = g.querySelector(".cpi-leverplate");
    if (lp) {
      lp.style.transform = `translate(${LEVER.cx}px, ${leverY(instrShow, rows.length, !!view.teams)}px)`;
      lp.querySelector(".cpi-lever").style.transform = `rotate(${instrShow === "scales" ? 32 : -32}deg)`;
      lp.querySelector(".cpi-w-pile").style.opacity = instrShow === "thermo" ? "1" : ".55";
      lp.querySelector(".cpi-w-players").style.opacity = instrShow === "scales" ? "1" : ".55";
    }
    seenMax = Math.max(seenMax, ...rows.map((r) => r.value));
    instrTo({ vals: rows.map((r) => r.value), max: scaleFor(view, seenMax), pile: view.pile });
  }
  // A tap anywhere on the instrument switches it (not with one player, where both show).
  $(".cpi").addEventListener("click", () => {
    if (!view || view.order.length === 1) return;
    instrShow = instrShow === "scales" ? "thermo" : "scales";
    renderInstr();
  });

  function draw() {
    seatPlates(box, info, (seat) => (view.fronts[seat] ? plateText(seat) : ""), { active: view.phase === "playing" && !drawing ? view.turn : null });
    renderGrid();
    renderTiles();
    renderInlets();
    renderFronts();
    renderStatus();
    renderWin();
    renderRank();
    if (!playing && !queue.length) renderInstr();
    gauge();
  }

  // ---------- animating a move ----------
  function el(tag, attrs, parent = $(".cp-fx")) {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    parent.appendChild(e);
    return e;
  }

  /** A puff of steam (vent) or a burst, at a point. */
  function puff([x, y], kind, seat) {
    const g = el("g", { class: `cp-puff ${kind}`, transform: `translate(${x.toFixed(1)} ${y.toFixed(1)})`, style: `--c:${color(seat)}` });
    const n = kind === "burst" ? 9 : 7;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const c = el("circle", { r: kind === "burst" ? 9 : 12 }, g);
      c.style.setProperty("--dx", `${(Math.cos(a) * (kind === "burst" ? 50 : 36)).toFixed(0)}px`);
      c.style.setProperty("--dy", `${(Math.sin(a) * (kind === "burst" ? 50 : 36)).toFixed(0)}px`);
    }
    if (kind === "burst") el("path", { d: "M0 -28L7 -8L27 -10L11 3L18 23L0 11L-18 23L-11 3L-27 -10L-7 -8Z", class: "cp-star" }, g);
    later(() => g.remove(), 1500);
  }

  /** One front along its new pipes: its trail grows behind a glowing puff of steam. */
  function travel(seat, mv, stepMs) {
    if (!mv.path.length) return Promise.resolve();
    const path = el("path", { class: "cp-trail", d: routePath(mv.path, R), style: `--c:${color(seat)}` }, $(".cp-trails"));
    const len = path.getTotalLength();
    path.style.strokeDasharray = `${len} ${len}`;
    path.style.strokeDashoffset = `${len}`;
    const dot = el("g", { class: "cp-front moving", style: `--c:${color(seat)};color:${color(seat)}` });
    el("circle", { r: 24, class: "cp-halo", fill: "url(#cp-puff)" }, dot);
    el("circle", { r: 10, class: "cp-core" }, dot);
    const dur = Math.max(1, mv.path.length * stepMs);
    const t0 = performance.now();
    return new Promise((resolve) => {
      const frame = (now) => {
        const k = Math.min(1, (now - t0) / dur);
        const at = path.getPointAtLength(len * k);
        dot.setAttribute("transform", `translate(${at.x.toFixed(1)} ${at.y.toFixed(1)})`);
        path.style.strokeDashoffset = `${(len * (1 - k)).toFixed(1)}`;
        if (k < 1) nextFrame(frame);
        else {
          dot.remove();
          resolve();
        }
      };
      nextFrame(frame);
    });
  }

  async function show({ placed, flowed }) {
    const fast = reduced();
    const moves = flowed?.moves ?? [];
    for (const m of moves) hidden.add(m.seat);
    renderTrails(new Map(moves.map((m) => [m.seat, m.path.length])));
    renderFronts();
    // The fitting turns into place, ratchet clicks, and lands with a clank.
    const turns = Math.abs(dropTurn(placed.rot));
    for (let i = 0; i < turns; i++) cue(info, "rotate", { volume: GAINS.turn, delay: i * 0.08 });
    renderTiles(placed.cell);
    await wait(fast ? 0 : 120 + turns * 80);
    cue(info, "place", { volume: GAINS.place });
    await wait(fast ? 0 : 300);
    // Every front moves at once, a pipe at a time, as the rules move them.
    const steps = Math.max(0, ...moves.map((m) => m.path.length));
    const stepMs = fast ? 0 : Math.max(120, Math.min(280, 2600 / Math.max(1, steps)));
    if (steps) cue(info, "flow", { volume: GAINS.steam * Math.min(1, 0.5 + steps * 0.08) });
    await Promise.all(
      moves.map(async (m) => {
        await travel(m.seat, m, stepMs);
        hidden.delete(m.seat);
        const at = frontXY(view.fronts[m.seat]);
        if (m.end === "vented") (puff(at, "vent", m.seat), cue(info, "vent", { volume: GAINS.vent }));
        else if (m.end === "burst") (puff(at, "burst", m.seat), cue(info, "burst", { volume: GAINS.burst }));
        else if (m.end === "sealed") {
          const b = $(".cp-boiler");
          b.classList.remove("sealing");
          void b.getBoundingClientRect();
          b.classList.add("sealing");
          cue(info, "seal", { volume: GAINS.seal });
        }
        renderFronts();
      }),
    );
    renderTrails();
    if (!fast && moves.some((m) => m.end !== "running")) await wait(600);
  }

  async function pump() {
    if (playing) return;
    playing = true;
    anims++;
    try {
      while (queue.length) await show(queue.shift());
    } catch {
      // A drawing problem never holds the game: the view is drawn whole below.
    } finally {
      anims--;
      playing = false;
      hidden.clear();
      if (view) {
        renderTrails();
        renderFronts();
        renderWin();
        renderRank();
        renderInstr();
        ending();
      }
    }
  }
  function ending() {
    if (view.phase === "over" && !endPlayed) {
      endPlayed = true;
      cue(info, "end", { volume: GAINS.end });
    }
  }

  return {
    update(v, events, i) {
      const first = !view;
      view = v;
      info = i;
      const placed = events.find((e) => e.name === "placed")?.data;
      const flowed = events.find((e) => e.name === "flowed")?.data;
      const move = placed && !first;
      // The table placed for a player out of time: their gauge bursts, if it had not yet (E-095).
      if (placed?.auto && !first) {
        const g = $(".cp-gauge");
        if (!g.hidden && gaugeBurst !== gaugeKey) {
          gaugeBurst = gaugeKey;
          burstGauge(g);
        }
      }
      if (move) queue.push({ placed, flowed });
      draw();
      // Who starts (E-098): the light show when the game begins (also on a board that first sees the game then, as
      // with AI players alone, who begin at once); every screen derives the same show from the state's seed.
      const started = events.find((e) => e.name === "started")?.data;
      const d = v.starter?.draw;
      // One player (E-111): no choice and no show; the game begins at once.
      if (d && v.order.length > 1 && (started || (first && (v.phase === "drawing" || (v.phase === "playing" && v.moveNo === 0))))) showDraw(d);
      if (move) pump();
      else if (!playing) {
        renderTrails();
        if (events.some((e) => e.name === "over")) ending();
        else if (v.phase === "over") endPlayed = true;
      }
    },
    // The platform waits for this before an AI player moves and before Awards and Results: moves play one by one.
    // An AI player on turn waits 0.35 to 1.05 s more once everything has been shown, as if it thought (E-102, E-104, E-106): the
    // platform asks the board before an AI player moves, so only the table's pace changes; the rules, simulations
    // (no board) and people's times are untouched.
    whenIdle: () =>
      new Promise((done) => {
        const resolve = () => {
          idlers.delete(resolve);
          done();
        };
        idlers.add(resolve);
        const t0 = Date.now();
        let idleAt = 0;
        const aiOnTurn = () => view?.phase === "playing" && info?.players?.find((p) => p.seat === view.turn)?.kind === "ai";
        const check = () => {
          if (gone || Date.now() - t0 > 10000) return resolve();
          if (anims === 0 && !queue.length) {
            idleAt ||= Date.now();
            if (!aiOnTurn() || Date.now() - idleAt >= aiThinkMs(view.moveNo, view.turn)) return resolve();
          } else idleAt = 0;
          later(check, 40);
        };
        check();
      }),
    destroy() {
      gone = true;
      queue.length = 0;
      // Nothing pending runs on in the emptied root (E-226): the instruments' glide did, and threw.
      for (const id of timers) clearTimeout(id);
      for (const id of frames) cancelAnimationFrame(id);
      timers.clear();
      frames.clear();
      for (const resolve of [...idlers]) resolve();
      // A rising hiss would otherwise play on to its end (up to 2 s) after the board has gone (E-115).
      stopHiss?.();
      document.body.style.removeProperty("--cp-button");
    },
  };
}
