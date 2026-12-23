// The ships' designs (E-231): ships.webp holds them side by side, nose to the right, with the painted parts in magenta.
// `shipURL` gives one in a player's colour. Made by scripts/orbit-burn-ships.py, in this order.
export const SHIPS = [
  { name: "Needle", l: 0.98, w: 0.7 }, { name: "Arrowhead", l: 0.86, w: 0.98 }, { name: "Twin Hull", l: 0.98, w: 0.64 }, { name: "Pincer", l: 0.98, w: 0.85 }, { name: "Tug", l: 0.92, w: 0.98 },
  { name: "Fork", l: 0.98, w: 0.72 }, { name: "Outrigger", l: 0.96, w: 0.98 }, { name: "Hammerhead", l: 0.98, w: 0.73 }, { name: "Beetle", l: 0.98, w: 0.77 }, { name: "Scrapper", l: 0.98, w: 0.89 },
];
const CELL = 256;
let sheet = null, loading = null;
const made = new Map();
/** Loads the picture once; `then` runs when the ships can be drawn. */
export function loadShips(url, then) {
  loading ??= new Promise((done) => { const i = new Image(); i.onload = () => done((sheet = i)); i.onerror = () => done(null); i.src = url; });
  loading.then((i) => i && then());
}
/** A design in a colour as a picture's address, `size` pixels square; `glow`: with a rim of light, for the dark track. */
export function shipURL(design, color, size = 192, glow = false) {
  if (!sheet) return "";
  const key = `${design}${color}${size}${glow}`;
  if (made.has(key)) return made.get(key);
  const c = Object.assign(document.createElement("canvas"), { width: CELL, height: CELL }), x = c.getContext("2d", { willReadFrequently: true });
  x.fillStyle = color;
  x.fillRect(0, 0, 1, 1);
  const paint = x.getImageData(0, 0, 1, 1).data;
  x.clearRect(0, 0, CELL, CELL);
  x.drawImage(sheet, (design % 5) * CELL, Math.floor(design / 5) * CELL, CELL, CELL, 0, 0, CELL, CELL);
  const img = x.getImageData(0, 0, CELL, CELL), p = img.data;
  for (let i = 0; i < p.length; i += 4) {
    // Magenta is red and blue without green: how much of it there is says how much paint.
    const g = p[i + 1], much = Math.min(p[i], p[i + 2]) - g;
    for (let k = 0; k < 3; k++) p[i + k] = much > 18 ? g * 0.92 + (much * (glow ? 1.55 : 1.2) * paint[k]) / 255 : p[i + k] * (glow ? 1.45 : 1.1);
  }
  x.putImageData(img, 0, 0);
  const out = Object.assign(document.createElement("canvas"), { width: size, height: size }), o = out.getContext("2d");
  o.imageSmoothingQuality = "high";
  if (glow) { o.shadowColor = color; o.shadowBlur = size * 0.05; }
  o.drawImage(c, 0, 0, size, size);
  const url = out.toDataURL("image/webp", 0.92);
  made.set(key, url);
  return url;
}
/** How large to draw a design on a track whose lanes are `lane` wide: no wider than a lane, no longer than a space. */
export const shipSize = (design, lane) => Math.min((1.9 * lane) / SHIPS[design].l, (1.04 * lane) / SHIPS[design].w);
/** A ship as an SVG picture around 0,0. */
export const shipImage = (design, color, size) => `<image href="${shipURL(design, color, 160, true)}" x="${-size / 2}" y="${-size / 2}" width="${size}" height="${size}"/>`;
