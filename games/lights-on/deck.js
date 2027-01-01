// Lights On on the phone (E-209, E-210): the toolbox. In its lid, for this player only: their role and their favourite
// district (a tap covers them). Below it the five cards. A card is flung onto the board (the platform's sling), let go
// over a square of the small map or over a player, or put there with two taps: it then lies there on the board as well
// (view.held), and either side can move, turn, lay it or take it back. The small map shows it wherever it is moved on
// the board. So nobody needs to reach the board. Before one's turn a choice is the phone's own business.
import { esc, playerColor, remainingMs, ROT, useStyles } from "/shared/board-kit.js";
import { slingDeck } from "/shared/sling.js";
import { cableSVG, cardHTML, CARDS, CELLS, cellLayers, district, facePos, fedSides, H, ICON, isLine, layers, leanOf, lookedAt, maskOf, noUse, pastText, pictureOf, PLANT, placeName, power, rolePos, terminalsSVG, turnsOf, W, verbOf } from "/games/lights-on/assets/shared.js";
import { FACES, isWoman, KEY, recall } from "/games/lights-on/assets/portraits.js";

export function mount(root, ctx) {
  useStyles("/games/lights-on/assets/shared.css");
  useStyles("/games/lights-on/deck.css");
  root.innerHTML = `<div class="lod" data-lights-on-deck>
    <header class="lod-top"><button type="button" class="lod-me" aria-label="Your portrait: tap to choose another"><i class="lo-facepic"></i></button><b class="lod-say"></b><span class="lod-facts"></span></header>
    <button type="button" class="lod-lid" aria-label="Your secret: tap to cover or show it"></button>
    <div class="lod-mid"><div class="lod-map"><div class="lod-grid"><div class="lod-cells"></div><div class="lod-held" hidden></div></div></div><div class="lod-people" hidden></div></div>
    <p class="lod-hint"></p>
    <div class="lod-hand"></div>
    <div class="lod-act"></div>
    <div class="lod-bin" hidden>${ICON.bin}<span>Throw away</span></div>
    <div class="lod-watch" hidden>${ICON.star}<h2>Starview</h2><p>The game waits while the board shows the current star constellations. Tap a star or a planet there to learn its name.</p></div>
    <div class="lod-faces" hidden></div>
    <div class="lod-end" hidden></div></div>`;
  const box = root.querySelector(".lod"), $ = (s) => box.querySelector(s);
  let view = null, info = null, gone = false, sending = false, covered = false;
  let pick = null; // { id, rot, cell, to, toss }: what is chosen here
  const nameOf = (seat) => view?.players[seat]?.name ?? "?";
  const cardOf = (id) => view?.hand.find((c) => c.id === id);
  const held = () => (view?.held?.seat === view?.me ? view.held : null);
  /** The card on the board, or else the one picked in the hand. */
  const chosen = () => { const h = held(); return h ? cardOf(h.card) : pick ? cardOf(pick.id) : null; };

  async function send(name, payload) {
    if (sending) return false;
    sending = true;
    drawAct();
    const r = await ctx.send(name, payload);
    sending = false;
    if (gone) return false;
    if (r.ok && name !== "fling") pick = null; // a card flung is still the chosen one until the table shows it
    draw();
    return r.ok;
  }

  // ---------- flinging a card to the board ----------
  let down = { x: 0, y: 0 };
  box.addEventListener("pointerdown", (e) => ((down = { x: e.clientX, y: e.clientY }), (dragged = null)));
  /** Under the hand, where a dragged card is thrown away: the strip is there while a card is dragged (E-267). */
  const binAt = (e) => { const b = $(".lod-bin"); return !b.hidden && e.clientY > b.getBoundingClientRect().top - 10; };
  let binned = false; // the last card was dropped there: no word then about why it can't be flung
  const sling = slingDeck(box, Object.create(ctx, { toast: { value: (t) => binned || ctx.toast(t) } }), {
    line: () => $(".lod-hand").getBoundingClientRect().top - 46,
    canSling: (id) => {
      const c = cardOf(Number(id));
      if (!view?.myTurn) return "Wait for your turn";
      if (held()) return "Your card is on the board already";
      if (c && isLine(c.kind) && view.blown) return "Your fuse is blown: no lines until it is repaired";
      return true;
    },
    onSling: async (id) => {
      const c = cardOf(Number(id)), rot = pick?.id === c.id ? pick.rot : 0, at = dropped;
      dropped = null;
      return send("fling", { card: c.id, ...(at ? { rot, ...place(c, rot, at) } : { rot }) });
    },
  });
  /** Where the card was let go: over a square of the map or a player, if any. Heard before the sling hears it. */
  let dropped = null, dragged = null;
  box.addEventListener("pointerup", (e) => {
    const el = dragged;
    const thrown = binned = !!el && binAt(e);
    dragged = null;
    dropped = null;
    $(".lod-bin").hidden = true;
    if (!el) return;
    // Under the hand: the card goes back into it, and the phone asks right away.
    if (thrown) return void ((pick = { id: Number(el.dataset.sling), rot: 0, cell: null, to: null, toss: true }), ctx.vibrate(10), draw());
    const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    const who = [...box.querySelectorAll(".lod-people:not([hidden]) [data-seat]")].find((b) => { const q = b.getBoundingClientRect(); return [[x, y], [e.clientX, e.clientY]].some(([a, c]) => a > q.left && a < q.right && c > q.top && c < q.bottom); });
    if (who) return void (dropped = { to: Number(who.dataset.seat) });
    const m = $(".lod-map").getBoundingClientRect();
    if (!$(".lod-map").hidden && x > m.left && x < m.right && y > m.top && y < m.bottom) dropped = { x, y };
  }, { capture: true });
  box.addEventListener("pointercancel", () => ((dragged = null), ($(".lod-bin").hidden = true)), { capture: true });
  box.addEventListener("pointermove", (e) => {
    if (dragged) return void $(".lod-bin").classList.toggle("over", binAt(e));
    const el = e.buttons || e.pointerType === "touch" ? e.target.closest?.("[data-sling]") : null;
    if (!el || dragged || Math.hypot(e.clientX - down.x, e.clientY - down.y) < 12) return;
    dragged = el;
    $(".lod-bin").hidden = !!held() || view?.phase !== "playing";
    $(".lod-bin").classList.toggle("over", binAt(e));
    // A card for a player: their names come up under the finger.
    const c = cardOf(Number(el.dataset.sling));
    if ((c?.kind === "blow" || c?.kind === "fix") && !held()) (pick = { id: c.id, rot: 0, cell: null, to: null, toss: false }), drawPeople();
  });
  /** A place for a card near a point of the page: { cell, rot } on the map (a square that takes it if one is near), or { to }. */
  function place(c, rot, at) {
    if ("to" in at) return { to: at.to };
    const may = new Set(isLine(c.kind) ? c.fits.flat() : c.cells);
    const size = box.querySelector(".lod-cell").getBoundingClientRect().width;
    let cell = null, near = size * 0.75, over = null, close = Infinity; // a square that fits beside the finger, but no farther
    for (const el of box.querySelectorAll(".lod-cell")) {
      const n = Number(el.dataset.cell), r = el.getBoundingClientRect(), d = Math.hypot(at.x - r.left - r.width / 2, at.y - r.top - r.height / 2);
      if (d < close) (close = d), (over = n);
      if (may.has(n) && d < near) (near = d), (cell = n);
    }
    cell ??= over;
    if (isLine(c.kind) && !c.fits[rot].includes(cell)) rot = [1, 2, 3].map((k) => (rot + k) % 4).find((r) => c.fits[r].includes(cell)) ?? rot;
    return { cell, rot };
  }
  const flush = () => {
    if (gone) return;
    if (sling.busy()) return void setTimeout(flush, 60);
    draw();
  };

  // ---------- drawing ----------
  let sort = "all";
  /** Once a game: the portrait this player chose in an earlier one, if the table remembers it. */
  let asked = "";
  async function recallPortrait() {
    const name = nameOf(view.me);
    if (view.facePicked || asked === name || !ctx.store) return;
    asked = name;
    try {
      const face = recall(await ctx.store.get(KEY), name);
      if (face !== null && !gone && !view.facePicked && nameOf(view.me) === name) ctx.send("face", { face, remembered: true });
    } catch {} // the table can't be asked just now: the matched one stays
  }
  /** The sixteen portraits to choose from; those of others are taken. */
  function drawFaces() {
    const el = $(".lod-faces");
    if (el.hidden) return;
    const mine = view.players[view.me].face, taken = new Set(view.order.map((s) => view.players[s].face));
    const kinds = [["all", "All"], ["women", "Women"], ["men", "Men"]], show = Array.from({ length: FACES }, (_, i) => i).filter((i) => sort === "all" || isWoman(i) === (sort === "women"));
    el.innerHTML = `<h2>Your portrait</h2><nav>${kinds.map(([k, text]) => `<button type="button" data-sort="${k}" aria-pressed="${k === sort}">${text}</button>`).join("")}</nav><div>${show.map((i) => `<button type="button" data-face="${i}" class="${i === mine ? "on" : ""}" ${taken.has(i) && i !== mine ? "disabled" : ""} aria-label="Portrait ${i + 1}${i === mine ? ", yours" : taken.has(i) ? ", taken" : ""}"><i class="lo-facepic" style="${facePos(i)}"></i></button>`).join("")}</div><button type="button" class="done" data-face="done">Done</button>`;
  }
  function drawTop() {
    const v = view, over = !!v.reveal, choosing = v.phase === "starter" || v.phase === "drawing";
    $(".lod-say").textContent = over ? "The round is over" : v.sky.watch ? "Starview" : choosing ? "Who begins?" : v.myTurn ? "Your turn" : `${nameOf(v.turn)} is on`;
    box.classList.toggle("go", v.myTurn);
    $(".lod-me i").style.cssText = facePos(v.players[v.me].face);
    drawFaces();
    $(".lod-facts").innerHTML = `<span title="Lights on">${ICON.bulb}<b>${v.lights}</b> of ${v.need}</span><span title="Cards left">${ICON.cards}<b>${v.left}</b></span>${v.rounds > 1 ? `<span>Round ${v.round}/${v.rounds}</span>` : ""}`;
  }
  function drawLid() {
    const v = view, star = v.role === "stars", d = district(v.fav);
    const lit = !!power(maskOf(v.grid)).live[v.fav], seen = Object.entries(v.known).map(([c, bad]) => `${placeName(Number(c))}: ${bad ? "faulty!" : "works"}`).join(" · ");
    const el = $(".lod-lid");
    el.classList.toggle("covered", covered);
    el.classList.toggle("stars", star && !covered);
    el.innerHTML = covered
      ? `<i class="lod-medal hid">${ICON.fuse}</i><span><b>Your secret is covered</b><small>Tap to look</small></span>`
      : `<i class="lod-medal lo-role" style="${rolePos(v.role)}"></i><span><b>${star ? "You are a stargazer" : "You are crew"}</b><small>${star ? "Keep the city dark till dawn" : `Switch ${v.need} lights on before dawn`}</small><small class="lod-stars">${v.roles.crew + v.roles.stars > v.order.length ? "Maybe one stargazer" : `${v.roles.stars} ${v.roles.stars === 1 ? "stargazer" : "stargazers"} among you`}</small>${seen ? `<small class="lod-seen">${esc(seen)}</small>` : ""}</span>
        <span class="lod-fav ${lit !== star ? "yes" : ""}"><i class="lod-dist ${lit ? "live" : ""}">${cellLayers(v.fav)}</i><small>${star ? "Keep dark" : "Light up"}<b>${d.name}</b></small></span>`;
  }

  /** How many quarter turns the map takes, so that it lies as this player sees the board. */
  const mapTurn = () => {
    const mine = ROT[info?.viewEdge] ?? 0;
    return (((-mine / 90) % 4) + 4) % 4;
  };
  function drawMap() {
    const v = view, r = $(".lod-mid").getBoundingClientRect();
    const size = (cols, rows) => Math.floor(Math.min((r.width - 8) / cols, (r.height - 8) / rows));
    let t = mapTurn();
    // Seen from the board's short side the map stands upright; on a phone too short for that it lies as on the board.
    if (t % 2 && size(H, W) < 22 && size(W, H) > size(H, W)) t = 0;
    const side = t % 2 === 1, cols = side ? H : W, rows = side ? W : H, s = Math.max(12, size(cols, rows));
    const h = held(), c = chosen(), on = h ?? pick, mask = maskOf(v.grid), pw = power(mask), off = !!c && isLine(c.kind) && v.blown;
    const now = off ? [] : c ? (c.fits ? c.fits[on.rot] : c.cells) : [], some = c?.fits && !off ? new Set(c.fits.flat()) : new Set();
    const up = `transform:rotate(${-t * 90}deg)`;
    let html = "";
    for (let i = 0; i < CELLS; i++) {
      const g = v.grid[i], d = district(i), live = i === PLANT || (!!pw.live[i] && i !== v.faulty), end = d || i === PLANT;
      const cls = ["lod-cell", g ? "line" : d ? "district" : i === PLANT ? "plant" : "empty", live ? "live" : "", now.includes(i) ? "now" : some.has(i) ? "some" : "", v.faulty === i ? "faulty" : ""].join(" ");
      html += `<i class="${cls}" data-cell="${i}" style="left:${(i % W) * 120}px;top:${Math.floor(i / W) * 120}px">${g ? `<span style="transform:rotate(${g.rot * 90}deg)">${layers(pictureOf(g.kind, g.id))}</span><svg viewBox="-60 -60 120 120">${cableSVG(g.kind, g.rot)}</svg>` : (end ? `<span style="${up}">${cellLayers(i)}</span>` : "")}${end ? `<svg viewBox="-60 -60 120 120">${terminalsSVG(i, i === PLANT ? 15 : live ? fedSides(mask, pw.live, i) : 0)}</svg>` : ""}${d ? `<em style="${up}">${d.name}${v.faulty === i ? " ✕" : ""}</em>` : ""}</i>`;
    }
    const map = $(".lod-map");
    map.dataset.turn = String(t);
    map.style.width = `${cols * s}px`;
    map.style.height = `${rows * s}px`;
    $(".lod-grid").style.transform = `translate(-50%, -50%) scale(${s / 120}) rotate(${t * 90}deg)`;
    $(".lod-cells").innerHTML = html;
    drawHeld(c, on, t, !!h);
  }
  /** The card on its way, on the map: straight and green where it fits, leaning anywhere else. It glides after the board's. */
  function drawHeld(c, on, t, real) {
    const el = $(".lod-held");
    el.hidden = !c || on.cell === null || on.cell === undefined;
    if (el.hidden) return void (el.dataset.card = "");
    const line = isLine(c.kind), ok = line ? c.fits[on.rot].includes(on.cell) : c.cells.includes(on.cell);
    const key = `${c.id}.${on.rot}`;
    if (el.dataset.card !== key) (el.dataset.card = key), (el.innerHTML = cardHTML(c.kind, { id: c.id, rot: on.rot }));
    el.classList.toggle("ok", ok);
    el.classList.toggle("plan", !real);
    el.style.transform = `translate(${(on.cell % W) * 120}px, ${Math.floor(on.cell / W) * 120}px) rotate(${(line ? 0 : -t * 90) + (ok ? 0 : leanOf(c.id))}deg)`;
  }
  function drawPeople() {
    const h = held(), c = chosen(), to = h ? h.to : pick?.to, on = c && (c.kind === "blow" || c.kind === "fix");
    $(".lod-people").hidden = !on;
    $(".lod-map").hidden = !!on;
    if (!on) return;
    $(".lod-people").innerHTML = view.order
      .map((s) => {
        const p = view.players[s], ok = c.seats.includes(s);
        return `<button type="button" data-seat="${s}" class="${to === s ? "on" : ""}" ${ok ? "" : "disabled"} style="--seat:${playerColor(info, s)}"><i class="lo-facepic" style="${facePos(p.face)}"></i><span><b>${esc(p.name)}${s === view.me ? " (you)" : ""}</b><small>${p.blown ? "Fuse blown" : "Fuse is fine"}</small></span></button>`;
      })
      .join("");
  }
  let handKey = "";
  function drawHand() {
    const v = view, h = held();
    const key = v.hand.map((c) => c.id).join(",");
    const el = $(".lod-hand");
    if (key !== handKey) {
      const before = new Set(handKey.split(","));
      const first = handKey === "";
      handKey = key;
      el.innerHTML = v.hand.map((c) => `<div class="lod-slot"><div class="lod-card" data-sling="${c.id}" role="button" tabindex="0" aria-label="${CARDS[c.kind].name}">${cardHTML(c.kind, { id: c.id })}</div><small>${CARDS[c.kind].name}</small></div>`).join("");
      if (!first) for (const c of v.hand) if (!before.has(String(c.id))) sling.receive(el.querySelector(`[data-sling="${c.id}"]`), { delay: 250 });
    }
    for (const c of v.hand) {
      const e = el.querySelector(`[data-sling="${c.id}"]`), line = isLine(c.kind);
      e.classList.toggle("on", pick?.id === c.id);
      e.classList.toggle("off", line && v.blown);
      e.classList.toggle("away", h?.card === c.id);
      // The sling hides a card it has sent off; it is back in the toolbox now (faint while it lies on the board).
      e.classList.remove("sling-drag", "sling-armed");
      e.style.visibility = e.style.transform = "";
      const rot = pick?.id === c.id ? pick.rot : 0;
      if (line && e.dataset.rot !== String(rot)) {
        e.dataset.rot = String(rot);
        e.innerHTML = cardHTML(c.kind, { id: c.id, rot });
      }
    }
  }
  function drawAct() {
    const v = view, h = held(), c = pick ? cardOf(pick.id) : null, el = $(".lod-act"), hint = $(".lod-hint");
    const btn = (d, icon, text, cls = "", off = false) => `<button type="button" data-do="${d}" class="${cls}" ${off || sending ? "disabled" : ""}>${icon}<span>${text}</span></button>`;
    box.classList.toggle("onboard", !!h);
    if (h) {
      const line = isLine(h.kind);
      const fitsTurned = line && h.cell !== null && h.fits.flat().includes(h.cell);
      const none = noUse(h.kind, h, v.faulty);
      hint.textContent = none ? `${none} Throw it away?` : h.ok ? (line ? "It fits. Lay it there?" : h.to !== null ? `${CARDS[h.kind].name} for ${h.to === v.me ? "yourself" : nameOf(h.to)}?` : h.kind === "look" ? `Look at the ${placeName(h.cell)}?` : "Remove this line?") : fitsTurned ? "It doesn't fit this way. Turn it." : line ? "Drag it on the board, or tap a framed square here." : h.kind === "cut" ? "Tap a line here, or drop it on one on the board." : h.kind === "look" ? (lookedAt(h.kind, h, h.cell) ?? "Tap a corner district, or drop it on one on the board.") : "Choose a player here, or drop it on their box on the board.";
      el.innerHTML = btn("back", ICON.back, "Take back") + (line && !v.blown ? btn("hturn", ICON.turn, "Turn") : "") + (none ? btn("htoss", ICON.bin, "Throw away", "go") : btn("hok", ICON.ok, verbOf(h.kind), "go", !h.ok));
      return;
    }
    if (!c) {
      const last = v.past.at(-1);
      hint.textContent = v.phase === "starter" ? "Look at your cards. The table chooses on the board who begins." : v.phase === "drawing" ? "Look at the board: a light draws who begins." : v.phase !== "playing" ? "" : v.myTurn ? (v.blown ? "Your fuse is blown. Play an action card or throw one away." : "Fling a card up onto the board, or tap it to play it here.") : last ? `${last.seat === v.me ? "You" : nameOf(last.seat)} ${pastText(last, nameOf)}.` : "Look at your cards while you wait.";
      el.innerHTML = "";
      return;
    }
    const line = isLine(c.kind), any = line ? c.fits.some((f) => f.length) : c.cells.length + c.seats.length > 0;
    const ok = line ? pick.cell !== null && c.fits[pick.rot].includes(pick.cell) : c.cells.includes(pick.cell) || c.seats.includes(pick.to);
    if (pick.toss) hint.textContent = "Throw this card away, face down?";
    else if (line && v.blown) hint.textContent = "Your fuse is blown: no lines until it is repaired.";
    else if (!any) hint.textContent = noUse(c.kind, c, v.faulty) ?? `${CARDS[c.kind].text} There is no place for it now.`;
    else if (ok) hint.textContent = line ? "It fits. Lay it here?" : c.kind === "look" ? `Look at the ${placeName(pick.cell)}?` : c.kind === "cut" ? "Remove this line?" : `${CARDS[c.kind].name} for ${pick.to === v.me ? "yourself" : nameOf(pick.to)}?`;
    else if (line && pick.cell !== null) hint.textContent = "It doesn't fit this way. Turn it.";
    else hint.textContent = line ? "Tap a framed square on the map, or drag the card there." : c.kind === "cut" ? "Cable cutter: tap a line on the map." : c.kind === "look" ? (lookedAt(c.kind, c, pick.cell) ?? "Telescope: tap a corner district.") : `${CARDS[c.kind].name}: choose a player, or drag it onto one.`;
    el.innerHTML = pick.toss
      ? btn("no", ICON.back, "Keep it") + btn("toss2", ICON.bin, v.myTurn ? "Throw it away" : "Wait for your turn", "go", !v.myTurn)
      : btn("toss", ICON.bin, "Throw away") + (line && !v.blown ? btn("turn", ICON.turn, "Turn") : "") + btn("ok", ICON.ok, v.myTurn ? verbOf(c.kind) : "Wait", "go", !ok || !v.myTurn || (line && v.blown));
  }
  function drawEnd() {
    const r = view.reveal, el = $(".lod-end");
    el.hidden = !r;
    if (!r) return;
    const g = r.result.gains[view.me], star = view.role === "stars", mine = star !== r.result.crew;
    el.className = `lod-end ${r.result.crew ? "crew" : "night"}`;
    el.innerHTML = `<i class="lod-big lo-role" style="${rolePos(view.role)}"></i><h2>${r.result.crew ? "Lights on!" : "Dawn, and a dark city"}</h2>
      <p>You were ${star ? "a stargazer" : "crew"}: ${mine ? `you win the round, ${g.win} points` : "no points for the city"}.<br>${star ? "Dark" : "Lit"} ${esc(placeName(view.fav))}: ${g.fav ? `as you wished, ${g.fav} points` : "not this time"}.</p>
      <ul>${view.order.map((s) => `<li><i class="lo-facepic" style="${facePos(view.players[s].face)}"></i><b>${esc(nameOf(s))}</b><i class="lo-role" style="${rolePos(r.roles[s])}"></i><span>${r.roles[s] === "stars" ? "Stargazer" : "Crew"}</span><em>${view.players[s].points}</em></li>`).join("")}</ul>
      ${view.phase === "roundEnd" ? `<small class="lod-next"></small>` : ""}`;
    tellNext();
  }
  /** The countdown to the next round as the board shows it; stopped, the table starts it. */
  let nextTimer = 0;
  function tellNext() {
    clearTimeout(nextTimer);
    const el = $(".lod-next");
    if (!el || gone || !view.pause) return;
    const left = view.pause.stopped ? null : (view.pause.left ?? remainingMs(info, "next"));
    el.textContent = left === null ? "The table starts the next round." : `The next round begins in ${Math.ceil(left / 1000)} s.`;
    if (left !== null) nextTimer = setTimeout(tellNext, 250);
  }
  function draw() {
    if (!view || gone) return;
    if (pick && (!cardOf(pick.id) || held())) pick = null;
    $(".lod-watch").hidden = !view.sky.watch;
    drawTop();
    drawLid();
    drawPeople();
    drawHand();
    drawAct();
    drawMap();
    drawEnd();
  }

  // ---------- touching ----------
  function choose(id) {
    const c = cardOf(id);
    if (!c || held()) return;
    if (pick?.id === id) {
      if (isLine(c.kind)) return turn(); // a second tap turns the card
      pick = null;
    } else pick = { id, rot: 0, cell: null, to: null, toss: false };
    // A turn that fits somewhere is a better start than one that doesn't.
    if (pick && c.fits && !c.fits[0].length) pick.rot = Math.max(0, c.fits.findIndex((f) => f.length));
    draw();
  }
  function turn() {
    const n = turnsOf(cardOf(pick.id).kind).length;
    if (n > 1) pick.rot = (pick.rot + 1) % 4;
    pick.toss = false;
    ctx.vibrate(10);
    draw();
  }
  box.addEventListener("click", (e) => {
    // A card dragged a little and let go is no tap.
    if (!view || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 12) return;
    if (e.target.closest(".lod-me")) return ($(".lod-faces").hidden = false), drawFaces();
    const kind = e.target.closest("[data-sort]")?.dataset.sort;
    if (kind) return void ((sort = kind), drawFaces());
    const face = e.target.closest("[data-face]")?.dataset.face;
    if (face === "done") return void ($(".lod-faces").hidden = true);
    if (face) return void ctx.send("face", { face: Number(face) });
    if (e.target.closest(".lod-lid")) return (covered = !covered), drawLid();
    const card = e.target.closest("[data-sling]");
    if (card) return choose(Number(card.dataset.sling));
    const who = e.target.closest("[data-seat]");
    if (who) return put({ to: Number(who.dataset.seat) });
    const what = e.target.closest("[data-do]")?.dataset.do;
    if (what) return press(what);
    if (e.target.closest(".lod-map")) put({ x: e.clientX, y: e.clientY });
  });
  /** Put the chosen card, or the one on the board, on a square of the map or on a player. On one's turn it goes there on the board. */
  function put(at) {
    const h = held(), c = chosen();
    if (!c || (isLine(c.kind) && view.blown)) return;
    const on = h ?? pick, to = place(c, on.rot, at);
    // A second tap on the card's own square turns it.
    if (isLine(c.kind) && on.cell === to.cell) return h ? press("hturn") : turn();
    ctx.vibrate(10);
    if (h) return void send("aim", { rot: h.rot, ...to });
    pick = { ...pick, rot: to.rot ?? pick.rot, cell: to.cell ?? null, to: to.to ?? null, toss: false };
    draw();
    if (view.myTurn) send("fling", { card: c.id, rot: pick.rot, cell: pick.cell, to: pick.to });
  }
  function press(what) {
    const h = held();
    if (what === "back") return void send("back", {});
    if (what === "hturn") return void send("aim", { rot: (h.rot + 1) % 4, cell: h.cell, to: h.to });
    if (what === "htoss") return void send("toss", { card: h.card });
    if (what === "hok") return void (isLine(h.kind) ? send("lay", { card: h.card, cell: h.cell, rot: h.rot }) : send("play", { card: h.card, cell: h.cell, to: h.to }));
    if (!pick) return;
    if (what === "turn") return turn();
    if (what === "toss") return (pick.toss = true), draw();
    if (what === "no") return (pick.toss = false), draw();
    if (what === "toss2") return void send("toss", { card: pick.id });
    if (what === "ok") send(isLine(cardOf(pick.id).kind) ? "lay" : "play", { card: pick.id, cell: pick.cell, rot: pick.rot, to: pick.to });
  }

  const sizes = new ResizeObserver(() => view && !gone && drawMap());
  sizes.observe($(".lod-mid"));
  return {
    update(v, events, i) {
      const before = view;
      view = v;
      info = i;
      if (before) {
        const lit = (x) => !!power(maskOf(x.grid)).live[x.fav];
        if (before.round === v.round && lit(before) !== lit(v)) ctx.vibrate(80);
        if (!before.blown && v.blown) ctx.vibrate(200);
        if (before.round !== v.round) (pick = null), (covered = false), (handKey = "");
      }
      flush();
      recallPortrait();
    },
    destroy() {
      gone = true;
      clearTimeout(nextTimer);
      sizes.disconnect();
      sling.destroy();
      root.innerHTML = "";
    },
  };
}
