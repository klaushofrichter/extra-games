// Mahjong solitaire on the board (E-166, docs/mahjong-plan.md 6.1): the layout in the middle, as large as fits, layers
// shifted up and to the left with a side face so their height shows. Tap a free tile, then a matching free tile: both
// go. A blocked tile shakes. The board turns to the player (`info.rotation`); the tiles are elements that stay, so a
// match, an undo or a reset only changes which are shown (a matched pair flies together and fades, E-170). The phone
// has Hint, Undo, Reset and New deal; the board's gear has the same. The table keeps a few statistics per layout in the
// game's data (played, cleared, the best time), shown when a deal ends.
import { tileSvg } from "/games/mahjong/assets/tiles.js";
import { cue } from "/games/mahjong/assets/sounds.js";
import { musicPlayer } from "/games/mahjong/assets/music.js";
import { sideShadows, stackIndex } from "/games/mahjong/assets/stack.js";

const AREA = { x: 130, y: 90, w: 1660, h: 840 }; // where the layout may lie (the seat plate is below it)

export function soloBoard(box, ctx) {
  box.innerHTML = `<div class="mjs-field"><div class="mjs-tiles"></div></div>
    <div class="mjs-status"><span class="mjs-deal"></span><span class="mjs-left"></span><span class="mjs-pairs"></span><span class="mjs-time"></span><span class="mjs-peeks" hidden></span></div>
    <div class="mjs-note" hidden></div>`;
  const field = box.querySelector(".mjs-field");
  const layer = box.querySelector(".mjs-tiles");
  const note = box.querySelector(".mjs-note");
  let view = null, info = null, key = "", els = [], selected = null, received = 0, idleAt = 0, gone = false;

  const sound = (name) => cue(info, name);
  // The background music the phone chose (E-189).
  const music = musicPlayer(box);
  let stats = null, statsSaved = "";
  const mine = () => !!view && !view.over && !!info?.controlSeats?.includes(view.seat);

  /** Lays the tiles out for this layout and facing: a tile's size from the room there is. */
  function build() {
    const pos = view.pos;
    const turned = Math.abs(info?.rotation ?? 0) === 90;
    const maxX = Math.max(...pos.map((p) => p[0])) + 2, maxY = Math.max(...pos.map((p) => p[1])) + 2;
    const room = turned ? { w: AREA.h + 120, h: AREA.w - 640 } : { w: AREA.w, h: AREA.h - 40 };
    const w = Math.floor(Math.min(room.w / (maxX / 2 + 0.3), (room.h / (maxY / 2 + 0.3)) * 0.75, 96));
    const h = Math.round(w * 4 / 3), dz = Math.round(w * 0.09);
    const total = { w: (maxX / 2) * w, h: (maxY / 2) * h };
    layer.style.width = `${total.w}px`;
    layer.style.height = `${total.h}px`;
    layer.style.setProperty("--tw", `${w}px`);
    layer.style.setProperty("--th", `${h}px`);
    layer.style.setProperty("--dz", `${dz}px`);
    layer.style.setProperty("--mj-body", sideShadows(dz));
    layer.innerHTML = "";
    els = pos.map(([x, y, z], i) => {
      const el = document.createElement("div");
      el.className = "mjs-tile";
      el.dataset.i = String(i);
      el.style.left = `${(x / 2) * w - z * dz}px`;
      el.style.top = `${(y / 2) * h - z * dz}px`;
      el.style.zIndex = String(stackIndex(x, y, z));
      layer.appendChild(el);
      return el;
    });
    key = `${view.layout}|${view.deal}|${info?.rotation ?? 0}`;
  }

  function draw() {
    if (!view) return;
    if (key !== `${view.layout}|${view.deal}|${info?.rotation ?? 0}`) build();
    field.style.transform = `translate(-50%, -50%) rotate(${info?.rotation ?? 0}deg)`;
    const free = new Set(view.free);
    const hint = new Set(view.hint ?? []);
    const showFree = info?.prefs?.showFree !== false;
    const lift = new Set(mine() ? view.peekable ?? [] : []);
    view.tiles.forEach((t, i) => {
      const el = els[i];
      if (!el) return;
      const here = t !== null;
      if (here && el.dataset.t !== String(t)) (el.innerHTML = tileSvg(t, 60, 80)), (el.dataset.t = String(t));
      el.classList.toggle("gone", !here);
      el.classList.toggle("free", here && free.has(i) && showFree && mine());
      el.classList.toggle("hint", here && hint.has(i));
      el.classList.toggle("sel", here && selected === i);
      el.classList.toggle("lift", here && lift.has(i));
    });
    if (selected !== null && view.tiles[selected] === null) selected = null;
    // Peek (E-188): the tiles take a drag, not the browser's panning.
    layer.classList.toggle("peek", !!view.peekMode && mine());
    status();
  }

  function clock() {
    if (!view) return "";
    let ms = view.firstAt === null ? 0 : view.lastAt - view.firstAt;
    if (view.firstAt !== null && !view.over) ms += performance.now() - received;
    const s = Math.max(0, Math.floor(ms / 1000));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  }

  function status() {
    const v = view;
    const st = box.querySelector(".mjs-status");
    // Shown only when the player taps it on with the phone (E-185): the board stays free of distraction.
    st.hidden = !v.showStatus;
    st.style.transform = `rotate(${info?.rotation ?? 0}deg)`;
    st.classList.toggle("turned", Math.abs(info?.rotation ?? 0) === 90);
    box.querySelector(".mjs-deal").textContent = `${v.layoutName} · Deal #${v.deal}`;
    box.querySelector(".mjs-left").textContent = `${v.left} of ${v.total} tiles left`;
    box.querySelector(".mjs-pairs").textContent = v.over ? `${v.moves} pairs taken` : `${v.pairs} ${v.pairs === 1 ? "pair" : "pairs"} free`;
    box.querySelector(".mjs-time").textContent = clock();
    const peeks = box.querySelector(".mjs-peeks");
    peeks.hidden = !v.peekMode;
    peeks.textContent = `${v.peeks ?? 0} ${v.peeks === 1 ? "peek" : "peeks"}`;
    let text = "";
    const kept = stats?.[v.layout];
    const record = kept && kept.best !== null ? ` Best on ${v.layoutName}: ${mmss(kept.best)} · cleared ${kept.cleared} of ${kept.played}.` : "";
    if (v.over === "won") text = `Cleared! Deal #${v.deal} in ${clock()}.${record}`;
    else if (v.over === "gaveUp") text = `Deal #${v.deal} given up.${record}`;
    else if (v.stuck) text = "No free pair is left. Undo, ask for a hint, or reset.";
    else if (v.noWay !== null) text = `No way through from here that I can find: undo ${v.noWay} ${v.noWay === 1 ? "pair" : "pairs"} to get back on a way that works.`;
    note.hidden = !text;
    note.textContent = text;
    note.style.transform = `translate(-50%, 0) rotate(${info?.rotation ?? 0}deg)`;
    note.classList.toggle("won", v.over === "won");
  }
  const ticking = setInterval(() => view && !view.over && (box.querySelector(".mjs-time").textContent = clock()), 1000);

  /** A matched pair: copies of both tiles rise, meet between them and fade with a glint (the tiles are already gone). */
  function flyAway(a, b) {
    const ea = els[a], eb = els[b];
    if (!ea || !eb || matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const mid = { x: (ea.offsetLeft + eb.offsetLeft) / 2, y: (ea.offsetTop + eb.offsetTop) / 2 - 40 };
    for (const el of [ea, eb]) {
      const c = el.cloneNode(true);
      c.classList.remove("gone", "free", "sel", "hint");
      c.classList.add("mjs-fly");
      c.style.zIndex = "99999";
      layer.appendChild(c);
      const dx = mid.x - el.offsetLeft, dy = mid.y - el.offsetTop;
      c.animate(
        [
          { transform: "translate(0, 0) scale(1)", opacity: 1 },
          { transform: `translate(${dx * 0.3}px, ${dy * 0.3 - 30}px) scale(1.12)`, opacity: 1, offset: 0.35 },
          { transform: `translate(${dx}px, ${dy}px) scale(.9)`, opacity: 1, offset: 0.8 },
          { transform: `translate(${dx}px, ${dy - 20}px) scale(.6)`, opacity: 0 },
        ],
        { duration: 520, easing: "cubic-bezier(.3,.7,.4,1)" },
      ).finished.then(() => c.remove(), () => c.remove());
    }
    const glint = document.createElement("div");
    glint.className = "mjs-glint";
    glint.style.left = `${mid.x + layer.style.getPropertyValue("--tw").replace("px", "") / 2}px`;
    glint.style.top = `${mid.y + layer.style.getPropertyValue("--th").replace("px", "") / 2}px`;
    layer.appendChild(glint);
    glint.animate([{ transform: "translate(-50%,-50%) scale(.2)", opacity: 0 }, { transform: "translate(-50%,-50%) scale(1)", opacity: 1, offset: 0.75 }, { transform: "translate(-50%,-50%) scale(1.5)", opacity: 0 }], { duration: 640, delay: 300 }).finished.then(() => glint.remove(), () => glint.remove());
  }

  // ---------- statistics per layout, kept on the table (the game's data, `solo-stats`) ----------
  const readStats = () => ctx.store?.get("solo-stats").then((x) => ((stats = x && typeof x === "object" ? x : {}), view && status()), () => {});
  readStats();
  const stopStats = ctx.store?.onChange?.((key, value) => (key === "solo-stats" ? ((stats = value ?? {}), view && status()) : key === null ? readStats() : null));
  /** A deal that ended: counted once, by the table's own board. */
  function keepStats(v) {
    if (!ctx.store || !stats || !info?.boardControl || v.firstAt === null) return;
    const id = `${v.layout}|${v.deal}|${v.firstAt}`;
    const entry = { played: 0, cleared: 0, best: null, bestDeal: null, last: "", ...(stats[v.layout] ?? {}) };
    if (entry.last === id || statsSaved === id) return;
    statsSaved = id;
    const ms = v.lastAt - v.firstAt;
    entry.played++;
    entry.last = id;
    if (v.over === "won") {
      entry.cleared++;
      if (entry.best === null || ms < entry.best) (entry.best = ms), (entry.bestDeal = v.deal);
    }
    stats = { ...stats, [v.layout]: entry };
    ctx.store.set("solo-stats", stats).catch?.(() => {});
    status();
  }
  const mmss = (ms) => {
    const t = Math.max(0, Math.floor(ms / 1000));
    return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
  };

  function shake(el) {
    el.animate([{ transform: "translateX(0)" }, { transform: "translateX(-5px)" }, { transform: "translateX(5px)" }, { transform: "translateX(0)" }], { duration: 220 });
    sound("blocked");
  }

  // ---------- Peek (E-188): with Peek on, the top tile of a stack can be dragged aside; it glides back on release ----------
  const PEEK_START = 8; // px on the screen before a press becomes a peek, so a tap still selects
  let press = null, afterPeek = false;
  const off = new AbortController();
  layer.addEventListener("pointerdown", (e) => {
    afterPeek = false;
    const el = e.target.closest(".mjs-tile");
    if (!el || press || !view?.peekMode || !mine() || e.button > 0) return;
    const i = Number(el.dataset.i);
    if (!view.peekable?.includes(i)) return;
    press = { i, el, id: e.pointerId, x: e.clientX, y: e.clientY, moving: false, dx: 0, dy: 0 };
  });
  /** The screen's movement in the layer's own pixels (the board is scaled and turned to the player). */
  function local(dx, dy) {
    const rot = ((info?.rotation ?? 0) * Math.PI) / 180;
    const r = layer.getBoundingClientRect();
    const scale = (Math.abs(info?.rotation ?? 0) === 90 ? r.height : r.width) / Math.max(1, layer.offsetWidth) || 1;
    const c = Math.cos(-rot), s = Math.sin(-rot);
    return { x: (dx * c - dy * s) / scale, y: (dx * s + dy * c) / scale };
  }
  addEventListener("pointermove", (e) => {
    if (!press || e.pointerId !== press.id) return;
    const dx = e.clientX - press.x, dy = e.clientY - press.y;
    if (!press.moving) {
      if (Math.hypot(dx, dy) < PEEK_START) return;
      press.moving = true;
      press.el.classList.add("peeking");
      press.el.style.transition = "none";
      press.el.dataset.z = press.el.style.zIndex;
      press.el.style.zIndex = "99990";
      try { press.el.setPointerCapture?.(e.pointerId); } catch {}
      sound("thunder");
      ctx.act(view.seat, "peek", { i: press.i, v: view.v });
    }
    const d = local(dx, dy);
    press.dx = d.x;
    press.dy = d.y;
    press.el.style.transform = `translate(${d.x}px, ${d.y}px) scale(1.04)`;
  }, { signal: off.signal });
  function letGo(e) {
    if (!press || e.pointerId !== press.id) return;
    const p = press;
    press = null;
    if (!p.moving) return;
    afterPeek = true;
    const { el } = p;
    const done = () => {
      el.style.transform = "";
      el.style.transition = "";
      el.style.zIndex = el.dataset.z ?? el.style.zIndex;
      el.classList.remove("peeking");
    };
    const reduce = matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const back = 340;
    el.style.transform = "";
    if (reduce || !el.animate) {
      done();
      sound("settle");
      return;
    }
    el.animate([{ transform: `translate(${p.dx}px, ${p.dy}px) scale(1.04)` }, { transform: "translate(0, 0) scale(1)" }], { duration: back, easing: "cubic-bezier(.2,.75,.3,1)" })
      .finished.then(done, done);
    setTimeout(() => sound("settle"), back - 40);
  }
  addEventListener("pointerup", letGo, { signal: off.signal });
  addEventListener("pointercancel", letGo, { signal: off.signal });
  // A peek is not a tap: the click that follows the drag selects nothing.
  layer.addEventListener("click", (e) => {
    if (!afterPeek) return;
    afterPeek = false;
    e.stopImmediatePropagation();
  }, true);

  layer.addEventListener("click", async (e) => {
    const el = e.target.closest(".mjs-tile");
    if (!el || !mine() || el.classList.contains("gone")) return;
    const i = Number(el.dataset.i);
    if (!view.free.includes(i)) return shake(el);
    if (selected === i) {
      selected = null;
      return draw();
    }
    const cls = (t) => (t >= 140 ? 38 : t >= 136 ? 34 : t >> 2);
    if (selected !== null && cls(view.tiles[selected]) === cls(view.tiles[i])) {
      const a = selected;
      selected = null;
      draw();
      const r = await ctx.act(view.seat, "remove", { a, b: i, v: view.v });
      if (!r?.ok) draw();
      return;
    }
    selected = i;
    sound("select");
    draw();
  });

  return {
    update(v, events, i) {
      view = v;
      info = i;
      received = performance.now();
      for (const e of events ?? []) {
        if (e.name === "match") {
          sound("match");
          flyAway(e.data?.a, e.data?.b);
          idleAt = performance.now() + 450;
        }
        if (e.name === "hint" && e.data?.pair) sound("hint");
        if (e.name === "solved") sound("solved");
        if (e.name === "undo" || e.name === "reset") sound("undo");
        if (e.name === "deal") sound("wash");
        if (e.name === "undo" || e.name === "reset" || e.name === "deal") selected = null;
      }
      if (v.over) keepStats(v);
      draw();
      music.update(v, i);
    },
    whenIdle() {
      const wait = idleAt - performance.now();
      return wait > 0 ? new Promise((r) => setTimeout(r, wait)) : Promise.resolve();
    },
    /** The board's gear during a solo game: what the phone has, each asked first, and the free tiles shown or not. */
    settings({ info: inf, setPrefs, confirm }) {
      const v = view;
      if (!v) return [];
      const items = [
        { type: "toggle", label: "Show free tiles", value: inf?.prefs?.showFree !== false, onChange: (on) => setPrefs({ showFree: !!on }) },
      ];
      if (v.over || !inf?.controlSeats?.includes(v.seat)) return [...items, { type: "text", label: "Deal number", value: `#${v.deal}` }];
      const act = (name, payload) => ctx.act(v.seat, name, { ...payload, v: view.v });
      const ask = async (title, text, ok, name, payload) => (await confirm(title, text, ok)) && !gone && act(name, payload);
      return [
        ...items,
        { type: "button", label: "Hint", action: "Show a pair", onChange: () => ask("Show a hint?", "Two tiles that can go together light up.", "Show a hint", "hint") },
        { type: "button", label: "Undo", action: "Take the last pair back", onChange: () => ask("Take the last pair back?", "The last pair goes back where it was.", "Undo", "undo"), hint: v.canUndo ? undefined : "Nothing to undo yet." },
        { type: "button", label: "Reset", action: "Start this deal again", onChange: () => ask("Start this deal again?", "Every tile goes back. The deal stays the same.", "Reset", "reset") },
        {
          type: "number", label: "Deal number", hint: "Enter a number to play that deal. The game that is on ends without a result.", value: v.deal, min: 1, max: 999999,
          onChange: (n) => n !== v.deal && ask(`Play deal #${n}?`, `The deal that is on (#${v.deal}) ends without a result.`, `Play deal #${n}`, "deal", { n }),
        },
        { type: "button", label: "Give up", action: "Give up this deal", onChange: () => ask("Give up this deal?", "The game ends with the tiles cleared so far.", "Give up", "giveUp") },
      ];
    },
    redraw() {
      for (const el of els) el.dataset.t = "";
      draw();
    },
    destroy() {
      gone = true;
      off.abort();
      music.destroy();
      stopStats?.();
      clearInterval(ticking);
    },
  };
}

