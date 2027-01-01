// Orbit Burn's phone: the track around your ship with your heading up, your fuel, your modifier and your three movement
// cards. Push a card off the top of the phone (or tap it, then Fly). When your ship can end on several spaces, drag it to one
// of the lit ones, or tap one; those that take a modifier have a dashed edge.
import { esc, playerColor, useStyles } from "/shared/board-kit.js";
import { slingDeck } from "/shared/sling.js";
import { ABOUT } from "/games/orbit-burn/assets/about.js";
import { moveByHand } from "/games/orbit-burn/assets/drag.js";
import { LINKS } from "/games/orbit-burn/assets/tracks/links.js";
import { SLABS } from "/games/orbit-burn/assets/tracks/slabs.js";
import { MAP_H, MAP_W, shape, TIP, trackImage } from "/games/orbit-burn/assets/maps.js";
import { backHTML, fuelHTML, linksSVG, modArt, modHTML, modInfo, MODS, moveHTML, trackName, wasBlocked } from "/games/orbit-burn/assets/parts.js";
import { loadShips, shipImage, SHIPS, shipSize, shipURL } from "/games/orbit-burn/assets/ships.js";

const KEY = "gametable.orbit-burn.ship"; // the ship this phone flew last

export function mount(root, ctx) {
  useStyles("/games/orbit-burn/assets/shared.css");
  useStyles("/games/orbit-burn/deck.css");
  root.innerHTML = `<div class="obd"><div class="obd-say"></div><div class="obd-me"></div>
    <div class="obd-chart"><svg class="obd-map" preserveAspectRatio="none"><defs>${TIP}</defs><g class="turn"><g class="ground"></g><g class="targets"></g><g class="ships"></g></g></svg><button type="button" class="obd-home" data-home hidden aria-label="Back to your ship">⌖</button><div class="obd-act"></div></div>
    <div class="obd-played" hidden></div><div class="obd-go"></div><div class="obd-mod obd-blocked" hidden><div><b>Swap a movement card?</b></div><button type="button" data-swap></button><button type="button" data-keep>Keep</button></div><div class="obd-mod"></div><div class="obd-hand"></div><div class="obd-fit" hidden></div><div class="obd-swapped" hidden></div><div class="obd-hangar" hidden></div><div class="obd-about" hidden></div></div>`;
  const box = root.querySelector(".obd"), $ = (s) => box.querySelector(s);
  let view = null, info = null, map = "", sel = null, arm = false, swap = false, passed = "", busy = false, asked = false, liked = null, dragging = false;
  let eye = null, eyeKey = ""; // what the map shows: { x, y, w, h } with the ship at 0,0 and its heading up; when to look anew

  /** Writes only what changed: a button or card drawn anew under a finger would lose its tap. */
  const put = (el, markup) => { if (el.markup !== markup) el.innerHTML = el.markup = markup; };
  const cardAt = (id) => view?.hand?.[Number(id)];
  async function fly(id) {
    const card = cardAt(id);
    if (!card || busy) return false;
    busy = true;
    const was = sel;
    sel = null; // now, not with the answer: the next card may be chosen before that comes
    const r = await ctx.send("pick", { card, ...(arm && view.usable && MODS[view.mod].when === "pick" ? { mod: view.mod } : {}) });
    busy = false;
    if (r?.ok) arm = false;
    else sel ??= was;
    return !!r?.ok;
  }
  /** A pushed card is hidden by the sling: once it is out, the hand is drawn anew even if it reads the same. */
  let settling = 0;
  const settleSoon = () => { clearTimeout(settling); settling = setTimeout(settle, 60); };
  function settle() {
    clearTimeout(settling);
    if (!box.isConnected) return;
    if (sling.busy?.()) return settleSoon();
    $(".obd-hand").markup = null;
    if (view) render();
  }
  // ---------- a card dropped on Swap: these listeners hear of the finger before the sling's do ----------
  let over = null, dropped = false, early = false, onShip = false, downY = 0; // onShip: the finger went down on my ship on the map; early: a tap that chose the card for the next round
  const hear = new AbortController();
  /** The strip with a Swap button under the finger, while a card is dragged. */
  const swapAt = (e) => !$(".sling-drag") || !view?.picking ? null : [...box.querySelectorAll(".obd-mod:not([hidden]) [data-swap]")].map((b) => b.closest(".obd-mod")).find((el) => { const r = el.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; }) ?? null;
  const hover = (el) => { if (over === el) return; over?.classList.remove("drop"); over = el; over?.classList.add("drop"); };
  box.addEventListener("pointerdown", (e) => { dropped = early = false; downY = e.clientY; onShip = !view?.going && !!e.target.closest?.(".obd-map") && onMine(e); }, { capture: true, signal: hear.signal });
  box.addEventListener("pointermove", (e) => hover(swapAt(e)), { capture: true, signal: hear.signal });
  box.addEventListener("pointercancel", () => hover(null), { capture: true, signal: hear.signal });
  box.addEventListener("pointerup", async (e) => {
    const el = swapAt(e), id = $(".sling-drag")?.dataset.sling, card = cardAt(id);
    // While the ships move, a card pushed up is chosen for the next round, like a tap: it slides back and stays marked.
    if (card && ahead(view) && downY - e.clientY > 20) {
      early = dropped = true; // no word about waiting, and the click that may follow is no second tap
      sel = Number(id);
      hover(null);
      settleSoon();
      return;
    }
    if (!el || !card) return hover(null);
    dropped = true;
    swap = false;
    setTimeout(() => hover(null), 250);
    await ctx.send("swap", { card });
    settleSoon();
  }, { capture: true, signal: hear.signal });
  // A card that may not be flown may still be swapped: then it goes back without the reason.
  const quiet = Object.create(ctx, { toast: { value: (text) => (dropped || early ? undefined : ctx.toast(text)) } });
  const sling = slingDeck(box, quiet, {
    canSling: (id) => (!view?.picking ? "Wait for the next round" : swap ? "Tap the movement card to swap" : !view.playable.includes(cardAt(id)) ? "The leader may not fly a 6" : true),
    onSling: async (id) => {
      const ok = await fly(id);
      settleSoon();
      return ok;
    },
    line: () => (over ? -1e4 : $(".obd-map").getBoundingClientRect().bottom - 30), // over Swap a card is not played
  });

  // ---------- a swap: what I gave and what I got, also when it is the same number again ----------
  let shown = null, renewed = null, hide = 0;
  function showSwap(x) {
    const many = x.gave.length > 1;
    exchange(many ? "Your new movement cards" : `A ${x.gave[0]} for a ${x.got[0]}${x.gave[0] === x.got[0] ? ": the same again" : ""}`, x.gave.map((c) => moveHTML(c)), x.got.map((c) => moveHTML(c)), "You gave", "You got");
  }
  /** Replenished (E-262): the modifier I used goes away, and the next one comes in. */
  const showMod = (old, now) => exchange("Your new modifier", [modHTML(old)], [modHTML(now)], "", modInfo(now, view.start.replenish).text, "mods");
  /** A tap on my modifier's picture: what it does, at length, with its drawing. */
  function about(mod) {
    const m = MODS[mod] && modInfo(mod, view.start.replenish), el = $(".obd-about");
    if (!m) return;
    el.innerHTML = `<div class="top"><div class="pic">${modArt(mod)}</div><div><h2>${m.name}</h2><b>${m.use}</b></div></div>${ABOUT[mod] ? `<img alt="" src="data:image/svg+xml,${encodeURIComponent(ABOUT[mod])}">` : ""}<p>${m.more}</p><button type="button" class="fly">Close</button>`;
    el.hidden = false;
    el.scrollTop = 0;
  }
  /** Cards that go, on the left, and cards that come in face down and turn over. */
  function exchange(title, gave, got, left, right, kind = "") {
    const el = $(".obd-swapped"), still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const cards = (name, a) => a.map((c) => `<div class="${name}">${name === "got" ? backHTML : ""}${c}</div>`).join("");
    el.className = `obd-swapped ${gave.length > 1 ? "many" : ""} ${kind}`;
    el.innerHTML = `<h2>${title}</h2><div><figure><div>${cards("gave", gave)}</div><figcaption>${left}</figcaption></figure><i>→</i><figure><div>${cards("got", got)}</div><figcaption>${right}</figcaption></figure></div>`;
    el.hidden = false;
    clearTimeout(hide);
    hide = setTimeout(() => (el.hidden = true), 3200);
    const came = [...el.querySelectorAll(".got")], open = () => came.forEach((c) => c.classList.add("open"));
    if (still) return void open();
    for (const c of el.querySelectorAll(".gave")) c.animate([...(kind ? [{ transform: "none", opacity: 1 }, { transform: "none", opacity: 1, offset: 0.35 }, { transform: "translateY(-160%) rotate(-24deg) scale(.7)", opacity: 0 }] : [{ transform: "translateY(120%) scale(.8)", opacity: 0 }, { transform: "none", opacity: 1, offset: 0.6 }, { transform: "none", opacity: 0.55 }])], { duration: 900, easing: "ease-out", fill: "forwards" });
    Promise.all(came.map((c, k) => c.animate([{ transform: "translateY(-130%) rotate(-14deg)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 520, delay: (kind ? 700 : 450) + 130 * k, easing: "ease-out", fill: "backwards" }).finished)).then(open, () => {});
  }

  // ---------- the hangar: which ship to fly ----------
  const kept = () => { try { const n = Number(localStorage.getItem(KEY) ?? NaN); return SHIPS[n] ? n : null; } catch { return null; } };
  function keepShip() { $(".obd-hangar").hidden = true; try { localStorage.setItem(KEY, String(view.ships[view.me].design)); } catch {} }
  function drawHangar() {
    const me = view.ships[view.me], el = $(".obd-hangar");
    if (!el.hidden && !view.changeShip) keepShip(); // the race is on: the ship chosen last flies
    if (el.hidden || !me) return;
    const markup = `<h2>Your ship: ${SHIPS[me.design].name}</h2><div>${SHIPS.map((s, i) => `<button type="button" data-ship="${i}" class="${i === me.design ? "on" : ""}" aria-label="${s.name}"><img alt="" src="${shipURL(i, playerColor(info, me.seat))}"></button>`).join("")}</div><button type="button" class="fly" data-ship="done">Fly this ship</button>`;
    if (el.markup !== markup) el.innerHTML = el.markup = markup;
  }
  /** Once a game: the ship this phone flew last, or the choice on the first grid. */
  function firstShip() {
    if (asked || view.me < 0 || !view.changeShip) return;
    asked = true;
    const last = kept();
    if (last !== null) { if (last !== view.ships[view.me].design) ctx.send("ship", { design: last }); }
    else if (view.phase === "grid" && view.raceNo === 1) $(".obd-hangar").hidden = false;
  }

  // ---------- before the race: the modifier ----------
  /** The nine to pick from, in an order of this phone's own, anew for every race. */
  let order = null;
  function drawFit() {
    const v = view, el = $(".obd-fit"), pick = v.fitMode === "pick";
    el.hidden = !v.fitting;
    if (!v.fitting) { liked = order = null; return; }
    order ??= Object.keys(MODS).map((k) => [Math.random(), k]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
    const me = v.ships[v.me], start = `<p class="start">${trackName(v.map)}, ${v.laps} laps. You start as number ${me.position} of ${v.ships.length}${me.push ? ` and fly <b>${me.push} further</b> in the first round` : ""}.</p>`;
    put(el, pick
      ? `<h2>Pick your modifier</h2>${start}<div class="obd-list">${order.map((k) => `<button type="button" data-like="${k}" aria-pressed="false">${modArt(k)}<span><b>${MODS[k].name}</b>${esc(modInfo(k, v.start.replenish).text)}</span></button>`).join("")}</div><button type="button" class="fly" data-fit="take" disabled></button>`
      : `<div class="obd-room"><h2>Your modifier</h2>${start}<div class="obd-one" data-about role="button" aria-label="What it does">${modHTML(v.mod)}</div><p><b>${MODS[v.mod].name}</b> ${esc(modInfo(v.mod, v.start.replenish).text)}</p></div><button type="button" class="fly" data-fit="keep">Keep it</button><button type="button" data-fit="back">Give it back for another one</button>`);
    if (!pick) return;
    // Only marks what is chosen: the list drawn anew would jump back to its top.
    for (const b of el.querySelectorAll("[data-like]")) b.setAttribute("aria-pressed", String(b.dataset.like === liked));
    const take = el.querySelector("[data-fit]");
    take.disabled = !liked;
    put(take, liked ? `Take ${MODS[liked].name}` : "Tap a card, then confirm here");
  }

  function say() {
    const v = view, me = v.ships[v.me];
    if (!me) return "You are watching";
    if (v.phase === "grid") return "The grid is drawn";
    if (v.phase === "fit") return "Waiting for the others";
    if (v.phase === "over" && v.races > 1) {
      const best = Math.max(...v.ships.map((x) => x.points)), won = v.ships.filter((x) => x.points === best);
      return `${me.points < best ? `${won.map((x) => x.name).join(" and ")} ${won.length > 1 ? "win" : "wins"}` : won.length > 1 ? "You share the win" : "You win"} after ${v.races} races. You have ${me.points} points`;
    }
    if (v.phase === "result") return "The race is over: look at the board"; // which still shows its last moves
    if (v.phase === "over") return me.place === 1 ? (v.ships.filter((x) => x.place === 1).length > 1 ? "You share the win!" : "You win the race!") : me.place > 1 ? `You are number ${me.place}${me.line <= v.laps ? ": only you were left on the track" : ""}` : "You are out of the race";
    if (me.place > 0) return `You are over the line: number ${me.place}${v.phase === "move" ? ", with all who follow this round" : ""}`;
    if (me.place < 0) return "You are out of the race";
    if (v.picking) return swap ? "Which movement card goes back?" : v.leaders.includes(v.me) ? `You ${v.leaders.length > 1 ? "co-lead" : "lead"}: choose your move (no 6)` : wasBlocked(v, v.me) ? "You were blocked: choose again" : "Choose your move";
    if (v.going) return homeOf(v) ? `${MODS[homeOf(v).mod].name} takes you over the line` : goalsOf(v).length ? "Drag your ship, or tap a space" : "Blocked";
    if (v.phase === "pick") return "Waiting for the others";
    return v.moving >= 0 ? `${v.ships[v.moving].name} decides` : "The ships move";
  }
  /** The finish, if only a modifier reaches it (E-333): it is no space to tap. Without one the rules fly over the line by themselves. */
  const homeOf = (v) => (v.going ? (v.turn ?? []).find((c) => c.mod && c.targets.includes(-1)) : null);
  const goalsOf = (v) => { const seen = new Set(), s = shape(v.map); return !v.going ? [] : [...v.turn].sort((a, b) => (a.mod ? 1 : 0) - (b.mod ? 1 : 0)).flatMap((c) => c.targets.filter((to) => to >= 0 && to !== v.ships[v.me].space && !seen.has(to) && seen.add(to)).map((to) => ({ to, mod: c.mod && c.mod !== v.pick?.mod ? c.mod : null, send: c.mod, x: s.spaces[to].x, y: s.spaces[to].y }))); };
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
    const lines = !!info.prefs?.lines, key = `${v.map}${lines}`;
    if (map !== key) { map = key; $(".ground").innerHTML = trackImage(ctx.assetUrl(`tracks/${v.map}.webp`)) + (lines ? linksSVG(LINKS[v.map], s.spaces) : ""); }
    $(".turn").setAttribute("transform", `rotate(${-90 - here.angle}) translate(${-here.x} ${-here.y})`);
    $(".ships").innerHTML = v.ships.map((x, i) => (x.place ? "" : `<g data-of="${i}" transform="translate(${s.spaces[x.space].x} ${s.spaces[x.space].y}) rotate(${s.spaces[x.space].angle})">${shipImage(x.design, playerColor(info, x.seat), shipSize(x.design, s.w))}</g>`)).join("");
    // Your card's spaces, and with a dashed edge those that a modifier opens.
    const goals = goalsOf(v);
    $(".targets").style.setProperty("--c", playerColor(info, me.seat));
    $(".targets").innerHTML = goals.map((g) => `<g class="ob-target ${g.mod ? "mod" : ""}" data-to="${g.to}"><path d="${SLABS[v.map][g.to]}"/></g>`).join("");
    frame(here, goals, s.w, `${v.raceNo}|${v.map}|${me.space}|${v.going}|${v.round}`);
    const home = homeOf(v), sure = (v.turn ?? []).find((c) => !c.mod), mod = goals.find((g) => g.mod)?.mod, still = (v.turn ?? []).some((c) => c.mod === "brake" && c.targets.includes(me.space)); // a 1 with the brake: a button, as a tap on the ship would be too easy
    put($(".obd-go"), v.going ? `${home ? `<button type="button" data-finish>Over the line<small>${MODS[home.mod].name} used</small></button>` : ""}${mod ? `<p>Dashed: with ${MODS[mod].name}</p>` : ""}${sure && !sure.targets.length ? '<button type="button" data-stay>Stay<small>card back</small></button>' : ""}${still ? '<button type="button" data-still>Stand still<small>brake used</small></button>' : ""}` : "");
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
    put($(".obd-me"), `<button type="button" class="obd-ship" data-hangar aria-label="${v.changeShip ? "Change your ship" : "Show my ship on the board"}"><img alt="" src="${shipURL(me.design, playerColor(info, me.seat))}"></button><b>${me.position ? `${me.position}.` : ""}</b>${fuelHTML(me.gauge, me.fueled)}<span>Lap ${Math.min(v.laps, Math.max(1, me.line))}/${v.laps}</span><span class="obd-left">${me.cards} cards</span>`);
    // The card I played, until my ship has flown.
    const mineIs = v.flies != null && !me.place;
    $(".obd-played").hidden = !mineIs;
    $(".obd-played").style.setProperty("--c", playerColor(info, me.seat));
    // Before that, in the first round: the push of those at the back of the grid.
    if (!mineIs && me.push && v.picking) {
      $(".obd-played").hidden = false;
      put($(".obd-played"), `<i class="push">+${me.push}</i><div>Start push: you fly ${me.push} further this round</div>`);
    }
    // Early Ignition of the round before: first to move in this one.
    if (!mineIs && me.first && v.phase === "pick") {
      $(".obd-played").hidden = false;
      put($(".obd-played"), `<i class="push">1st</i><div>Early Ignition: you move first this round</div>`);
    }
    if (mineIs) put($(".obd-played"), `<i>${moveHTML(v.pick.card)}</i><div><b>You fly ${v.flies}</b>${[`Your move: ${v.pick.card || 1}`, me.push ? `+${me.push} start push` : "", v.pick.mod ? `with ${MODS[v.pick.mod].name}${v.pick.mod === "hyper-jump" ? " (a jump costs 1)" : ""}` : "", v.pulledBy.length ? `−1: ${esc(v.pulledBy.join(", "))}'s Gravity Well` : ""].filter(Boolean).join(" · ")}</div>`);
    // After being blocked: a card may be swapped, until I say that I keep them all.
    const offer = v.maySwap && passed !== `${v.raceNo}:${v.round}`;
    $(".obd-blocked").hidden = !offer;
    $(".obd-blocked [data-swap]").textContent = swap ? "Cancel" : "Swap";
    const m = v.mod && modInfo(v.mod, v.start.replenish), el = $(".obd-mod:not(.obd-blocked)");
    el.hidden = !m || (v.used && offer); // the room is for the cards then
    if (m) {
      el.className = `obd-mod ${v.used ? "used" : ""} ${offer ? "small" : ""} ${arm && v.picking && v.usable ? "armed" : ""}`;
      const button = v.used || !v.picking || !v.usable ? "" : m.when === "pick" ? `<button type="button" data-arm class="${arm ? "on" : ""}">${arm ? "Don't use" : "Use"}</button>` : m.when === "reset" ? '<button type="button" data-reset>Reset</button>' : "";
      put(el, `<i data-about role="button" aria-label="What ${m.name} does">${modArt(v.mod)}</i><div><b>${m.name}</b><br>${v.used ? "Used" : arm && v.picking && v.usable ? "Goes with your next card." : esc(m.text)}</div>${button}`);
    }
    if (!sling.busy?.()) {
      const chosen = v.pick && !v.picking ? v.hand.indexOf(v.pick.card) : -1;
      put($(".obd-hand"), v.hand.map((c, i) => (i === chosen ? '<div class="obd-card"></div>' : `<div class="obd-card ${v.picking && !swap && !v.playable.includes(c) ? "off" : ""} ${sel === i ? "sel" : ""}" data-sling="${i}">${moveHTML(c)}</div>`)).join(""));
    } else {
      // A card is on its way back or out (every tap is a short drag): the hand is drawn as soon as it is there.
      settleSoon();
    }
    put($(".obd-act"), v.picking && sel !== null && cardAt(sel) && !swap ? `<button type="button" class="fly" data-fly>Fly ${cardAt(sel)}${me.push ? ` + ${me.push}` : ""}${arm ? ` with ${m.name}` : ""}</button>` : v.canTakeBack ? `<button type="button" data-back>Take the ${v.pick.card} back</button>` : "");
  }
  /** While the ships move, a tap already chooses the card for the next round; it can be flown when that begins. */
  const ahead = (v) => v.phase === "move" && !v.going && !v.ships[v.me]?.place;
  /** Where the chosen card is in the new hand: my own move takes a card out and draws one. */
  function carry(old, v) {
    const card = old.hand?.[sel], out = v.pick && !v.picking ? v.hand.indexOf(v.pick.card) : -1;
    if (sel === null || !card || old.raceNo !== v.raceNo || old.swapped?.n !== v.swapped?.n || !(ahead(v) || v.going || v.picking)) return null;
    const at = v.hand[sel] === card && sel !== out ? sel : v.hand.findIndex((c, i) => c === card && i !== out);
    if (at >= 0 && v.picking && !v.playable.includes(card)) return ctx.toast("You lead now: no 6"), null;
    return at < 0 ? null : at;
  }
  /** My ship lights up on the board: a live gesture, no move. */
  function findMe() {
    if (view.ships[view.me]?.place) return ctx.toast("Your ship is not on the track any more");
    ctx.gesture?.({ id: "find" }); // the table lets only the fields of a card pushed off through
    ctx.vibrate?.(30);
  }
  box.addEventListener("click", async (e) => {
    const at = (s) => e.target.closest?.(s), card = at("[data-sling]");
    if (dropped) return; // the click that ends a drop is no tap on the card
    if (at(".obd-about")) return void ($(".obd-about").hidden = true);
    if (at("[data-about]")) return about(view.mod);
    if (at(".obd-swapped")) return void ($(".obd-swapped").hidden = true);
    const ship = at("[data-ship]")?.dataset.ship;
    const like = at("[data-like]")?.dataset.like, fit = at("[data-fit]")?.dataset.fit;
    if (like) { liked = like; render(); }
    else if (fit) await ctx.send("fit", fit === "take" ? { mod: liked } : { back: fit === "back" });
    else if (at("[data-hangar]") && !view.changeShip) findMe();
    else if (at("[data-hangar]")) { $(".obd-hangar").hidden = false; drawHangar(); }
    else if (ship === "done") keepShip();
    else if (ship) await ctx.send("ship", { design: Number(ship) });
    else if (at("[data-home]")) { eyeKey = ""; render(); }
    else if (at("[data-stay]")) await ctx.send("go", { to: null });
    else if (at("[data-finish]")) await ctx.send("go", { to: -1, mod: homeOf(view)?.mod });
    else if (at("[data-still]")) await ctx.send("go", { to: view.ships[view.me].space, mod: "brake" });
    else if (at("[data-arm]")) { arm = !arm; render(); }
    else if (at("[data-reset]")) { swap = false; sel = null; await ctx.send("swap", { mod: "computer-reset" }); }
    else if (at("[data-keep]")) { passed = `${view.raceNo}:${view.round}`; swap = false; sel = null; render(); }
    else if (at("[data-swap]")) { swap = !swap; sel = null; render(); }
    else if (at("[data-fly]")) await fly(sel);
    else if (at("[data-back]")) await ctx.send("back");
    else if (onShip && at(".obd-map") && onMine(e)) findMe(); // not when it flew under the finger
    else if (card && ahead(view)) {
      early = true; // no "Wait for the next round" then
      const i = Number(card.dataset.sling);
      sel = sel === i ? null : i;
      render();
    }
    else if (card && view.picking) {
      const i = Number(card.dataset.sling);
      if (swap) { swap = false; await ctx.send("swap", { card: cardAt(i) }); return; }
      if (!view.playable.includes(cardAt(i))) return ctx.toast("The leader may not fly a 6");
      sel = sel === i ? null : i;
      render();
    }
  });
  const mine = () => $(`.ships [data-of="${view.me}"]`);
  const onMine = (e) => document.elementsFromPoint(e.clientX, e.clientY).some((x) => mine()?.contains(x));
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
    update(v, events, i) {
      const well = events?.find((e) => e.name === "reveal")?.data?.wells?.find((w) => w.target === v.me);
      if (well) ctx.toast?.(well.held ? `Your shield holds ${v.ships[well.ship].name}'s Gravity Well` : `${v.ships[well.ship].name}'s Gravity Well: you fly one space less`);
      if (view && (view.round !== v.round || !v.picking)) { swap = false; if (!v.picking) arm = false; }
      if (view) sel = view.picking && !v.picking ? null : carry(view, v);
      view = v; info = i;
      box.dataset.me = String(v.me);
      firstShip();
      render();
      const n = v.swapped?.n ?? 0;
      if (shown !== null && n > shown) showSwap(v.swapped);
      shown = n;
      const fresh = v.renewed?.n ?? 0;
      if (renewed !== null && fresh > renewed) showMod(v.renewed.from, v.mod);
      renewed = fresh;
    },
    destroy() { clearTimeout(hide); clearTimeout(settling); hear.abort(); letGo(); sling.destroy(); },
  };
}
