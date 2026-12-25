// Orbit Burn's board: the track around a free middle, the ships, and two squares in the middle, one with
// what happens now and one with the last moves; each turns on its spot to the side the game faces. The players' boxes show ship, place, fuel and cards. The moves of
// a round arrive together and are shown one after another.
import { esc, playerColor, remainingMs, seatPlates, touchScroll, useStyles } from "/shared/board-kit.js";
import { slingBoard } from "/shared/sling.js";
import { moveByHand } from "/games/orbit-burn/assets/drag.js";
import { LINKS } from "/games/orbit-burn/assets/tracks/links.js";
import { SLABS } from "/games/orbit-burn/assets/tracks/slabs.js";
import { shape, trackImage } from "/games/orbit-burn/assets/maps.js";
import { backHTML, fuelHTML, linksSVG, modHTML, MODS, moveHTML, playedText, startFacts, wasBlocked } from "/games/orbit-burn/assets/parts.js";
import { cue, loadSounds } from "/games/orbit-burn/assets/sounds.js";
import { loadShips, shipImage, shipSize, shipURL } from "/games/orbit-burn/assets/ships.js";

const X0 = 100, Y0 = 116, STEP = 210;
/** A card on its way to the middle; how long the spaces an AI player may choose from stay lit; and a single space. */
/** How long the board shows a modifier that is played, unless somebody taps it away. */
const PLAYED_MS = 5000;
/** The last race's result can be read this long before the winner of all races is announced, and how long that stays. */
const RESULT_MS = 4000, WIN_MS = 25000;
const CARD_MS = 480, LIT_MS = 750, ONE_MS = 380;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const nth = (n) => `${n}${["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? "th"}`;

export function mount(root, ctx) {
  useStyles("/games/orbit-burn/assets/shared.css");
  useStyles("/games/orbit-burn/board.css");
  root.innerHTML = `<div class="ob-root" data-orbit-burn><div class="ob-sky"></div><svg class="ob-map" viewBox="0 0 1920 1080"><defs><marker id="ob-tip" markerWidth="4" markerHeight="4" refX="2" refY="2" orient="auto"><path d="M0 0L4 2 0 4z" fill="#5fb0b8"/></marker></defs>
    <g class="ob-field" transform="translate(${X0} ${Y0})"><g class="ob-ground"></g><g class="ob-targets"></g><g class="ob-ships"></g><g class="ob-pull"></g></g></svg><div class="ob-square now"></div><div class="ob-square past"><div class="ob-list"></div></div><div class="ob-square ob-notice" hidden></div><div class="ob-win" hidden></div></div>`;
  const box = root.querySelector(".ob-root"), $ = (s) => box.querySelector(s);
  let view = null, info = null, map = "", gone = false, running = false, said = ["", ""], words = null, big = null, turnShown = "", said2 = "", ticking = null;
  const queue = [], waiters = [], ships = new Map();
  let faces = []; // the round's cards, also after a ship has moved
  const reduced = () => !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const sling = slingBoard(box, { render: () => backHTML, size: { w: 76, h: 110 } });

  // ---------- plates ----------
  /** The boxes sit close to the edge, so that the map keeps its size. */
  const plates = () => Object.fromEntries(Object.entries(info.seatPositions ?? {}).map(([seat, p]) => [seat, { ...p, x: p.edge === "east" ? 1920 - 53 : p.edge === "west" ? 53 : p.x, y: p.edge === "south" ? 1080 - 53 : p.edge === "north" ? 53 : p.y }]));
  const shipOf = (seat) => view.ships.findIndex((s) => s.seat === seat);
  function plateText(seat) {
    const i = shipOf(seat), s = view.ships[i];
    if (!s) return "";
    // The modifier: its back until it is used. Replenished, everybody always has one, so the box shows the last one used.
    const used = s.mod ?? s.lastMod, back = s.mods && !view.start.replenish;
    const card = s.card ?? faces[i]?.card, face = card !== null && card !== undefined && view.phase === "move";
    return `<div class="ob-face"><img alt="" src="${shipURL(s.design, playerColor(info, seat))}"></div><span class="ob-place">${s.place < 0 ? "–" : s.position || ""}</span><div class="ob-low">${fuelHTML(s.gauge, s.fueled)}</div>
      <div class="ob-slot a ${face ? (s.card === null ? "done" : "") : s.picked ? "" : "empty"}">${face ? moveHTML(card) : s.picked ? backHTML : ""}${s.first ? `<span class="ob-early">moves <b>1st</b></span>` : s.push && !face && !s.picked ? `<span class="ob-early push">start <b>+${s.push}</b></span>` : ""}</div><div class="ob-slot b ${used || back ? "" : "empty"}">${used ? modHTML(used) : back ? backHTML : ""}</div>`;
  }
  const colour = (i) => playerColor(info, view.ships[i].seat);

  // ---------- the track ----------
  function drawMap() {
    const lines = !!info.prefs?.lines, key = `${view.map}${lines}`;
    if (map === key) return;
    map = key;
    $(".ob-sky").style.backgroundImage = `url("${ctx.assetUrl(`board/${view.map.replace("-ccw", "")}.webp`)}")`;
    const s = shape(view.map), sign = s.station.sign, a = ((sign.angle % 180) + 180) % 180;
    $(".ob-ground").innerHTML = `${trackImage(ctx.assetUrl(`tracks/${view.map}.webp`))}${lines ? linksSVG(LINKS[view.map], s.spaces) : ""}<text class="ob-sign" transform="translate(${sign.x} ${sign.y}) rotate(${a > 90 ? a - 180 : a})">REFUEL</text>`;
  }
  const pose = (space) => { const p = shape(view.map).spaces[space]; return { x: p.x, y: p.y, a: p.angle }; };
  const css = (p) => `translate(${p.x}px, ${p.y}px) rotate(${p.a}deg)`;
  function shipEl(i) {
    let el = ships.get(i);
    if (!el) {
      el = document.createElementNS("http://www.w3.org/2000/svg", "g");
      el.setAttribute("class", "ob-ship");
      $(".ob-ships").append(el);
      ships.set(i, el);
      el.dataset.of = String(i);
    }
    const { design } = view.ships[i], look = shipImage(design, colour(i), shipSize(design, shape(view.map).w));
    if (el.look !== look) el.innerHTML = el.look = look;
    return el;
  }
  function place(i, space, shown = true) {
    const el = shipEl(i);
    el.pose = pose(space);
    el.style.transform = css(el.pose);
    el.style.opacity = shown ? "1" : "0";
  }
  async function glide(i, poses, ms) {
    const el = shipEl(i), all = [el.pose];
    // Turn the short way from one space to the next.
    for (const p of poses) { const last = all.at(-1); all.push({ ...p, a: last.a + ((((p.a - last.a) % 360) + 540) % 360) - 180 }); }
    if (all.length > 1 && !reduced()) await el.animate(all.map((p) => ({ transform: css(p) })), { duration: ms * poses.length, easing: "ease-in-out" }).finished.catch(() => {});
    el.pose = all.at(-1);
    el.style.transform = css(el.pose);
  }

  // ---------- the squares in the middle ----------
  function say() {
    const v = view, name = (i) => v.ships[i]?.name ?? "?";
    if (v.phase === "grid") return `Race ${v.raceNo}: the grid is drawn`;
    if (v.phase === "fit") { const left = v.ships.filter((s) => !s.ready); return left.length === 1 ? `${left[0].name} looks at the modifier` : "Look at your modifier on your phone"; }
    if (v.phase === "result" || v.phase === "over") {
      // Whoever is left alone on the track gets the last place without crossing the line: say why it is over.
      const alone = v.ships.findIndex((s) => s.place > 0 && s.line <= v.laps);
      const won = v.ships.flatMap((s, i) => (s.place === 1 ? [name(i)] : []));
      return `${won.length > 1 ? `${won.slice(0, -1).join(", ")} and ${won.at(-1)} win` : `${won[0] ?? "Nobody"} wins`} the race${alone < 0 ? "" : `. Only ${name(alone)} was left on the track`}`;
    }
    if (v.phase === "pick") { const left = v.ships.filter((s) => s.place === 0 && !s.picked), stuck = left.filter((s) => wasBlocked(v, v.ships.indexOf(s))).map((s) => s.name); return left.length === 1 ? (stuck.length ? `${stuck[0]} was blocked and is choosing another move` : `${left[0].name} is choosing a move`) : `Choose your move on your phone${stuck.length ? `. Blocked: ${stuck.join(", ")}` : ""}`; }
    return v.moving >= 0 ? (isAI(v.moving) ? `${name(v.moving)} chooses a space` : v.targets.length ? `${name(v.moving)}: drag your ship to a lit space` : `${name(v.moving)} decides on the phone`) : "The ships move";
  }
  function drawWindow(text) {
    words = text ?? null; // kept, so that the squares can turn in the middle of a move
    text ??= say();
    const v = view, rot = info.rotation ?? 0, end = v.phase === "result" || v.phase === "over", first = rot === 180 || rot === 90 ? 1 : -1;
    const lap = Math.min(v.laps, Math.max(1, ...v.ships.map((s) => s.line)));
    const row = (i, right, note = "") => `<div class="ob-move" style="--c:${colour(i)}"><span>${esc(v.ships[i].name)}</span><em>${esc(note)}</em><b>${right}</b></div>`;
    const list = end
      ? v.ships.map((s, i) => ({ s, i })).sort((a, b) => (a.s.place < 0 ? 99 : a.s.place) - (b.s.place < 0 ? 99 : b.s.place)).map(({ s, i }) => row(i, `+${v.won[i] ?? 0}`, s.place > 0 ? nth(s.place) : "out"))
      : [];
    // A modifier has a line of its own: its name, and whom it hit.
    const howLine = (p) => `<div class="ob-how" style="--c:${colour(p.ship)}">${esc(MODS[p.mod].name)}${p.on === undefined ? "" : ` on <b style="--c:${colour(p.on)}">${esc(v.ships[p.on].name)}</b>${p.held ? ": shield holds" : ": −1 space"}`}${p.mod === "early-ignition" ? ": first next round" : ""}</div>`;
    // The newest round first, each under its own heading.
    const rounds = [...v.past].reverse().map((p, k, all) => `${p.round !== all[k - 1]?.round ? `<h3>Round ${p.round}</h3>` : ""}${row(p.ship, p.note === "swapped" ? "⇄" : p.card || 1, p.note === "swapped" ? (p.mod === "computer-reset" ? "swapped all moves" : "swapped a move") : p.note)}${p.push ? `<div class="ob-how" style="--c:${colour(p.ship)}">Start push: +${p.push}</div>` : ""}${p.mod ? howLine(p) : ""}`);
    // The starting conditions: all there is before the first move, and at the end of the list from then on.
    const pushed = v.start.push.map((n, i) => ({ n, i })).filter((x) => x.n).sort((a, b) => v.grid.indexOf(a.i) - v.grid.indexOf(b.i));
    const start = `<h3>Starting conditions</h3><dl class="ob-start">${startFacts(v).map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join("")}</dl><div class="ob-pushes"><em>Start push${pushed.length ? "" : ": none"}</em>${pushed.map(({ n, i }) => `<span style="--c:${colour(i)}"><u>${esc(v.ships[i].name.replace(" (AI)", ""))}</u><b>+${n}</b></span>`).join("")}</div>`;
    const now = `<div class="ob-say${end ? " end" : ""}">${esc(text)}</div><div class="ob-facts">${end ? "" : `<div>Round<b>${v.round}</b></div><div>Lap<b>${lap} <small>of ${v.laps}</small></b></div>`}${v.races > 1 ? `<div>Race<b>${v.raceNo} <small>of ${v.races}</small></b></div>` : ""}</div>${big !== null && !end ? `<div class="ob-big">${moveHTML(big)}</div>` : ""}${v.phase === "result" ? `<button type="button" data-next>Next race <span></span></button>` : ""}${series(v) && winShown ? `<button type="button" data-win>Show the winner</button>` : ""}`;
    const past = `${end ? `<h3>Result</h3>${list.join("")}` : ""}${rounds.join("")}${start}`;
    // The reader's first square is the left or the upper one, whichever side they sit on.
    [[$(".ob-square.now"), now, first], [$(".ob-square.past"), past, -first]].forEach(([el, markup, side], k) => {
      const into = k ? $(".ob-list") : el;
      el.style.transform = `translate(-50%, -50%) translateX(${side * 172}px) rotate(${rot}deg)`;
      if (!k) $(".ob-notice").style.transform = el.style.transform;
      if (markup === said[k]) return;
      // Someone who scrolled back keeps their place when a move is added on top.
      const top = into.scrollTop, high = into.scrollHeight;
      said[k] = markup;
      into.innerHTML = markup;
      if (k && top > 4) into.scrollTop = top + into.scrollHeight - high;
    });
  }
  /** A ship's turn: its card flies from the player's box to the middle, before its spaces light up. */
  async function present(i, card) {
    const key = `${view.raceNo}:${view.round}:${i}`, p = plates()[view.ships[i].seat];
    if (turnShown === key || !p) return;
    turnShown = key;
    big = null;
    cue(info, "clack");
    seatPlates(box, { ...info, seatPositions: plates() }, plateText, { active: view.ships[i].seat });
    drawWindow(`${view.ships[i].name} plays`);
    if (!reduced()) {
      const rot = info.rotation ?? 0, r = (rot * Math.PI) / 180, a = ((p.rot ?? 0) * Math.PI) / 180, side = rot === 180 || rot === 90 ? 1 : -1;
      const from = { x: p.x + 96 * Math.cos(a), y: p.y + 96 * Math.sin(a) }, to = { x: 960 + side * 172 + 84 * Math.cos(r) - 58 * Math.sin(r), y: 530 + 84 * Math.sin(r) + 58 * Math.cos(r) };
      const turn = ((((rot - (p.rot ?? 0)) % 360) + 540) % 360) - 180, el = document.createElement("div");
      el.className = "ob-flying";
      el.innerHTML = moveHTML(card);
      box.append(el);
      const at = (q, deg, k) => `translate(${q.x}px, ${q.y}px) translate(-50%, -50%) rotate(${deg}deg) scale(${k})`;
      await el.animate([{ transform: at(from, p.rot ?? 0, 0.54) }, { transform: at({ x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }, (p.rot ?? 0) + turn / 2, 1.25), offset: 0.55 }, { transform: at(to, (p.rot ?? 0) + turn, 1) }], { duration: CARD_MS, easing: "ease-in-out" }).finished.catch(() => {});
      el.remove();
    }
    if (gone) return;
    big = card;
    drawWindow(`${view.ships[i].name} plays`);
  }
  /** A modifier is played: its card in the left square, by whom, on whom and what it does, until a tap or five seconds later. */
  let tapped = null;
  async function played(mod, by, on = by, held = false) {
    const el = $(".ob-notice"), name = (i) => esc(view.ships[i].name), other = on !== by;
    el.innerHTML = `<p style="--c:${colour(by)}"><b>${name(by)}</b> plays</p><div class="ob-shown">${modHTML(mod)}<div><h3>${other ? "on" : "on their own ship"}</h3>${other ? `<h2 style="--c:${colour(on)}">${name(on)}</h2>` : ""}<p>${playedText(mod, name(by), name(on), held)}</p></div></div><i class="ob-wait"><i></i></i><small>Tap to go on</small>`;
    el.style.transform = $(".ob-square.now").style.transform;
    el.hidden = false;
    cue(info, "boost", { rate: mod === "gravity-well" ? 0.7 : 1 });
    if (other) {
      // Which ship pulls which: a beam between the two, and a ring round the one it works on.
      const a = shipEl(by).pose, b = shipEl(on).pose, r = shape(view.map).w * 0.9;
      $(".ob-pull").innerHTML = `<line x1="${b.x}" y1="${b.y}" x2="${a.x}" y2="${a.y}"/><circle class="${held ? "held" : ""}" cx="${b.x}" cy="${b.y}" r="${r}"/>`;
    }
    el.querySelector(".ob-wait i").animate([{ transform: "none" }, { transform: "scaleX(0)" }], { duration: PLAYED_MS, fill: "forwards" });
    await Promise.race([wait(PLAYED_MS), new Promise((r) => (tapped = r))]);
    tapped = null;
    if (gone) return;
    el.hidden = true;
    $(".ob-pull").innerHTML = "";
  }
  const isAI = (i) => info.players?.find((p) => p.seat === view.ships[i].seat)?.kind === "ai";
  function drawTargets() {
    const v = view, open = v.moving >= 0 && v.phase === "move", mine = open && (info.controlSeats ?? []).includes(v.ships[v.moving].seat);
    const markup = open ? v.targets.map((t) => { const d = SLABS[v.map][t]; return d ? `<g class="ob-target ${mine ? "" : "still"}" data-to="${t}"><path d="${d}"/></g>` : ""; }).join("") : "";
    if (open) $(".ob-targets").style.setProperty("--c", colour(v.moving));
    if (markup !== said2) { said2 = markup; $(".ob-targets").innerHTML = markup; }
  }
  function draw() {
    drawMap();
    if (view.phase !== "move") { faces = []; big = null; }
    view.ships.forEach((s, i) => place(i, s.space, s.place === 0));
    seatPlates(box, { ...info, seatPositions: plates() }, plateText, { active: view.moving >= 0 && view.phase === "move" ? view.ships[view.moving].seat : null });
    drawWindow();
    drawTargets();
  }

  // ---------- the winner of several races ----------
  let winShown = false, winTimer = 0;
  const series = (v) => v.phase === "over" && v.races > 1;
  /** Over both squares: who won all the races together, and everybody's points race by race. Closes at a tap; the button beside the round shows it again. */
  function showWin() {
    clearTimeout(winTimer);
    if (gone || !view || !series(view)) return;
    const el = $(".ob-win"), best = Math.max(...view.ships.map((s) => s.points)), order = view.ships.map((s, i) => ({ s, i })).sort((a, b) => b.s.points - a.s.points), won = order.filter((x) => x.s.points === best);
    const names = won.map((x) => `<b style="--c:${colour(x.i)}">${esc(x.s.name)}</b>`), who = names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0];
    const place = (s) => 1 + order.filter((x) => x.s.points > s.points).length;
    el.innerHTML = `<div class="ob-parade n${Math.min(4, won.length)}">${won.slice(0, 4).map((x) => `<span style="--c:${colour(x.i)}"><img alt="" src="${shipURL(x.s.design, colour(x.i), 256)}"></span>`).join("")}</div>
      <div class="ob-honours"><small>After ${view.results.length} races</small><h1 class="${won.reduce((n, x) => n + x.s.name.length + 2, 0) > 28 ? "small" : ""}">${who} ${won.length > 1 ? "share the win" : "wins"}!</h1>
      <table><tr><th></th><th></th>${view.results.map((_, k) => `<th title="Race ${k + 1}">${k + 1}</th>`).join("")}<th>Points</th></tr>${order.map(({ s, i }) => `<tr class="${s.points === best ? "won" : ""}" style="--c:${colour(i)}"><td>${place(s)}.</td><td><span>${esc(s.name)}</span></td>${view.results.map((r) => `<td>${r[i]}</td>`).join("")}<td><b>${s.points}</b></td></tr>`).join("")}</table><small>Tap to close</small></div>`;
    el.style.transform = `translate(-50%, -50%) rotate(${info.rotation ?? 0}deg)`;
    el.hidden = false;
    cue(info, "win");
    cue(info, "flyby");
    if (!reduced()) {
      el.animate([{ opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1.04, offset: 0.7 }, { opacity: 1, scale: 1 }], { duration: 700, easing: "cubic-bezier(.2,.8,.3,1)" });
// Out of the far end of the gate, towards us.
      el.querySelectorAll(".ob-parade span").forEach((x, k) => x.animate([{ transform: "scale(.04)", opacity: 0 }, { transform: "scale(.3)", opacity: 1, offset: 0.35 }, { transform: "scale(1.16)", opacity: 1, offset: 0.8 }, { transform: "none", opacity: 1 }], { duration: 1700, delay: 350 + 260 * k, easing: "cubic-bezier(.3,.1,.3,1)", fill: "backwards" }));
    }
    winTimer = setTimeout(hideWin, WIN_MS);
    if (!winShown) { winShown = true; drawWindow(); }
  }
  function hideWin() { clearTimeout(winTimer); $(".ob-win").hidden = true; }

  // ---------- where is my ship? ----------
  /** A player tapped their own ship on the phone: rings close in on it on the board, and fly along when it moves. */
  function found(seat) {
    const i = view ? shipOf(seat) : -1;
    if (i < 0 || view.ships[i].place) return;
    const el = shipEl(i), r = shape(view.map).w * 0.95, ring = document.createElementNS("http://www.w3.org/2000/svg", "g");
    el.querySelector(".ob-found")?.remove();
    ring.setAttribute("class", "ob-found");
    ring.style.setProperty("--c", colour(i));
    ring.innerHTML = `<circle r="${r}"/><circle class="in" r="${r}"/>`;
    el.append(ring);
    const last = reduced() ? null : ring.querySelector(".in").animate([{ transform: "scale(5)", opacity: 0 }, { opacity: 1, offset: 0.35 }, { transform: "scale(1)", opacity: 1 }], { duration: 850, iterations: 4, easing: "ease-in" });
    setTimeout(() => ring.remove(), last ? 3400 : 3000);
  }

  // ---------- what happened ----------
  async function show(e, next) {
    const d = e.data ?? {};
    if (e.name === "grid") {
      view = next;
      drawMap();
      view.ships.forEach((s, i) => place(i, s.space, false));
      drawWindow();
      for (const i of view.grid) { if (gone) return; const el = shipEl(i); el.style.opacity = "1"; if (!reduced()) await el.animate([{ opacity: 0, transform: `${css(el.pose)} scale(3)` }, { opacity: 1, transform: css(el.pose) }], { duration: 420, easing: "ease-in" }).finished.catch(() => {}); if (gone) return; cue(info, "land", { rate: 0.94 + (i % 4) * 0.04 }); await wait(120); }
    } else if (e.name === "picked") {
      const s = next.ships[d.ship], p = plates()[s.seat];
      // Onto the box's place for the movement card, 96 px to the right of its middle as its player sees it.
      const a = ((p?.rot ?? 0) * Math.PI) / 180;
      cue(info, "clack", { rate: 0.85 });
      if (p) sling.fly(s.seat, { item: {}, to: { x: p.x + 96 * Math.cos(a), y: p.y + 96 * Math.sin(a), angle: p.rot, scale: 0.69 } }).catch(() => {});
    } else if (e.name === "swap") {
      cue(info, "clack", { times: 2, gap: 0.22, rate: 0.9 });
      drawWindow(`${next.ships[d.ship].name} swaps ${d.mod === "computer-reset" ? "all movement cards" : "a movement card"}`);
      if (d.mod) await played(d.mod, d.ship);
      else await wait(500);
    } else if (e.name === "reveal") {
      faces = d.picks.map((p) => p && { card: p.card });
      view = { ...view, phase: "move", moving: -1, targets: [], ships: view.ships.map((s, i) => ({ ...s, card: d.picks[i]?.card ?? null, picked: false, first: false })) };
      seatPlates(box, { ...info, seatPositions: plates() }, plateText);
      cue(info, "clack", { times: d.picks.filter(Boolean).length });
      drawWindow("The cards are shown");
      drawTargets();
      await wait(1100);
      for (const w of d.wells ?? []) { if (gone) return; await played("gravity-well", w.ship, w.target, w.held); }
    } else if (e.name === "move") {
      const s = view.ships[d.ship], decided = turnShown === `${view.raceNo}:${view.round}:${d.ship}`;
      await present(d.ship, d.card);
      if (gone) return;
      // Gravity Well was shown before anybody moved.
      if (d.mod && d.mod !== "gravity-well") await played(d.mod, d.ship);
      if (gone) return;
      if (!decided && d.path.length) {
        // Nothing to decide: the space it goes to lights up for a moment.
        $(".ob-targets").style.setProperty("--c", colour(d.ship));
        $(".ob-targets").innerHTML = `<g class="ob-target still"><path d="${SLABS[view.map][d.path.at(-1)]}"/></g>`;
        said2 = null;
        await wait(ONE_MS);
      }
      view = { ...view, moving: -1, targets: [], past: [...view.past, { round: view.round, ship: d.ship, card: d.card, mod: d.mod ?? undefined, on: d.on, held: d.held, push: d.push, note: d.note }], ships: view.ships.map((x, i) => (i === d.ship ? { ...x, card: null, mod: d.mod ?? x.mod, first: x.first || d.mod === "early-ignition", fueled: d.fueled, gauge: d.gauge, space: d.path.at(-1) ?? x.space } : x)) };
      seatPlates(box, { ...info, seatPositions: plates() }, plateText, { active: s.seat });
      drawTargets();
      drawWindow(d.note === "blocked" ? `${s.name} is blocked` : d.note === "refueled" ? `${s.name} refuels` : d.finish ? `${s.name} is over the line!` : d.mod === "brake" && !d.path.length ? `${s.name} brakes and stands still` : `${s.name} flies ${d.card || 1}${d.push ? ` and ${d.push} more` : ""}${d.mod ? ` with ${MODS[d.mod].name}` : ""}`);
      const legs = shipEl(d.ship).put && d.path.length ? 1 : d.path.length;
      if (d.note === "blocked") cue(info, "blocked");
      // Every ship's engine has its own pitch.
      if (legs) cue(info, "flight", { ms: STEP * legs, rate: 0.88 + (s.design % 5) * 0.06 });
      if (d.note === "blocked" && !reduced()) { const el = shipEl(d.ship); await el.animate([0, 5, -5, 4, 0].map((x) => ({ transform: `${css(el.pose)} translateX(${x}px)` })), { duration: 380 }).finished.catch(() => {}); }
      // A ship put down by hand is there already.
      const put = shipEl(d.ship).put && d.path.length;
      shipEl(d.ship).put = false;
      await glide(d.ship, put ? [pose(d.path.at(-1))] : d.path.map(pose), STEP);
      if (d.note === "refueled") cue(info, "refuel");
      if (d.finish) cue(info, "flyby");
      if (d.finish || d.out) { const el = shipEl(d.ship), p = el.pose, r = (p.a * Math.PI) / 180; if (!reduced()) await el.animate([{ transform: css(p), opacity: 1 }, { transform: css({ ...p, x: p.x + 190 * Math.cos(r), y: p.y + 190 * Math.sin(r) }), opacity: 0 }], { duration: 650, easing: "ease-in" }).finished.catch(() => {}); el.style.opacity = "0"; }
      await wait(d.path.length ? 160 : 420);
    }
  }
  async function run() {
    if (running) return;
    running = true;
    while (queue.length && !gone) {
      const { v, events } = queue.shift();
      try { for (const e of events) { if (gone) break; await show(e, v); } } catch (err) { console.error(err); }
      if (gone) break;
      if (v.phase === "move" && v.moving >= 0) {
        if (view.round === v.round) await present(v.moving, v.ships[v.moving].card);
        if (gone) break;
      }
      const over = (x) => x.phase === "result" || x.phase === "over";
      if (over(v) && !over(view)) cue(info, "win");
      else if (v.ships.some((s, i) => s.place < 0 && view.ships[i]?.place === 0)) cue(info, "out");
      view = v;
      draw();
      if (v.phase === "move" && v.moving >= 0 && v.targets.length) cue(info, "lit");
      // An AI player's choice stays lit long enough to be seen (the table waits for the board before it moves).
      if (v.phase === "move" && v.moving >= 0 && isAI(v.moving)) await wait(LIT_MS);
    }
    running = false;
    if (!gone && series(view) && !winShown && $(".ob-win").hidden) { clearTimeout(winTimer); winTimer = setTimeout(showWin, RESULT_MS); }
    waiters.splice(0).forEach((f) => f());
  }
  box.addEventListener("click", (e) => {
    if (e.target.closest?.("[data-next]")) ctx.skipTimer("next");
    if (e.target.closest?.(".ob-notice")) tapped?.();
    if (e.target.closest?.("[data-win]")) showWin();
    if (e.target.closest?.(".ob-win")) hideWin();
  });
  touchScroll($(".ob-list"));
  const lit = (to) => box.querySelectorAll(".ob-target").forEach((g) => g.classList.toggle("on", Number(g.dataset.to) === to));
  const letGo = moveByHand($(".ob-map"), $(".ob-field"), {
    turn: () => {
      if (!view || running || view.phase !== "move" || view.moving < 0 || !(info.controlSeats ?? []).includes(view.ships[view.moving].seat)) return null;
      const s = shape(view.map);
      const place = (to) => ({ to, x: s.spaces[to].x, y: s.spaces[to].y }), taken = view.ships.map((x) => x.space);
      // The board keeps a modifier secret, so it lights only what the card alone reaches. The ship may be dragged further: the rules know.
      return { ship: shipEl(view.moving).pose, lane: s.w, targets: view.targets.map(place), others: s.spaces.map((_, to) => to).filter((to) => !view.targets.includes(to) && !taken.includes(to)).map(place) };
    },
    follow: (p, target) => {
      if (view.moving < 0) return;
      const el = shipEl(view.moving);
      el.style.transform = css(p ? { ...p, a: target ? shape(view.map).spaces[target.to].angle : el.pose.a } : el.pose);
      lit(target?.to ?? -1);
    },
    drop: async (target, dragged) => {
      const i = view.moving, el = shipEl(i), home = el.pose;
      if (dragged) { el.put = true; el.pose = pose(target.to); el.style.transform = css(el.pose); }
      let r = await ctx.act(view.ships[i].seat, "go", { to: target.to });
      // Not there, but let go near a lit space: that one was meant.
      if (!r?.ok && target.lit && view.moving === i) { el.pose = pose(target.lit.to); el.style.transform = css(el.pose); r = await ctx.act(view.ships[i].seat, "go", { to: target.lit.to }); }
      if (!r?.ok && el.put) { el.put = false; el.pose = home; el.style.transform = css(home); }
    },
  });
  ticking = setInterval(() => { const el = $("[data-next] span"), ms = info && remainingMs(info, "next"); if (el && ms !== null) el.textContent = `(${Math.ceil(ms / 1000)})`; }, 500);

  loadSounds(ctx.assetUrl);
  loadShips(ctx.assetUrl("ships.webp"), () => { if (view && !gone) { view.ships.forEach((_, i) => shipEl(i)); if (!running) draw(); } });

  return {
    update(v, events, i) {
      const turned = view && info?.rotation !== i.rotation;
      info = i;
      sling.info?.(i);
      if (turned) { $(".ob-win").style.transform = `translate(-50%, -50%) rotate(${i.rotation ?? 0}deg)`; drawWindow(words); drawTargets(); }
      if (view) drawMap();
      if (!view) { view = v; if (!events.some((e) => e.name === "grid")) draw(); }
      else if (!events.length && !running && !queue.length) { view = v; draw(); return; }
      queue.push({ v, events });
      run();
    },
    // For looking at the track, not for playing: in Advanced, Developer settings (games-service D-459).
    settings: ({ info: now, setPrefs }) => [{ type: "toggle", developer: true, label: "Lines between the spaces", value: !!now?.prefs?.lines, hint: "Shows where each space leads, on the board and the phones. Every line is one space, straight on or to another lane.", onChange: (on) => setPrefs({ lines: on }) }],
    gesture: (seat, data) => (data?.id === "find" ? found(seat) : sling.gesture(seat, data)),
    whenIdle: () => (running || queue.length ? new Promise((r) => waiters.push(r)) : Promise.resolve()),
    destroy() { gone = true; tapped?.(); clearInterval(ticking); clearTimeout(winTimer); letGo(); sling.destroy(); waiters.splice(0).forEach((f) => f()); },
  };
}
