// Copper Pipes phone (E-088, E-089): the board around your front, turned the way you sit at the table, and your three
// fittings on a brass tray (seen by nobody else). Tap a fitting to pick it; tap it again, swipe across it, or use the
// arrows to turn it. The map shows it on the cell your front faces, where your steam would go and how it would end,
// and what it does to other fronts there. Place puts it on the board. "Whole board" shows all of it.
import { esc, useStyles } from "/shared/board-kit.js";
import { BOILER, CELLS, cellXY, fittingSVG, hexPoints, matchingFor, portXY, routePath } from "/games/copper-pipes/assets/geometry.js";

const R = 40;
const ROT = { south: 0, west: 90, north: 180, east: -90 };
const SAY = {
  running: (n) => `Your steam goes ${n} pipe${n === 1 ? "" : "s"} and waits.`,
  vented: () => "It vents at the rim: your front is out.",
  burst: () => "It bursts against another front: out, and half your pipe lost.",
  sealed: () => "Into the Boiler: your pipe counts double.",
};
const SAY_SURVIVAL = { ...SAY, burst: () => "It bursts against another front: your front is out.", sealed: () => "It runs into the Boiler: your front is out." };
const OTHER = { vented: "vents", burst: "bursts", sealed: "goes into the Boiler" };

export function mount(root, ctx) {
  useStyles("/games/copper-pipes/deck.css");
  const asset = (p) => ctx.assetUrl?.(p) ?? `/games/copper-pipes/assets/${p}`;
  root.innerHTML = `<div class="cpd">
    <div class="card cpd-status"><div class="eyebrow cpd-sub"></div><div class="display cpd-big"></div><div class="cpd-say"></div></div>
    <div class="cpd-mapbox"><svg class="cpd-map" viewBox="-150 -150 300 300" aria-hidden="true"><g class="cpd-turn"><g class="cpd-cells"></g><g class="cpd-tiles"></g><g class="cpd-trails"></g><g class="cpd-ghost"></g><g class="cpd-marks"></g></g></svg>
      <button type="button" class="cpd-zoom">Whole board</button></div>
    <div class="cpd-tray" style="--brass:url('${asset("brass.webp")}')"></div>
    <div class="cpd-actions"><button type="button" class="cpd-left" aria-label="Turn left">⟲</button><button type="button" class="primary cpd-place">Place</button><button type="button" class="cpd-right" aria-label="Turn right">⟳</button></div>
  </div>`;
  const $ = (s) => root.querySelector(s);
  let view = null, info = null, picked = null, sending = false, whole = false, gone = false;
  const rots = new Map();
  const rotOf = (id) => rots.get(id) ?? 0;
  const off = new AbortController();
  const colorOf = (seat) => info?.players?.find((p) => p.seat === seat)?.color ?? "#ffd27a";

  const preview = () => (picked === null || !view?.previews ? null : view.previews.find((p) => p.id === picked && p.rot === rotOf(picked)) ?? null);

  function render() {
    const v = view;
    // Nothing to draw before the first view, or after the phone moved on (a placement answered late).
    if (!v || gone || !$(".cpd-big")) return;
    const me = v.fronts[v.seat];
    if (!me) return;
    const name = (x) => esc(v.names[x] ?? "?");
    if (picked !== null && !v.hand.includes(picked)) picked = null;
    if (picked === null && v.myTurn && v.hand.length) picked = v.hand[0];
    const pts = (n) => `${n} point${n === 1 ? "" : "s"}`;
    const sub = v.teams ? `Team ${pts(v.sideScores[v.seat])} · you ${v.scores[v.seat]} · pipe ${me.len}` : `${pts(v.scores[v.seat])} · pipe ${me.len}`;
    let big;
    if (v.phase === "over") big = v.winners.includes(v.seat) ? "You win!" : `${v.winners.map(name).join(" and ")} ${v.winners.length === 1 ? "wins" : "win"}`;
    else if (me.status !== "running") big = me.status === "sealed" ? "Sealed in the Boiler" : me.status === "vented" ? "Your front vented" : "Your front burst";
    else if (v.myTurn) big = "Your turn";
    else if (!v.hand.length) big = "No fittings left";
    else big = `${name(v.turn)} is placing`;
    $(".cpd-big").innerHTML = big;
    $(".cpd-sub").textContent = sub;
    $(".cpd-status").classList.toggle("go", !!v.myTurn);
    const pv = preview();
    const mine = pv?.moves.find((m) => m.seat === v.seat);
    const say = v.mode === "survival" ? SAY_SURVIVAL : SAY;
    const others = pv ? pv.moves.filter((m) => m.seat !== v.seat && m.end !== "running") : [];
    let words = "";
    if (v.myTurn && mine) words = `${say[mine.end](mine.path.length)}${others.map((m) => ` ${v.names[m.seat]} ${OTHER[m.end]}.`).join("")}`;
    else if (me.status === "running" && v.phase === "playing") words = v.hand.length ? "Your fittings wait on the tray." : "Your turns pass until the game ends.";
    $(".cpd-say").textContent = words;
    $(".cpd-say").className = `cpd-say ${v.myTurn && mine ? mine.end : ""}`;

    // The map around your front (or the whole board), turned as you sit.
    const focus = whole || me.status !== "running" ? BOILER : me.cell;
    const [fx, fy] = cellXY(focus, R);
    // As the player sees the board: their own edge at the bottom of the phone.
    const turn = -(ROT[info?.viewEdge] ?? 0);
    const scale = whole || me.status !== "running" ? 0.43 : 1;
    $(".cpd-turn").setAttribute("transform", `rotate(${turn}) scale(${scale}) translate(${(-fx).toFixed(1)} ${(-fy).toFixed(1)})`);
    let cells = "", tiles = "";
    CELLS.forEach((_, c) => {
      const [x, y] = cellXY(c, R);
      if (scale === 1 && Math.hypot(x - fx, y - fy) > 250) return;
      if (c === BOILER) cells += `<circle class="cpd-boiler" cx="${x}" cy="${y}" r="${R * 0.92}"/><circle class="cpd-dial" cx="${x}" cy="${y}" r="${R * 0.45}"/>`;
      else cells += `<polygon class="cpd-cell${c === me.cell && me.status === "running" ? " target" : ""}" points="${hexPoints(R * 0.96, x, y)}"/>`;
      const p = v.board[c];
      if (p) tiles += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})">${fittingSVG(matchingFor(p.id, p.rot), R)}</g>`;
    });
    $(".cpd-cells").innerHTML = cells;
    $(".cpd-tiles").innerHTML = tiles;
    $(".cpd-trails").innerHTML = v.order
      .filter((x) => v.fronts[x].trail.length)
      .map((x) => `<path class="cpd-trail" d="${routePath(v.fronts[x].trail, R)}" style="--c:${colorOf(x)}"/>`)
      .join("");
    // The fitting you hold, on your cell, and where your steam (and any other front there) would go.
    let ghost = "";
    if (v.myTurn && picked !== null) {
      const [x, y] = cellXY(me.cell, R);
      ghost += `<g class="cpd-held" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})">${fittingSVG(matchingFor(picked, rotOf(picked)), R)}</g>`;
      if (mine?.path.length) ghost += `<path class="cpd-route ${mine.end}" d="${routePath(mine.path, R)}"/>`;
      for (const m of others) if (m.path.length) ghost += `<path class="cpd-route other" d="${routePath(m.path, R)}" style="--c:${colorOf(m.seat)}"/>`;
    }
    $(".cpd-ghost").innerHTML = ghost;
    let marks = "";
    for (const x of v.order) {
      const f = v.fronts[x];
      if (f.status !== "running") continue;
      const [cx, cy] = cellXY(f.cell, R), [px, py] = portXY(f.side, R);
      marks += `<circle class="cpd-front${x === v.seat ? " me" : ""}" cx="${(cx + px).toFixed(1)}" cy="${(cy + py).toFixed(1)}" r="${x === v.seat ? 9 : 7}" style="--c:${colorOf(x)}"/>`;
    }
    $(".cpd-marks").innerHTML = marks;
    $(".cpd-zoom").textContent = whole ? "Close up" : "Whole board";
    $(".cpd-zoom").hidden = me.status !== "running";

    // The tray: each fitting turned as it would be placed, and as you see the board.
    const tray = v.hand
      .map((id) => `<button type="button" class="cpd-fit${id === picked ? " on" : ""}" data-id="${id}" aria-label="Fitting, turned ${rotOf(id)} times"><svg viewBox="-46 -46 92 92"><g transform="rotate(${turn})">${fittingSVG(matchingFor(id, rotOf(id)), 42)}</g></svg></button>`)
      .join("");
    $(".cpd-tray").innerHTML = tray || `<div class="cpd-empty">${me.status === "running" && v.phase === "playing" ? "No fittings left" : "—"}</div>`;
    $(".cpd-place").disabled = !(v.myTurn && picked !== null && !sending);
    $(".cpd-left").disabled = $(".cpd-right").disabled = picked === null || !v.myTurn;
    $(".cpd-actions").hidden = !v.myTurn;
  }

  function turnPicked(by) {
    if (picked === null) return;
    rots.set(picked, (rotOf(picked) + by + 6) % 6);
    ctx.vibrate?.(8);
    render();
  }

  // Swipe across the picked fitting to turn it: a sixth for every 40 px, to the right clockwise.
  let swipe = null;
  root.addEventListener("pointerdown", (e) => {
    const fit = e.target.closest(".cpd-fit");
    swipe = fit ? { id: Number(fit.dataset.id), x: e.clientX, done: 0 } : null;
  }, { signal: off.signal });
  root.addEventListener("pointermove", (e) => {
    if (!swipe || swipe.id !== picked) return;
    const steps = Math.trunc((e.clientX - swipe.x) / 40);
    if (steps !== swipe.done) {
      turnPicked(steps - swipe.done);
      swipe.done = steps;
    }
  }, { signal: off.signal });

  root.addEventListener("click", async (e) => {
    const fit = e.target.closest(".cpd-fit");
    if (fit) {
      const swiped = swipe?.done;
      swipe = null;
      if (swiped) return; // the swipe turned it already
      const id = Number(fit.dataset.id);
      if (id === picked) turnPicked(1);
      else {
        picked = id;
        render();
      }
      return;
    }
    if (e.target.closest(".cpd-zoom")) {
      whole = !whole;
      return render();
    }
    if (e.target.closest(".cpd-left")) return turnPicked(-1);
    if (e.target.closest(".cpd-right")) return turnPicked(1);
    if (e.target.closest(".cpd-place") && view?.myTurn && picked !== null && !sending) {
      sending = true;
      render();
      const r = await ctx.send("place", { id: picked, rot: rotOf(picked), move: view.moveNo });
      sending = false;
      if (r?.ok) ctx.vibrate?.(30);
      render();
    }
  }, { signal: off.signal });

  return {
    update(v, _events, i) {
      view = v;
      info = i;
      render();
    },
    destroy() {
      gone = true;
      off.abort();
    },
  };
}
