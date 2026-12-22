// The night sky on Lights On's board (E-212). Drawn once to a canvas, not per frame: faintly on every square without
// power during play, and whole over the nearly black map during Skywatch and when dawn finds a dark city. The stars and
// lines never move; every word turns to the board's front.
import { esc } from "/shared/board-kit.js";
import { skyOf } from "/games/lights-on/assets/astro.js";

const W = 1320, H = 840, FINGER = 48;

/** `map`: the board's map (1320 × 840); `view`: the element that covers it with the sky; `touched()`: somebody tapped it. */
export function nightSky(box, map, { touched = () => {} } = {}) {
  const view = document.createElement("div");
  view.className = "lo-heaven";
  view.innerHTML = `<canvas class="stars"></canvas><canvas class="lines"></canvas><canvas class="names"></canvas><div class="rim"><b style="left:50%;top:26px">N</b><b style="left:26px;top:50%">E</b><b style="left:50%;top:${H - 26}px">S</b><b style="left:${W - 26}px;top:50%">W</b></div><i class="spot" hidden></i><div class="lo-info" hidden></div>`;
  map.after(view);
  const $ = (s) => view.querySelector(s), info = $(".lo-info"), spot = $(".spot");
  let key = "", sky = { things: [], figures: [] }, rot = 0, lines = true, chosen = null, url = "", gone = false;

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
    drawNames();
  }
  /** Names, turned to the reader, each where no other is: planets first, then figures, the brightest stars, clusters. */
  function drawNames() {
    const c = canvas($(".names"), 1.5), a = (rot * Math.PI) / 180, taken = [];
    c.textAlign = "center";
    c.textBaseline = "middle";
    const flat = Math.abs(rot) === 90, halfW = (flat ? H : W) / 2, halfH = (flat ? W : H) / 2;
    // A point of the map in the reader's frame, the map's middle at 0, 0.
    const seen = (x, y) => [(x - W / 2) * Math.cos(a) + (y - H / 2) * Math.sin(a), -(x - W / 2) * Math.sin(a) + (y - H / 2) * Math.cos(a)];
    const put = (text, x, y, off, font, color, must = false) => {
      c.font = font;
      const w = c.measureText(text).width / 2 + 5, h = 10, [px, py] = seen(x, y);
      for (const dy of off) {
        const qx = Math.max(-halfW + w + 8, Math.min(halfW - w - 8, px)), qy = Math.max(-halfH + 14, Math.min(halfH - 14, py + dy));
        const hit = taken.some((t) => Math.abs(t[0] - qx) < t[2] + w && Math.abs(t[1] - qy) < t[3] + h);
        if (hit && !(must && dy === off.at(-1))) continue;
        taken.push([qx, qy, w, h]);
        c.save();
        c.translate(W / 2, H / 2);
        c.rotate(a);
        c.fillStyle = color;
        c.shadowColor = "#02050a";
        c.shadowBlur = 5;
        c.fillText(text, qx, qy);
        c.restore();
        return;
      }
    };
    // The letters on the rim keep their place.
    for (const [x, y] of [[W / 2, 26], [26, H / 2], [W / 2, H - 26], [W - 26, H / 2]]) taken.push([...seen(x, y), 13, 13]);
    for (const t of sky.things) if (t.kind === "planet" || t.kind === "moon") put(t.name, t.x, t.y, [t.size + 15, -t.size - 15], "700 17px system-ui, sans-serif", t.tint, true);
    for (const t of sky.things) if (t.kind === "star" && t.known && t.mag < 1.3) put(t.name, t.x, t.y, [17, -17], "600 14px system-ui, sans-serif", "#e4ebff");
    if (lines) for (const f of sky.figures) put(f.name.toUpperCase(), f.x, f.y, [0, 22, -22, 40, -40], "600 13px Georgia, serif", "rgba(150,184,255,.85)");
    for (const t of sky.things) if ((t.kind === "deep" && t.size > 4.6) || (t.kind === "star" && t.known && t.mag >= 1.3 && t.mag < 2.1)) put(t.name, t.x, t.y, [15, -15], "500 13px system-ui, sans-serif", t.kind === "deep" ? "#b9c8f5" : "#bfcae6");
  }

  function tell() {
    const t = chosen;
    info.hidden = spot.hidden = !t;
    if (!t) return;
    spot.style.transform = `translate(${t.x}px, ${t.y}px)`;
    info.innerHTML = `<b>${esc(t.name)}</b><span>${esc(t.what)}</span>${t.far ? `<p>${esc(t.far)}</p>` : ""}${t.fact ? `<p>${esc(t.fact)}</p>` : ""}`;
    // Beside it, above as the reader sees it, or below if there is no room; always whole on the map.
    const a = (rot * Math.PI) / 180, flat = Math.abs(rot) === 90, w = info.offsetWidth / 2, h = info.offsetHeight / 2, hx = flat ? h : w, hy = flat ? w : h, far = h + 34;
    let x = t.x + Math.sin(a) * far, y = t.y - Math.cos(a) * far;
    if (x < hx || x > W - hx || y < hy || y > H - hy) (x = t.x - Math.sin(a) * far), (y = t.y + Math.cos(a) * far);
    info.style.transform = `translate(-50%, -50%) translate(${Math.max(hx + 6, Math.min(W - hx - 6, x))}px, ${Math.max(hy + 6, Math.min(H - hy - 6, y))}px) rotate(${rot}deg)`;
  }

  return {
    element: view,
    /** The moment and the place; drawn only when they change. */
    set(place) {
      const k = `${place.at}:${place.lat}:${place.lon}`;
      if (k === key) return;
      key = k;
      sky = skyOf(place, W, H);
      view.skyThings = sky.things; // for the browser check
      drawThings(canvas($(".stars"), 1.5));
      drawLines();
      // The same stars behind the dark squares.
      const small = document.createElement("canvas");
      drawThings(canvas(small, 1));
      small.toBlob((b) => {
        if (gone || !b) return;
        if (url) URL.revokeObjectURL(url);
        url = URL.createObjectURL(b);
        box.style.setProperty("--stars", `url("${url}")`);
      });
      if (chosen) (chosen = null), tell();
    },
    face(r) {
      if (r === rot) return;
      rot = r;
      if (key) drawNames();
      tell();
    },
    lines(on) {
      if (on === lines) return;
      lines = on;
      view.classList.toggle("bare", !on);
      if (key) drawNames();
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
