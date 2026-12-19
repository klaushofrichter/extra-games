// Mahjong solitaire on the board (E-166, docs/mahjong-plan.md 6.1): the layout in the middle, as large as fits, layers
// shifted up and to the left with a side face so their height shows. Tap a free tile, then a matching free tile: both
// go. A blocked tile shakes. The board turns to the player (`info.rotation`); the tiles are elements that stay, so a
// match, an undo or a reset only changes which are shown. The phone has Hint, Undo, Reset and New deal; the board's
// gear has the same.
import { ping, playSound } from "/shared/board-kit.js";
import { tileSvg } from "/games/mahjong/assets/tiles.js";

const SOUNDS = {
  "mj-select": (ctx, t, out) => ping(ctx, out, t, { freq: 1200, partials: [1, 2.1], decay: 0.05, gain: 0.15 }),
  "mj-match": (ctx, t, out) => {
    ping(ctx, out, t, { freq: 900, partials: [1, 2.4], decay: 0.06, gain: 0.2 });
    ping(ctx, out, t + 0.08, { freq: 1760, decay: 0.3, gain: 0.12 });
  },
  "mj-blocked": (ctx, t, out) => ping(ctx, out, t, { freq: 180, partials: [1, 1.5], decay: 0.08, gain: 0.25 }),
  "mj-hint": (ctx, t, out) => [2093, 2637, 3136].forEach((f, i) => ping(ctx, out, t + i * 0.09, { freq: f, decay: 0.4, gain: 0.08 })),
  "mj-solved": (ctx, t, out) => [1047, 1319, 1568, 2093].forEach((f, i) => ping(ctx, out, t + i * 0.13, { freq: f, decay: 0.5, gain: 0.25 })),
};

const AREA = { x: 60, y: 90, w: 1800, h: 840 }; // where the layout may lie (the seat plate is below it)

export function soloBoard(box, ctx) {
  box.innerHTML = `<div class="mjs-field"><div class="mjs-tiles"></div></div>
    <div class="mjs-status"><span class="mjs-deal"></span><span class="mjs-left"></span><span class="mjs-pairs"></span><span class="mjs-time"></span></div>
    <div class="mjs-note" hidden></div>`;
  const field = box.querySelector(".mjs-field");
  const layer = box.querySelector(".mjs-tiles");
  const note = box.querySelector(".mjs-note");
  let view = null, info = null, key = "", els = [], selected = null, received = 0, idleAt = 0, gone = false;

  const sound = (name) => playSound(info, name, SOUNDS[name]);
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
    layer.innerHTML = "";
    els = pos.map(([x, y, z], i) => {
      const el = document.createElement("div");
      el.className = "mjs-tile";
      el.dataset.i = String(i);
      el.style.left = `${(x / 2) * w - z * dz}px`;
      el.style.top = `${(y / 2) * h - z * dz}px`;
      el.style.zIndex = String(z * 1000 + y * 30 + x);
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
    view.tiles.forEach((t, i) => {
      const el = els[i];
      if (!el) return;
      const here = t !== null;
      if (here && el.dataset.t !== String(t)) (el.innerHTML = tileSvg(t, 60, 80)), (el.dataset.t = String(t));
      el.classList.toggle("gone", !here);
      el.classList.toggle("free", here && free.has(i) && showFree && mine());
      el.classList.toggle("hint", here && hint.has(i));
      el.classList.toggle("sel", here && selected === i);
    });
    if (selected !== null && view.tiles[selected] === null) selected = null;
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
    st.style.transform = `rotate(${info?.rotation ?? 0}deg)`;
    st.classList.toggle("turned", Math.abs(info?.rotation ?? 0) === 90);
    box.querySelector(".mjs-deal").textContent = `${v.layoutName} · Deal #${v.deal}`;
    box.querySelector(".mjs-left").textContent = `${v.left} of ${v.total} tiles left`;
    box.querySelector(".mjs-pairs").textContent = v.over ? "" : `${v.pairs} ${v.pairs === 1 ? "pair" : "pairs"} free`;
    box.querySelector(".mjs-time").textContent = clock();
    let text = "";
    if (v.over === "won") text = `Cleared! Deal #${v.deal} in ${clock()}.`;
    else if (v.over === "gaveUp") text = `Deal #${v.deal} given up.`;
    else if (v.stuck) text = "No free pair is left. Undo, ask for a hint, or reset.";
    else if (v.noWay !== null) text = `No way through from here that I can find: undo ${v.noWay} ${v.noWay === 1 ? "pair" : "pairs"} to get back on a way that works.`;
    note.hidden = !text;
    note.textContent = text;
    note.style.transform = `translate(-50%, 0) rotate(${info?.rotation ?? 0}deg)`;
    note.classList.toggle("won", v.over === "won");
  }
  const ticking = setInterval(() => view && !view.over && (box.querySelector(".mjs-time").textContent = clock()), 1000);

  function shake(el) {
    el.animate([{ transform: "translateX(0)" }, { transform: "translateX(-5px)" }, { transform: "translateX(5px)" }, { transform: "translateX(0)" }], { duration: 220 });
    sound("mj-blocked");
  }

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
    sound("mj-select");
    draw();
  });

  return {
    update(v, events, i) {
      view = v;
      info = i;
      received = performance.now();
      for (const e of events ?? []) {
        if (e.name === "match") (sound("mj-match"), (idleAt = performance.now() + 250));
        if (e.name === "hint" && e.data?.pair) sound("mj-hint");
        if (e.name === "solved") sound("mj-solved");
        if (e.name === "undo" || e.name === "reset" || e.name === "deal") selected = null;
      }
      draw();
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
    destroy() {
      gone = true;
      clearInterval(ticking);
    },
  };
}

