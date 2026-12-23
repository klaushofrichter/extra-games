// Orbit Burn's phone: the track around your ship with your heading up, your fuel, your modifier and your three movement
// cards. Push a card off the top of the phone (or tap it, then Fly). When your ship can end on several spaces, drag it to one
// of the lit ones, or tap one; those that take a modifier have a dashed edge.
import { esc, playerColor, useStyles } from "/shared/board-kit.js";
import { slingDeck } from "/shared/sling.js";
import { moveByHand } from "/games/orbit-burn/assets/drag.js";
import { SLABS } from "/games/orbit-burn/assets/tracks/slabs.js";
import { MAP_H, MAP_W, shape, trackImage } from "/games/orbit-burn/assets/maps.js";
import { fuelHTML, modArt, modHTML, MODS, moveHTML } from "/games/orbit-burn/assets/parts.js";
import { loadShips, shipImage, SHIPS, shipSize, shipURL } from "/games/orbit-burn/assets/ships.js";

const KEY = "gametable.orbit-burn.ship"; // the ship this phone flew last

export function mount(root, ctx) {
  useStyles("/games/orbit-burn/assets/shared.css");
  useStyles("/games/orbit-burn/deck.css");
  root.innerHTML = `<div class="obd"><div class="obd-say"></div><div class="obd-me"></div>
    <div class="obd-chart"><svg class="obd-map" preserveAspectRatio="none"><defs><marker id="ob-tip" markerWidth="4" markerHeight="4" refX="2" refY="2" orient="auto"><path d="M0 0L4 2 0 4z" fill="#5fb0b8"/></marker></defs><g class="turn"><g class="ground"></g><g class="targets"></g><g class="ships"></g></g></svg><button type="button" class="obd-home" data-home hidden aria-label="Back to your ship">⌖</button><div class="obd-act"></div></div>
    <div class="obd-go"></div><div class="obd-mod obd-blocked" hidden><div><b>You were blocked</b><br>You may put one card back into your pile and draw another.</div><button type="button" data-swap="blocked"></button></div><div class="obd-mod"></div><div class="obd-hand"></div><div class="obd-fit" hidden></div><div class="obd-hangar" hidden></div></div>`;
  const box = root.querySelector(".obd"), $ = (s) => box.querySelector(s);
  let view = null, info = null, map = "", sel = null, arm = false, swap = false, busy = false, asked = false, liked = null, dragging = false;
  let eye = null, eyeKey = ""; // what the map shows: { x, y, w, h } with the ship at 0,0 and its heading up; when to look anew

  /** Writes only what changed: a button or card drawn anew under a finger would lose its tap. */
  const put = (el, markup) => { if (el.markup !== markup) el.innerHTML = el.markup = markup; };
  const cardAt = (id) => view?.hand?.[Number(id)];
  async function fly(id) {
    const card = cardAt(id);
    if (!card || busy) return false;
    busy = true;
    const r = await ctx.send("pick", { card, ...(arm && view.usable && MODS[view.mod].when === "pick" ? { mod: view.mod } : {}) });
    busy = false;
    if (r?.ok) { arm = false; sel = null; }
    return !!r?.ok;
  }
  /** A pushed card is hidden by the sling: once it is out, the hand is drawn anew even if it reads the same. */
  function settle() {
    if (!box.isConnected) return;
    if (sling.busy?.()) return void setTimeout(settle, 60);
    $(".obd-hand").markup = null;
    if (view) render();
  }
  const sling = slingDeck(box, ctx, {
    canSling: (id) => (!view?.picking ? "Wait for the next round" : swap ? "Tap the card to swap" : !view.playable.includes(cardAt(id)) ? "The leader may not fly a 6" : true),
    onSling: async (id) => {
      const ok = await fly(id);
      setTimeout(settle, 60);
      return ok;
    },
    line: () => $(".obd-map").getBoundingClientRect().bottom - 30,
  });

  // ---------- the hangar: which ship to fly ----------
  const kept = () => { try { const n = Number(localStorage.getItem(KEY) ?? NaN); return SHIPS[n] ? n : null; } catch { return null; } };
  function drawHangar() {
    const me = view.ships[view.me], el = $(".obd-hangar");
    if (el.hidden || !me) return;
    const markup = `<h2>Your ship: ${SHIPS[me.design].name}</h2><div>${SHIPS.map((s, i) => `<button type="button" data-ship="${i}" class="${i === me.design ? "on" : ""}" aria-label="${s.name}"><img alt="" src="${shipURL(i, playerColor(info, me.seat))}"></button>`).join("")}</div><button type="button" class="fly" data-ship="done">Fly this ship</button>`;
    if (el.markup !== markup) el.innerHTML = el.markup = markup;
  }
  /** Once a game: the ship this phone flew last, or the choice on the first grid. */
  function firstShip() {
    if (asked || view.me < 0) return;
    asked = true;
    const last = kept();
    if (last !== null) { if (last !== view.ships[view.me].design) ctx.send("ship", { design: last }); }
    else if (view.phase === "grid" && view.raceNo === 1) $(".obd-hangar").hidden = false;
  }

  // ---------- before the race: the modifier ----------
  function drawFit() {
    const v = view, el = $(".obd-fit"), m = liked && MODS[liked];
    el.hidden = !v.fitting;
    if (!v.fitting) { liked = null; return; }
    put(el, v.fitMode === "pick"
      ? `<h2>Pick your modifier</h2><div class="obd-nine">${Object.keys(MODS).map((k) => `<button type="button" data-like="${k}" class="${k === liked ? "on" : ""}" aria-label="${MODS[k].name}">${modHTML(k)}</button>`).join("")}</div><p>${m ? `<b>${m.name}</b> ${esc(m.text)}` : "One card, for one use in this race. Tap a card to read it."}</p>${m ? `<button type="button" class="fly" data-fit="take">Take ${m.name}</button>` : ""}`
      : `<h2>Your modifier</h2><div class="obd-one">${modHTML(v.mod)}</div><p><b>${MODS[v.mod].name}</b> ${esc(MODS[v.mod].text)}</p><button type="button" class="fly" data-fit="keep">Keep it</button><button type="button" data-fit="back">Give it back for another one</button>`);
  }

  function say() {
    const v = view, me = v.ships[v.me];
    if (!me) return "You are watching";
    if (v.phase === "grid") return "The grid is drawn";
    if (v.phase === "fit") return "Waiting for the others";
    if (v.phase === "result" || v.phase === "over") return me.place === 1 ? "You win the race!" : me.place > 1 ? `You are number ${me.place}` : "You are out of the race";
    if (me.place > 0) return `You are over the line: number ${me.place}`;
    if (me.place < 0) return "You are out of the race";
    if (v.picking) return swap === "blocked" ? "Which card goes back?" : swap ? "Which card do you throw away?" : v.leaders.includes(v.me) ? "You lead: choose a card (no 6)" : "Choose a card";
    if (v.going) return (v.turn ?? []).some((c) => c.targets.length) ? "Drag your ship, or tap a space" : "Blocked";
    if (v.phase === "pick") return "Waiting for the others";
    return v.moving >= 0 ? `${v.ships[v.moving].name} decides` : "The ships move";
  }
  const goalsOf = (v) => { const seen = new Set(), s = shape(v.map); return !v.going ? [] : [...v.turn].sort((a, b) => (a.mod ? 1 : 0) - (b.mod ? 1 : 0)).flatMap((c) => c.targets.filter((to) => to >= 0 && !seen.has(to) && seen.add(to)).map((to) => ({ to, mod: c.mod && c.mod !== v.pick?.mod ? c.mod : null, send: c.mod, x: s.spaces[to].x, y: s.spaces[to].y }))); };
  /**
   * The map at a size to read: the ship low in the picture with what lies ahead. For a choice it steps back a little if
   * that shows ship and spaces together, else it shows the spaces. A finger pushes it around from there.
   */
  function frame(here, goals, lane, key) {
    const el = $(".obd-map"), W = el.clientWidth || 340, H = el.clientHeight || 300;
    key += `|${W}x${H}`;
    if (key !== eyeKey) {
      eyeKey = key;
      const r = ((-90 - here.angle) * Math.PI) / 180, m = lane * 1.5, unit = 470 / W;
      const all = goals.map((g) => { const x = g.x - here.x, y = g.y - here.y; return [x * Math.cos(r) - y * Math.sin(r), x * Math.sin(r) + y * Math.cos(r)]; });
      const span = (k, pts) => [Math.min(...pts.map((p) => p[k])) - m, Math.max(...pts.map((p) => p[k])) + m];
      const [x0, x1] = span(0, [[0, 0], ...all]), [y0, y1] = span(1, [[0, 0], ...all]), need = Math.max((x1 - x0) / W, (y1 - y0) / H), k = Math.min(Math.max(need, unit), unit * 1.3), w = W * k, h = H * k;
      if (!all.length) eye = { x: -w / 2, y: -h * 0.76, w, h };
      else if (need <= k) eye = { x: Math.max(Math.min(-w / 2, x0), x1 - w), y: Math.max(Math.min(-h * 0.76, y0), y1 - h), w, h };
      else {
        const [a0, a1] = span(0, all), [b0, b1] = span(1, all), near = (lo, hi, size) => (hi - lo > size ? (lo + hi - size) / 2 : Math.max(Math.min(-size / 2, lo), hi - size));
        eye = { x: near(a0, a1, w), y: near(b0, b1, h), w, h };
      }
      $(".obd-home").hidden = true;
    }
    look();
  }
  const look = () => $(".obd-map").setAttribute("viewBox", `${eye.x} ${eye.y} ${eye.w} ${eye.h}`);
  /** The finger pushes the map, but never off the track. */
  function pan(dx, dy) {
    const el = $(".obd-map"), k = eye.w / el.clientWidth, here = shape(view.map).spaces[(view.ships[view.me] ?? view.ships[0]).space], r = ((90 + here.angle) * Math.PI) / 180;
    const x = eye.x - dx * k + eye.w / 2, y = eye.y - dy * k + eye.h / 2; // the middle, as the phone shows it
    const tx = Math.max(60, Math.min(MAP_W - 60, here.x + x * Math.cos(r) - y * Math.sin(r))) - here.x, ty = Math.max(60, Math.min(MAP_H - 60, here.y + x * Math.sin(r) + y * Math.cos(r))) - here.y;
    eye.x = tx * Math.cos(r) + ty * Math.sin(r) - eye.w / 2;
    eye.y = -tx * Math.sin(r) + ty * Math.cos(r) - eye.h / 2;
    look();
    $(".obd-home").hidden = false;
  }
  function drawMap() {
    const v = view, me = v.ships[v.me] ?? v.ships[0], s = shape(v.map), here = s.spaces[me.space];
    if (map !== v.map) { map = v.map; $(".ground").innerHTML = trackImage(ctx.assetUrl(`tracks/${map}.webp`)); }
    $(".turn").setAttribute("transform", `rotate(${-90 - here.angle}) translate(${-here.x} ${-here.y})`);
    $(".ships").innerHTML = v.ships.map((x, i) => (x.place ? "" : `<g data-of="${i}" transform="translate(${s.spaces[x.space].x} ${s.spaces[x.space].y}) rotate(${s.spaces[x.space].angle})">${shipImage(x.design, playerColor(info, x.seat), shipSize(x.design, s.w))}</g>`)).join("");
    // Your card's spaces, and with a dashed edge those that a modifier opens.
    const goals = goalsOf(v);
    $(".targets").style.setProperty("--c", playerColor(info, me.seat));
    $(".targets").innerHTML = goals.length ? goals.map((g) => `<g class="ob-target ${g.mod ? "mod" : ""}" data-to="${g.to}"><path d="${SLABS[v.map][g.to]}"/></g>`).join("") : "";
    frame(here, goals, s.w, `${v.raceNo}|${v.map}|${me.space}|${v.going}|${v.round}`);
    const sure = (v.turn ?? []).find((c) => !c.mod), mod = goals.find((g) => g.mod)?.mod;
    put($(".obd-go"), v.going ? `${mod ? `<p>Dashed: with ${MODS[mod].name}</p>` : ""}${sure && !sure.targets.length ? '<button type="button" data-stay>Stay<small>card back</small></button>' : ""}` : "");
  }
  function render() {
    if (dragging) return; // the ship is in the hand: drawn when it is put down
    const v = view, me = v.ships[v.me];
    drawHangar();
    drawFit();
    $(".obd-say").textContent = say();
    box.classList.toggle("choosing", !!v.going); // the map takes the room of the cards while a space is chosen
    drawMap();
    if (!me) return;
    $(".obd-me").style.setProperty("--c", playerColor(info, me.seat));
    put($(".obd-me"), `<button type="button" class="obd-ship" data-hangar aria-label="Change your ship"><img alt="" src="${shipURL(me.design, playerColor(info, me.seat))}"></button><b>${me.position ? `${me.position}.` : ""}</b>${fuelHTML(me.gauge, me.fueled)}<span>Lap ${Math.min(v.laps, Math.max(1, me.line))}/${v.laps}</span><span class="obd-left">${me.cards} cards</span>`);
    $(".obd-blocked").hidden = !v.maySwap;
    $(".obd-blocked button").textContent = swap === "blocked" ? "Cancel" : "Swap";
    const m = v.mod && MODS[v.mod], el = $(".obd-mod:not(.obd-blocked)");
    el.hidden = !m;
    if (m) {
      el.className = `obd-mod ${v.used ? "used" : ""}`;
      const button = v.used || !v.picking || !v.usable ? "" : m.when === "pick" ? `<button type="button" data-arm class="${arm ? "on" : ""}">${arm ? "In use" : "Use"}</button>` : m.when === "swap" ? `<button type="button" data-swap="reboot" class="${swap === "reboot" ? "on" : ""}">${swap === "reboot" ? "Cancel" : "Swap"}</button>` : "";
      put(el, `<i>${modArt(v.mod)}</i><div><b>${m.name}</b><br>${v.used ? "Used" : esc(m.text)}</div>${button}`);
    }
    if (!sling.busy?.()) {
      const chosen = v.pick && !v.picking ? v.hand.indexOf(v.pick.card) : -1;
      put($(".obd-hand"), v.hand.map((c, i) => (i === chosen ? '<div class="obd-card"></div>' : `<div class="obd-card ${v.picking && !swap && !v.playable.includes(c) ? "off" : ""} ${sel === i ? "sel" : ""}" data-sling="${i}">${moveHTML(c)}</div>`)).join(""));
    }
    put($(".obd-act"), v.picking && sel !== null && cardAt(sel) && !swap ? `<button type="button" class="fly" data-fly>Fly ${cardAt(sel)}${arm ? ` with ${m.name}` : ""}</button>` : v.canTakeBack ? `<button type="button" data-back>Take the ${v.pick.card} back</button>` : "");
  }
  box.addEventListener("click", async (e) => {
    const at = (s) => e.target.closest?.(s), card = at("[data-sling]");
    const ship = at("[data-ship]")?.dataset.ship;
    const like = at("[data-like]")?.dataset.like, fit = at("[data-fit]")?.dataset.fit;
    if (like) { liked = like; render(); }
    else if (fit) await ctx.send("fit", fit === "take" ? { mod: liked } : { back: fit === "back" });
    else if (at("[data-hangar]")) { $(".obd-hangar").hidden = false; drawHangar(); }
    else if (ship === "done") { $(".obd-hangar").hidden = true; try { localStorage.setItem(KEY, String(view.ships[view.me].design)); } catch {} }
    else if (ship) await ctx.send("ship", { design: Number(ship) });
    else if (at("[data-home]")) { eyeKey = ""; render(); }
    else if (at("[data-stay]")) await ctx.send("go", { to: null });
    else if (at("[data-arm]")) { arm = !arm; render(); }
    else if (at("[data-swap]")) { const which = at("[data-swap]").dataset.swap; swap = swap === which ? false : which; sel = null; render(); }
    else if (at("[data-fly]")) await fly(sel);
    else if (at("[data-back]")) await ctx.send("back");
    else if (card && view.picking) {
      const i = Number(card.dataset.sling);
      if (swap) { const mod = swap === "reboot" ? { mod: "reboot" } : {}; swap = false; await ctx.send("swap", { card: cardAt(i), ...mod }); return; }
      if (!view.playable.includes(cardAt(i))) return ctx.toast("The leader may not fly a 6");
      sel = sel === i ? null : i;
      render();
    }
  });
  const mine = () => $(`.ships [data-of="${view.me}"]`);
  const letGo = moveByHand($(".obd-map"), $(".turn"), {
    pan,
    turn: () => {
      const goals = view ? goalsOf(view) : [];
      if (!goals.length) return null;
      const s = shape(view.map);
      return { ship: s.spaces[view.ships[view.me].space], lane: s.w, targets: goals };
    },
    follow: (p, target) => {
      dragging = !!p;
      if (!p) return render();
      const s = shape(view.map).spaces, a = s[target?.to ?? view.ships[view.me].space].angle;
      mine()?.setAttribute("transform", `translate(${p.x} ${p.y}) rotate(${a})`);
      box.querySelectorAll(".ob-target").forEach((g) => g.classList.toggle("on", Number(g.dataset.to) === target?.to));
    },
    drop: async (target) => {
      const p = shape(view.map).spaces[target.to];
      dragging = true;
      mine()?.setAttribute("transform", `translate(${p.x} ${p.y}) rotate(${p.angle})`);
      await ctx.send("go", { to: target.to, ...(target.send ? { mod: target.send } : {}) });
      dragging = false;
      render();
    },
  });
  loadShips(ctx.assetUrl("ships.webp"), () => { if (view && box.isConnected) render(); });
  return {
    update(v, _events, i) {
      if (view && (view.round !== v.round || !v.picking)) { sel = null; swap = false; if (!v.picking) arm = false; }
      view = v; info = i;
      box.dataset.me = String(v.me);
      firstShip();
      render();
    },
    destroy() { letGo(); sling.destroy(); },
  };
}
