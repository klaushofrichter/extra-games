// The night sky on Lights On's board (E-212). Drawn once to a canvas, not per frame: faintly on every square without
// power during play, and whole over the nearly black map during Starview and when dawn finds a dark city. The stars and
// lines never move; every word turns to the board's front, the shorter way round.
import { esc } from "/shared/board-kit.js";
import { skyOf } from "/games/lights-on/assets/astro.js";

const W = 1320, H = 840, FINGER = 48, CIRCLE = 20;

/** `map`: the board's map (1320 × 840); `view`: the element that covers it with the sky; `touched()`: somebody tapped it. */
export function nightSky(box, map, { touched = () => {} } = {}) {
  const view = document.createElement("div");
  view.className = "lo-heaven";
  view.innerHTML = `<canvas class="stars"></canvas><canvas class="lines"></canvas><div class="air"></div><div class="names"></div><div class="rim"><b style="left:50%;top:26px">N</b><b style="left:26px;top:50%">E</b><b style="left:50%;top:${H - 26}px">S</b><b style="left:${W - 26}px;top:50%">W</b></div><i class="spot" hidden></i><div class="lo-info" hidden></div>`;
  map.after(view);
  const $ = (s) => view.querySelector(s), info = $(".lo-info"), spot = $(".spot");
  let key = "", sky = { things: [], figures: [] }, rot = 0, lines = true, chosen = null, url = "", gone = false;
  let turn = 0, spots = [], named = new Map(); // the words' angle, never jumping; where each name may stand
  const ruler = document.createElement("canvas").getContext("2d");

  function canvas(el, k) {
    el.width = W * k;
    el.height = H * k;
    const c = el.getContext("2d");
    c.scale(k, k);
    return c;
  }
  function drawThings(c) {
    for (const t of [...sky.things].reverse()) {
      if (t.kind === "deep") {
        const g = c.createRadialGradient(t.x, t.y, 0, t.x, t.y, t.size * 2.2);
        g.addColorStop(0, "rgba(214,226,255,.75)");
        g.addColorStop(0.4, "rgba(180,200,255,.3)");
        g.addColorStop(1, "rgba(180,200,255,0)");
        c.fillStyle = g;
        c.beginPath();
        c.arc(t.x, t.y, t.size * 2.2, 0, 7);
        c.fill();
        continue;
      }
      if (t.size > 2.4) {
        const r = t.size * (t.kind === "star" ? 3 : 2.6), g = c.createRadialGradient(t.x, t.y, 0, t.x, t.y, r);
        g.addColorStop(0, `${t.tint}90`);
        g.addColorStop(1, `${t.tint}00`);
        c.fillStyle = g;
        c.beginPath();
        c.arc(t.x, t.y, r, 0, 7);
        c.fill();
      }
      if (t.kind === "moon") {
        moon(c, t);
        continue;
      }
      if (t.name === "Saturn") {
        c.strokeStyle = t.tint;
        c.lineWidth = 1.6;
        c.beginPath();
        c.ellipse(t.x, t.y, t.size * 2.1, t.size * 0.7, -0.35, 0, 7);
        c.stroke();
      }
      c.fillStyle = t.tint;
      c.globalAlpha = t.kind === "star" ? Math.max(0.55, Math.min(1, 1.25 - (t.mag ?? 0) * 0.16)) : 1;
      c.beginPath();
      c.arc(t.x, t.y, t.size, 0, 7);
      c.fill();
      c.globalAlpha = 1;
    }
  }
  /** The Moon with its phase: the lit side toward the Sun. */
  function moon(c, t) {
    c.save();
    c.translate(t.x, t.y);
    c.rotate((t.sun * Math.PI) / 180);
    c.fillStyle = "#39414f";
    c.beginPath();
    c.arc(0, 0, t.size, 0, 7);
    c.fill();
    c.fillStyle = t.tint;
    c.beginPath();
    c.arc(0, 0, t.size, -Math.PI / 2, Math.PI / 2);
    c.ellipse(0, 0, Math.abs(1 - 2 * t.lit) * t.size, t.size, 0, Math.PI / 2, -Math.PI / 2, t.lit < 0.5);
    c.fill();
    c.restore();
  }
  function drawLines() {
    const c = canvas($(".lines"), 1.5);
    c.strokeStyle = "rgba(140,176,255,.42)";
    c.lineWidth = 1.5;
    for (const f of sky.figures)
      for (const [x, y, u, v] of f.lines) {
        // A little short of the stars, so that they stand free.
        const d = Math.hypot(u - x, v - y), k = Math.min(0.3, 7 / (d || 1));
        c.beginPath();
        c.moveTo(x + (u - x) * k, y + (v - y) * k);
        c.lineTo(u - (u - x) * k, v - (v - y) * k);
        c.stroke();
      }
  }
  // ---------- the names ----------
  // One element each, so that they turn with the board and step aside for the circle, smoothly. Everything here is
  // reckoned in the reader's frame: x to the right, y down as they see it, the map's middle at 0, 0.
  const toReader = (x, y) => {
    const a = (rot * Math.PI) / 180;
    return [(x - W / 2) * Math.cos(a) + (y - H / 2) * Math.sin(a), -(x - W / 2) * Math.sin(a) + (y - H / 2) * Math.cos(a)];
  };
  const toMap = (x, y) => {
    const a = (rot * Math.PI) / 180;
    return [W / 2 + x * Math.cos(a) - y * Math.sin(a), H / 2 + x * Math.sin(a) + y * Math.cos(a)];
  };
  const RIM = [[W / 2, 26], [26, H / 2], [W / 2, H - 26], [W - 26, H / 2]];
  const clash = (p, q) => Math.abs(p.x - q.x) < p.w + q.w && Math.abs(p.y - q.y) < p.h + q.h;
  /** Where a name may stand beside its star, `gap` away from its middle: below, above, right, left; whole on the map. */
  function beside(px, py, w, h, gap) {
    const flat = Math.abs(rot) === 90, halfW = (flat ? H : W) / 2 - w - 6, halfH = (flat ? W : H) / 2 - h - 4;
    const at = [[0, gap + h], [0, -gap - h], [gap + w, 0], [-gap - w, 0]].map(([dx, dy]) => ({ x: Math.max(-halfW, Math.min(halfW, px + dx)), y: Math.max(-halfH, Math.min(halfH, py + dy)), w, h }));
    // Pushed back from the edge it must not lie on the star itself.
    return at.filter((p) => Math.abs(p.x - px) >= w + gap - 1 || Math.abs(p.y - py) >= h + gap - 1);
  }
  function placeNames() {
    const taken = RIM.map(([x, y]) => { const [qx, qy] = toReader(x, y); return { x: qx, y: qy, w: 13, h: 13 }; });
    spots = [];
    const put = (key, text, t, cls, font, color, { gap = null, must = false } = {}) => {
      ruler.font = font;
      const w = ruler.measureText(text).width / 2 + 5, h = 10, [px, py] = toReader(t.x, t.y);
      const at = gap === null ? [0, 22, -22, 40, -40].map((dy) => ({ x: px, y: py + dy, w, h })) : beside(px, py, w, h, gap).slice(0, must ? 4 : 2);
      const p = at.find((q) => !taken.some((x) => clash(q, x))) ?? (must ? at.at(-1) : null);
      if (!p) return;
      taken.push(p);
      spots.push({ key, text, t, cls, font, color, p, px, py });
    };
    for (const t of sky.things) if (t.kind === "planet" || t.kind === "moon") put(t.name, t.name, t, "", "700 17px system-ui, sans-serif", t.tint, { gap: t.size + 5, must: true });
    for (const t of sky.things) if (t.kind === "star" && t.known && t.mag < 1.3) put(t.name, t.name, t, "", "600 14px system-ui, sans-serif", "#e4ebff", { gap: 7 });
    if (lines) for (const f of sky.figures) put(`figure ${f.name}`, f.name.toUpperCase(), f, "figure", "600 13px Georgia, serif", "rgba(150,184,255,.85)");
    for (const t of sky.things) if ((t.kind === "deep" && t.size > 4.6) || (t.kind === "star" && t.known && t.mag >= 1.3 && t.mag < 2.1)) put(t.name, t.name, t, "", "500 13px system-ui, sans-serif", t.kind === "deep" ? "#b9c8f5" : "#bfcae6", { gap: 5 });
  }
  /** Draw the names where they stand; the one with the circle steps aside, others that the circle would cross go faint. */
  function drawNames() {
    placeNames();
    const keep = new Set();
    let own = null;
    const c = chosen && toReader(chosen.x, chosen.y);
    for (const n of spots) {
      let p = n.p, dim = false;
      if (chosen && n.t === chosen) {
        const others = [...spots.filter((o) => o !== n).map((o) => o.p), ...RIM.map(([x, y]) => { const [qx, qy] = toReader(x, y); return { x: qx, y: qy, w: 13, h: 13 }; })];
        const ways = beside(n.px, n.py, p.w, p.h, CIRCLE + 6).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));
        own = p = ways.find((q) => !others.some((o) => clash(q, o))) ?? ways[0] ?? p;
      } else if (c) dim = Math.abs(p.x - c[0]) < p.w + CIRCLE && Math.abs(p.y - c[1]) < p.h + CIRCLE;
      let el = named.get(n.key);
      const fresh = !el;
      if (fresh) {
        el = document.createElement("span");
        el.textContent = n.text;
        el.dataset.name = n.t.name;
        el.className = n.cls;
        el.style.font = n.font;
        el.style.color = n.color;
        named.set(n.key, el);
        $(".names").appendChild(el);
      }
      const [x, y] = toMap(p.x, p.y);
      el.classList.toggle("dim", dim);
      el.classList.toggle("chosen", n.t === chosen);
      el.style.transform = `translate(-50%, -50%) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${turn}deg)`;
      keep.add(n.key);
    }
    for (const [key, el] of named) if (!keep.has(key)) named.delete(key), el.remove();
    return own;
  }

  function tell() {
    const t = chosen, own = key ? drawNames() : null, was = info.hidden;
    info.hidden = spot.hidden = !t;
    if (!t) return;
    spot.style.transform = `translate(${t.x}px, ${t.y}px)`;
    info.innerHTML = `<b>${esc(t.name)}</b><span>${esc(t.what)}</span>${t.far ? `<p>${esc(t.far)}</p>` : ""}${t.fact ? `<p>${esc(t.fact)}</p>` : ""}`;
    // Above it as the reader sees it, or below, and beyond its name; always whole on the map.
    const w = info.offsetWidth / 2, h = info.offsetHeight / 2, flat = Math.abs(rot) === 90, halfW = (flat ? H : W) / 2 - w - 6, halfH = (flat ? W : H) / 2 - h - 6;
    const [px, py] = toReader(t.x, t.y), side = (up) => py + (up ? -1 : 1) * (h + CIRCLE + 12 + (own && (up ? own.y < py - 9 : own.y > py + 9) ? 24 : 0));
    const free = [true, false].filter((up) => Math.abs(side(up)) <= halfH), away = own ? own.y > py : true;
    const up = free.length === 2 ? away : (free[0] ?? py > 0);
    const [x, y] = toMap(Math.max(-halfW, Math.min(halfW, px)), Math.max(-halfH, Math.min(halfH, side(up))));
    if (was) info.style.transition = "none"; // a new card appears in its place; an open one glides and turns
    info.style.transform = `translate(-50%, -50%) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${turn}deg)`;
    if (was) void info.offsetWidth, (info.style.transition = "");
  }

  return {
    element: view,
    /** Between the stars and their names: what flies through the sky. */
    air: $(".air"),
    /** The moment and the place; drawn only when they change. */
    set(place) {
      const k = `${place.at}:${place.lat}:${place.lon}`;
      if (k === key) return;
      key = k;
      sky = skyOf(place, W, H);
      view.skyThings = sky.things; // for the browser check
      drawThings(canvas($(".stars"), 1.5));
      drawLines();
      chosen = null;
      tell();
      // The same stars behind the dark squares.
      const small = document.createElement("canvas");
      drawThings(canvas(small, 1));
      small.toBlob((b) => {
        if (gone || !b) return;
        if (url) URL.revokeObjectURL(url);
        url = URL.createObjectURL(b);
        box.style.setProperty("--stars", `url("${url}")`);
      });
    },
    face(r) {
      if (r === rot) return;
      turn += ((((r - turn) % 360) + 540) % 360) - 180;
      rot = r;
      view.style.setProperty("--turn", `${turn}deg`);
      tell();
    },
    lines(on) {
      if (on === lines) return;
      lines = on;
      view.classList.toggle("bare", !on);
      if (key) tell();
    },
    close() {
      chosen = null;
      tell();
    },
    /** A tap at a point of the map: the nearest thing within a finger's width, brighter ones a little nearer. */
    tap(x, y) {
      let best = null, near = FINGER;
      for (const t of sky.things) {
        const d = Math.hypot(t.x - x, t.y - y) - t.size * 1.5;
        if (d < near) (near = d), (best = t);
      }
      chosen = best === chosen ? null : best;
      tell();
      touched();
    },
    destroy() {
      gone = true;
      if (url) URL.revokeObjectURL(url);
    },
  };
}
