// What lies still on the map, painted together (E-306): sixty tiles and forty soft clouds, each a layer of its own, took an
// older phone more than twice as long as a frame may last whenever the map moved. A few larger pictures only have to move.
const SIDE = 6; // tiles along a sheet's side: large enough to be few, small enough for every phone's canvas

/**
 * The land on sheets of 6 by 6 tiles.
 * @param {HTMLElement} parent  @param {number} unit  a tile's side in the map's px; its picture is 1 px wider all round
 */
export function sheets(parent, unit) {
  const all = new Map(), wide = SIDE * unit + 2;
  /** The sheet for x, y (made or made finer where `width` asks for it), and where the tile's picture begins on it. */
  function find(x, y, width) {
    const sx = Math.floor(x / SIDE), sy = Math.floor(y / SIDE), k = `${sx},${sy}`;
    let s = all.get(k);
    if (width && (!s || s.width < width)) {
      const c = document.createElement("canvas"), g = c.getContext("2d");
      c.className = "cq-sheet";
      c.width = c.height = Math.ceil((wide * width) / (unit + 2));
      Object.assign(c.style, { left: `${(sx * SIDE - 0.5) * unit - 1}px`, top: `${(sy * SIDE - 0.5) * unit - 1}px`, width: `${wide}px`, height: `${wide}px` });
      if (s) { g.drawImage(s.c, 0, 0, c.width, c.height); drop(s); }
      parent.prepend(c);
      all.set(k, (s = { c, g, width }));
    }
    const px = s && s.c.width / wide;
    return s && { ...s, px, u: Math.round((x - sx * SIDE) * unit * px), v: Math.round((y - sy * SIDE) * unit * px) };
  }
  const drop = (s) => { s.c.remove(); s.c.width = s.c.height = 0; };
  return {
    put(x, y, picture) { const { g, u, v, width } = find(x, y, picture.width); g.drawImage(picture, u, v, width, width); },
    clear(x, y) { const s = find(x, y); if (s) s.g.clearRect(s.u + Math.round(s.px), s.v + Math.round(s.px), Math.round(unit * s.px), Math.round(unit * s.px)); },
    remove() { all.forEach(drop); all.clear(); },
  };
}

// A cloud: two soft circles on a square of 1.8 tiles. Where its middle is, and its colours from there to the rim.
const WIDE = 1.8, FINE = 32; // px for a tile: enough for something this soft
const CLOUD = [[0.66, 0.6, [[0, 205, 222, 229, 0.6], [0.8, 205, 222, 229, 0]]], [0.44, 0.46, [[0, 250, 253, 255, 0.8], [0.48, 232, 241, 245, 0.55], [1, 225, 236, 240, 0]]]];
/**
 * Mist that stands still, on one canvas.
 * @param {HTMLElement} parent  @param {number} unit  @param {[number, number, number][]} list  x, y, how thick (0 to 1)  @param {number} tone  how bright
 */
export function clouds(parent, unit, list, tone) {
  const c = document.createElement("canvas"), g = c.getContext("2d"), span = (i) => { const v = list.map((m) => m[i]); return [Math.min(...v) - 1, Math.max(...v) + 2]; };
  const [x0, x1] = span(0), [y0, y1] = span(1);
  c.className = "cq-sheet";
  c.width = (x1 - x0) * FINE; c.height = (y1 - y0) * FINE;
  Object.assign(c.style, { left: `${(x0 - 0.5) * unit}px`, top: `${(y0 - 0.5) * unit}px`, width: `${(x1 - x0) * unit}px`, height: `${(y1 - y0) * unit}px` });
  for (const [x, y, thick] of list) {
    g.setTransform(FINE, 0, 0, FINE, (x - x0 + 0.5) * FINE, (y - y0 + 0.5) * FINE);
    g.rotate((((x * 73 + y * 137) % 8) * Math.PI) / 4); // no two neighbours alike
    g.globalAlpha = thick;
    for (const [px, py, stops] of CLOUD) {
      const u = (px - 0.5) * WIDE, v = (py - 0.5) * WIDE, far = Math.min(px, 1 - px, py, 1 - py) * WIDE, fill = g.createRadialGradient(u, v, 0, u, v, far);
      for (const [at, r, gr, b, a] of stops) fill.addColorStop(at, `rgba(${[r, gr, b].map((w) => Math.min(255, Math.round(w * tone))).join()}, ${a})`);
      g.fillStyle = fill;
      g.beginPath(); g.arc(u, v, far, 0, 7); g.fill();
    }
  }
  parent.appendChild(c);
  return c;
}
