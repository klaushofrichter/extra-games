// Orbit Burn's phone: the track around your ship with your heading up, your fuel, your modifier and your three movement
// cards. Push a card off the top of the phone (or tap it, then Fly). When your ship can end on several spaces, drag it to one
// of the lit ones, or tap one; those that take a modifier are blue.
import { esc, playerColor, useStyles } from "/shared/board-kit.js";
import { slingDeck } from "/shared/sling.js";
import { moveByHand } from "/games/orbit-burn/assets/drag.js";
import { shape, trackSVG } from "/games/orbit-burn/assets/maps.js";
import { fuelHTML, modIcon, MODS, moveHTML } from "/games/orbit-burn/assets/parts.js";
import { loadShips, shipImage, SHIPS, shipSize, shipURL } from "/games/orbit-burn/assets/ships.js";

const KEY = "gametable.orbit-burn.ship"; // the ship this phone flew last

export function mount(root, ctx) {
  useStyles("/games/orbit-burn/assets/shared.css");
  useStyles("/games/orbit-burn/deck.css");
  root.innerHTML = `<div class="obd"><div class="obd-say"></div><div class="obd-me"></div>
    <svg class="obd-map" viewBox="-250 -330 500 440" preserveAspectRatio="xMidYMid slice"><defs><marker id="ob-tip" markerWidth="4" markerHeight="4" refX="2" refY="2" orient="auto"><path d="M0 0L4 2 0 4z" fill="#5fb0b8"/></marker></defs><g class="turn"><g class="ground"></g><g class="targets"></g><g class="ships"></g></g></svg>
    <div class="obd-go"></div><div class="obd-mod obd-blocked" hidden><div><b>You were blocked</b><br>You may throw one card away for a new one.</div><button type="button" data-swap="blocked"></button></div><div class="obd-mod"></div><div class="obd-hand"></div><div class="obd-act"></div><div class="obd-hangar" hidden></div></div>`;
  const box = root.querySelector(".obd"), $ = (s) => box.querySelector(s);
  let view = null, info = null, map = "", sel = null, arm = false, swap = false, busy = false, asked = false, dragging = false;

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
    canSling: (id) => (!view?.picking ? "Wait for the next round" : swap ? "Tap the card to throw away" : !view.playable.includes(cardAt(id)) ? "The leader may not fly a 6" : true),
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

  function say() {
    const v = view, me = v.ships[v.me];
    if (!me) return "You are watching";
    if (v.phase === "grid") return "The grid is drawn";
    if (v.phase === "result" || v.phase === "over") return me.place === 1 ? "You win the race!" : me.place > 1 ? `You are number ${me.place}` : "You are out of the race";
    if (me.place > 0) return `You are over the line: number ${me.place}`;
    if (me.place < 0) return "You are out of the race";
    if (v.picking) return swap ? "Which card do you throw away?" : v.leaders.includes(v.me) ? "You lead: choose a card (no 6)" : "Choose a card";
    if (v.going) return (v.turn ?? []).some((c) => c.targets.length) ? "Drag your ship to a lit space" : "Blocked";
    if (v.phase === "pick") return "Waiting for the others";
    return v.moving >= 0 ? `${v.ships[v.moving].name} decides` : "The ships move";
  }
  const goalsOf = (v) => { const seen = new Set(), s = shape(v.map); return !v.going ? [] : [...v.turn].sort((a, b) => (a.mod ? 1 : 0) - (b.mod ? 1 : 0)).flatMap((c) => c.targets.filter((to) => to >= 0 && !seen.has(to) && seen.add(to)).map((to) => ({ to, mod: c.mod && c.mod !== v.pick?.mod ? c.mod : null, send: c.mod, x: s.spaces[to].x, y: s.spaces[to].y }))); };
  /** The map shows the ship with what lies ahead, and all the spaces it may go to. */
  function frame(here, goals, lane) {
    const r = ((-90 - here.angle) * Math.PI) / 180, m = lane * 1.7;
    const all = goals.map((g) => { const x = g.x - here.x, y = g.y - here.y; return [x * Math.cos(r) - y * Math.sin(r), x * Math.sin(r) + y * Math.cos(r)]; });
    const x0 = Math.min(-250, ...all.map((p) => p[0] - m)), x1 = Math.max(250, ...all.map((p) => p[0] + m)), y0 = Math.min(-330, ...all.map((p) => p[1] - m)), y1 = Math.max(110, ...all.map((p) => p[1] + m));
    const el = $(".obd-map");
    el.setAttribute("viewBox", `${x0} ${y0} ${x1 - x0} ${y1 - y0}`);
    el.setAttribute("preserveAspectRatio", `xMidYMid ${goals.length ? "meet" : "slice"}`);
  }
  function drawMap() {
    const v = view, me = v.ships[v.me] ?? v.ships[0], s = shape(v.map), here = s.spaces[me.space];
    if (map !== v.map) { map = v.map; $(".ground").innerHTML = trackSVG(map); }
    $(".turn").setAttribute("transform", `rotate(${-90 - here.angle}) translate(${-here.x} ${-here.y})`);
    $(".ships").innerHTML = v.ships.map((x, i) => (x.place ? "" : `<g data-of="${i}" transform="translate(${s.spaces[x.space].x} ${s.spaces[x.space].y}) rotate(${s.spaces[x.space].angle})">${shipImage(x.design, playerColor(info, x.seat), shipSize(x.design, s.w))}</g>`)).join("");
    // Your card's spaces, and in blue those that a modifier opens.
    const goals = goalsOf(v);
    $(".targets").innerHTML = goals.length ? goals.map((g) => `<g class="ob-target ${g.mod ? "mod" : ""}" data-to="${g.to}"><path d="${s.spaces[g.to].d}"/></g>`).join("") : "";
    frame(here, goals, s.w);
    const sure = (v.turn ?? []).find((c) => !c.mod), mod = goals.find((g) => g.mod)?.mod;
    put($(".obd-go"), v.going ? `${mod ? `<p>Blue: with ${MODS[mod].name}</p>` : ""}${sure && !sure.targets.length ? '<button type="button" data-stay>Stay<small>card back</small></button>' : ""}` : "");
  }
  function render() {
    if (dragging) return; // the ship is in the hand: drawn when it is put down
    const v = view, me = v.ships[v.me];
    drawHangar();
    $(".obd-say").textContent = say();
    drawMap();
    if (!me) return;
    $(".obd-me").style.setProperty("--c", playerColor(info, me.seat));
    put($(".obd-me"), `<button type="button" class="obd-ship" data-hangar aria-label="Change your ship"><img alt="" src="${shipURL(me.design, playerColor(info, me.seat))}"></button><b>${me.position ? `${me.position}.` : ""}</b>${fuelHTML(me.gauge, me.fueled)}<span>Lap ${Math.min(v.laps, Math.max(1, me.line))} of ${v.laps}</span><span class="obd-left">${me.cards} cards</span>`);
    $(".obd-blocked").hidden = !v.maySwap;
    $(".obd-blocked button").textContent = swap === "blocked" ? "Cancel" : "Swap";
    const m = v.mod && MODS[v.mod], el = $(".obd-mod:not(.obd-blocked)");
    el.hidden = !m;
    if (m) {
      el.className = `obd-mod ${v.used ? "used" : ""}`;
      const button = v.used || !v.picking || !v.usable ? "" : m.when === "pick" ? `<button type="button" data-arm class="${arm ? "on" : ""}">${arm ? "In use" : "Use"}</button>` : m.when === "swap" ? `<button type="button" data-swap="reboot" class="${swap === "reboot" ? "on" : ""}">${swap === "reboot" ? "Cancel" : "Swap"}</button>` : "";
      put(el, `${modIcon(v.mod)}<div><b>${m.name}</b><br>${v.used ? "Used" : esc(m.text)}</div>${button}`);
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
    if (at("[data-hangar]")) { $(".obd-hangar").hidden = false; drawHangar(); }
    else if (ship === "done") { $(".obd-hangar").hidden = true; try { localStorage.setItem(KEY, String(view.ships[view.me].design)); } catch {} }
    else if (ship) await ctx.send("ship", { design: Number(ship) });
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
