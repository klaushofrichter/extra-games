// Copper Pipes phone (E-088): the board around your front, turned the way you sit at the table, and your three
// fittings on a brass tray. Tap a fitting to pick it, tap it again (or the arrows) to turn it; the map shows it on the
// cell your front faces, where your steam would go and how it would end. Place puts it on the board.
import { esc, useStyles } from "/shared/board-kit.js";
import { BOILER, CELLS, cellXY, fittingSVG, hexPoints, matchingFor, portXY } from "/games/copper-pipes/assets/geometry.js";

const R = 40;
const ROT = { south: 0, west: 90, north: 180, east: -90 };
const SAY = {
  running: (n) => `Your steam goes ${n} pipe${n === 1 ? "" : "s"} and waits.`,
  vented: () => "It vents at the rim: your front is out.",
  burst: () => "It bursts against another front: out, and half your pipe lost.",
  sealed: () => "Sealed in the Boiler: your pipe counts double.",
};
const SAY_SURVIVAL = { ...SAY, burst: () => "It bursts against another front: your front is out.", sealed: () => "It runs into the Boiler: your front is out." };

export function mount(root, ctx) {
  useStyles("/games/copper-pipes/deck.css");
  root.innerHTML = `<div class="cpd">
    <div class="card cpd-status"><div class="eyebrow cpd-sub"></div><div class="display cpd-big"></div><div class="cpd-say"></div></div>
    <svg class="cpd-map" viewBox="-150 -150 300 300" aria-hidden="true"><g class="cpd-turn"><g class="cpd-cells"></g><g class="cpd-tiles"></g><g class="cpd-ghost"></g><g class="cpd-marks"></g></g></svg>
    <div class="cpd-tray"></div>
    <div class="cpd-actions"><button type="button" class="cpd-left" aria-label="Turn left">⟲</button><button type="button" class="primary cpd-place">Place</button><button type="button" class="cpd-right" aria-label="Turn right">⟳</button></div>
  </div>`;
  const $ = (s) => root.querySelector(s);
  let view = null, info = null, picked = null, sending = false;
  const rots = new Map();
  const off = new AbortController();
  const rotOf = (id) => rots.get(id) ?? 0;

  function preview() {
    if (picked === null || !view?.previews) return null;
    return view.previews.find((p) => p.id === picked && p.rot === rotOf(picked)) ?? null;
  }

  function render() {
    const v = view;
    if (!v) return;
    const me = v.fronts[v.seat];
    const name = (x) => esc(v.names[x] ?? "?");
    if (picked !== null && !v.hand.includes(picked)) picked = null;
    if (picked === null && v.myTurn && v.hand.length) picked = v.hand[0];
    // The status.
    const pts = (n) => `${n} point${n === 1 ? "" : "s"}`;
    let big, sub = v.teams ? `Team ${pts(v.sideScores[v.seat])} · you ${v.scores[v.seat]}` : `${pts(v.scores[v.seat])} · pipe ${me.len}`;
    if (v.phase === "over") big = v.winners.includes(v.seat) ? "You win!" : `${v.winners.map(name).join(" and ")} ${v.winners.length === 1 ? "wins" : "win"}`;
    else if (me.status !== "running") big = me.status === "sealed" ? "Sealed in the Boiler" : me.status === "vented" ? "Your front vented" : "Your front burst";
    else if (v.myTurn) big = "Your turn";
    else big = `${name(v.turn)} is placing`;
    $(".cpd-big").innerHTML = big;
    $(".cpd-sub").textContent = sub;
    $(".cpd-status").classList.toggle("go", !!v.myTurn);
    const pv = preview();
    const mine = pv?.moves.find((m) => m.seat === v.seat);
    const say = v.mode === "survival" ? SAY_SURVIVAL : SAY;
    const others = pv ? pv.moves.filter((m) => m.seat !== v.seat && m.end !== "running") : [];
    $(".cpd-say").textContent = v.myTurn && mine ? `${say[mine.end](mine.path.length)}${others.length ? ` ${others.map((m) => `${v.names[m.seat]}: ${m.end === "sealed" ? "into the Boiler" : m.end}.`).join(" ")}` : ""}` : v.myTurn ? "" : me.status === "running" ? "Your fittings wait on the tray." : "";

    // The map around your front, turned as you sit.
    const focus = me.status === "running" ? me.cell : BOILER;
    const [fx, fy] = cellXY(focus, R);
    const turn = ROT[info?.viewEdge] ?? 0;
    $(".cpd-turn").setAttribute("transform", `rotate(${turn}) translate(${(-fx).toFixed(1)} ${(-fy).toFixed(1)})`);
    let cells = "", tiles = "";
    CELLS.forEach((_, c) => {
      const [x, y] = cellXY(c, R);
      if (Math.hypot(x - fx, y - fy) > 260) return;
      if (c === BOILER) cells += `<circle class="cpd-boiler" cx="${x}" cy="${y}" r="${R * 0.9}"/>`;
      else cells += `<polygon class="cpd-cell${c === me.cell && me.status === "running" ? " target" : ""}" points="${hexPoints(R * 0.97, x, y)}"/>`;
      const p = v.board[c];
      if (p) tiles += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})">${fittingSVG(matchingFor(p.id, p.rot), R, { glow: glowAt(v, c) })}</g>`;
    });
    $(".cpd-cells").innerHTML = cells;
    $(".cpd-tiles").innerHTML = tiles;
    // The fitting you hold, on your cell, and where your steam would go.
    let ghost = "";
    if (v.myTurn && picked !== null) {
      const [x, y] = cellXY(me.cell, R);
      ghost += `<g class="cpd-held" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})">${fittingSVG(matchingFor(picked, rotOf(picked)), R)}</g>`;
      if (mine) ghost += `<path class="cpd-route ${mine.end}" d="${route(mine.path)}"/>`;
    }
    $(".cpd-ghost").innerHTML = ghost;
    let marks = "";
    for (const x of v.order) {
      const f = v.fronts[x];
      if (f.status !== "running") continue;
      const [cx, cy] = cellXY(f.cell, R), [px, py] = portXY(f.side, R);
      marks += `<circle class="cpd-front${x === v.seat ? " me" : ""}" cx="${(cx + px).toFixed(1)}" cy="${(cy + py).toFixed(1)}" r="${x === v.seat ? 9 : 7}" style="--c:${info?.players?.find((p) => p.seat === x)?.color ?? "#fff"}"/>`;
    }
    $(".cpd-marks").innerHTML = marks;

    // The tray.
    $(".cpd-tray").innerHTML = v.hand
      .map((id) => `<button type="button" class="cpd-fit${id === picked ? " on" : ""}" data-id="${id}" aria-label="Fitting"><svg viewBox="-46 -46 92 92"><g transform="rotate(${turn})">${fittingSVG(matchingFor(id, rotOf(id)), 42)}</g></svg></button>`)
      .join("") || `<div class="cpd-empty">${me.status === "running" ? "No fittings left: your turns pass." : ""}</div>`;
    const can = !!v.myTurn && picked !== null && !sending;
    $(".cpd-place").disabled = !can;
    $(".cpd-left").disabled = $(".cpd-right").disabled = picked === null || !v.myTurn;
    $(".cpd-actions").hidden = !v.myTurn;
  }

  /** The SVG path through the given pipes (map coordinates). */
  function route(path) {
    return path
      .map(([cell, a, b], i) => {
        const [x, y] = cellXY(cell, R), [ax, ay] = portXY(a, R), [bx, by] = portXY(b, R);
        return `${i ? "L" : "M"}${(x + ax).toFixed(1)} ${(y + ay).toFixed(1)}Q${x.toFixed(1)} ${y.toFixed(1)} ${(x + bx).toFixed(1)} ${(y + by).toFixed(1)}`;
      })
      .join("");
  }

  function turnPicked(by) {
    if (picked === null) return;
    rots.set(picked, (rotOf(picked) + by + 6) % 6);
    render();
  }

  root.addEventListener("click", async (e) => {
    const fit = e.target.closest(".cpd-fit");
    if (fit) {
      const id = Number(fit.dataset.id);
      if (id === picked) turnPicked(1);
      else {
        picked = id;
        render();
      }
      return;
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
      off.abort();
    },
  };
}

/** The pipes of a cell that carry a front's steam, in its player's colour. */
function glowAt(v, cell) {
  const g = {};
  for (const x of v.order) for (const [c, a, b] of v.fronts[x].trail) if (c === cell) g[`${a}-${b}`] = "#ffd27a";
  return g;
}

