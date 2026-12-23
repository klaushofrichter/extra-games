// Orbit Burn's phone: the track around your ship with your heading up, your fuel, your modifier and your three movement
// cards. Push a card off the top of the phone (or tap it, then Fly). When your ship can end on several spaces, tap one.
import { esc, playerColor, useStyles } from "/shared/board-kit.js";
import { slingDeck } from "/shared/sling.js";
import { shape, trackSVG } from "/games/orbit-burn/assets/maps.js";
import { fuelHTML, modIcon, MODS, moveHTML, shipSVG } from "/games/orbit-burn/assets/parts.js";

export function mount(root, ctx) {
  useStyles("/games/orbit-burn/assets/shared.css");
  useStyles("/games/orbit-burn/deck.css");
  root.innerHTML = `<div class="obd"><div class="obd-say"></div><div class="obd-me"></div>
    <svg class="obd-map" viewBox="-250 -330 500 440" preserveAspectRatio="xMidYMid slice"><defs><marker id="ob-tip" markerWidth="4" markerHeight="4" refX="2" refY="2" orient="auto"><path d="M0 0L4 2 0 4z" fill="#5fb0b8"/></marker></defs><g class="turn"><g class="ground"></g><g class="targets"></g><g class="ships"></g></g></svg>
    <div class="obd-go"></div><div class="obd-mod"></div><div class="obd-hand"></div><div class="obd-act"></div></div>`;
  const box = root.querySelector(".obd"), $ = (s) => box.querySelector(s);
  let view = null, info = null, map = "", sel = null, arm = false, swap = false, busy = false;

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
  const sling = slingDeck(box, ctx, {
    canSling: (id) => (!view?.picking ? "Wait for the next round" : swap ? "Tap the card to throw away" : !view.playable.includes(cardAt(id)) ? "The leader may not fly a 6" : true),
    onSling: fly,
    line: () => $(".obd-map").getBoundingClientRect().bottom - 30,
  });

  function say() {
    const v = view, me = v.ships[v.me];
    if (!me) return "You are watching";
    if (v.phase === "grid") return "The grid is drawn";
    if (v.phase === "result" || v.phase === "over") return me.place === 1 ? "You win the race!" : me.place > 1 ? `You are number ${me.place}` : "You are out of the race";
    if (me.place > 0) return `You are over the line: number ${me.place}`;
    if (me.place < 0) return "You are out of the race";
    if (v.picking) return swap ? "Which card do you throw away?" : v.leaders.includes(v.me) ? "You lead: choose a card (no 6)" : "Choose a card";
    if (v.going) return "Where to?";
    if (v.phase === "pick") return "Waiting for the others";
    return v.moving >= 0 ? `${v.ships[v.moving].name} decides` : "The ships move";
  }
  function drawMap() {
    const v = view, me = v.ships[v.me] ?? v.ships[0], s = shape(v.map), here = s.spaces[me.space];
    if (map !== v.map) { map = v.map; $(".ground").innerHTML = trackSVG(map); }
    $(".turn").setAttribute("transform", `rotate(${-90 - here.angle}) translate(${-here.x} ${-here.y})`);
    $(".ships").innerHTML = v.ships.map((x) => (x.place ? "" : `<g class="ob-ship" style="color:${playerColor(info, x.seat)}" transform="translate(${s.spaces[x.space].x} ${s.spaces[x.space].y}) rotate(${s.spaces[x.space].angle})">${shipSVG}</g>`)).join("");
    const all = [...new Set((v.turn ?? []).flatMap((c) => c.targets))];
    $(".targets").innerHTML = all.length > 1 ? all.map((t, k) => { const p = s.spaces[t], c = v.turn.find((x) => x.targets.includes(t)); return p ? `<g class="ob-target" data-to="${t}" data-mod="${c.mod ?? ""}"><path d="${p.d}"/><g transform="translate(${p.x} ${p.y}) rotate(${90 + here.angle})"><circle r="17"/><text>${"ABCDEFGHIJKL"[k]}</text></g></g>` : ""; }).join("") : "";
    // One button for each space, and those a modifier opens by its name.
    const sure = (v.turn ?? []).find((c) => !c.mod);
    $(".obd-go").innerHTML = v.going ? `${(v.turn ?? []).flatMap((c) => c.targets.map((t) => `<button type="button" data-to="${t}" data-mod="${c.mod ?? ""}">${"ABCDEFGHIJKL"[all.indexOf(t)]}${c.mod && c.mod !== v.pick?.mod ? `<small>${MODS[c.mod].name}</small>` : ""}</button>`)).join("")}${sure && !sure.targets.length ? '<button type="button" data-stay>Stay<small>card back</small></button>' : ""}` : "";
  }
  function render() {
    const v = view, me = v.ships[v.me];
    $(".obd-say").textContent = say();
    drawMap();
    if (!me) return;
    $(".obd-me").style.setProperty("--c", playerColor(info, me.seat));
    $(".obd-me").innerHTML = `<b>${me.position ? `${me.position}.` : ""}</b>${fuelHTML(me.gauge, me.fueled)}<span>Lap ${Math.min(v.laps, Math.max(1, me.line))} of ${v.laps}</span><span class="obd-left">${me.cards} cards</span>`;
    const m = v.mod && MODS[v.mod], el = $(".obd-mod");
    el.hidden = !m;
    if (m) {
      el.className = `obd-mod ${v.used ? "used" : ""}`;
      const button = v.used || !v.picking || !v.usable ? "" : m.when === "pick" ? `<button type="button" data-arm class="${arm ? "on" : ""}">${arm ? "In use" : "Use"}</button>` : m.when === "swap" ? `<button type="button" data-swap class="${swap ? "on" : ""}">${swap ? "Cancel" : "Swap"}</button>` : "";
      el.innerHTML = `${modIcon(v.mod)}<div><b>${m.name}</b><br>${v.used ? "Used" : esc(m.text)}</div>${button}`;
    }
    if (!sling.busy?.()) {
      const chosen = v.pick && !v.picking ? v.hand.indexOf(v.pick.card) : -1;
      $(".obd-hand").innerHTML = v.hand.map((c, i) => (i === chosen ? '<div class="obd-card"></div>' : `<div class="obd-card ${v.picking && !swap && !v.playable.includes(c) ? "off" : ""} ${sel === i ? "sel" : ""}" data-sling="${i}">${moveHTML(c)}</div>`)).join("");
    }
    $(".obd-act").innerHTML = v.picking && sel !== null && cardAt(sel) && !swap ? `<button type="button" class="fly" data-fly>Fly ${cardAt(sel)}${arm ? ` with ${m.name}` : ""}</button>` : v.canTakeBack ? `<button type="button" data-back>Take the ${v.pick.card} back</button>` : "";
  }
  box.addEventListener("click", async (e) => {
    const at = (s) => e.target.closest?.(s), to = at("[data-to]"), card = at("[data-sling]");
    if (to && view.going) await ctx.send("go", { to: Number(to.dataset.to), ...(to.dataset.mod ? { mod: to.dataset.mod } : {}) });
    else if (at("[data-stay]")) await ctx.send("go", { to: null });
    else if (at("[data-arm]")) { arm = !arm; render(); }
    else if (at("[data-swap]")) { swap = !swap; sel = null; render(); }
    else if (at("[data-fly]")) await fly(sel);
    else if (at("[data-back]")) await ctx.send("back");
    else if (card && view.picking) {
      const i = Number(card.dataset.sling);
      if (swap) { swap = false; await ctx.send("swap", { card: cardAt(i) }); return; }
      if (!view.playable.includes(cardAt(i))) return ctx.toast("The leader may not fly a 6");
      sel = sel === i ? null : i;
      render();
    }
  });
  return {
    update(v, _events, i) {
      if (view && (view.round !== v.round || !v.picking)) { sel = null; swap = false; if (!v.picking) arm = false; }
      view = v; info = i;
      render();
    },
    destroy() { sling.destroy(); },
  };
}
