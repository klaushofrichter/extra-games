// Lights On on the phone (E-209, E-210): the toolbox. In its lid, for this player only: their role and their favourite
// district (a tap covers them). Below it the five cards. A card can be flung onto the board (the platform's sling) and
// placed there with a finger, or played here on the small map: tap the card, tap a square, turn it, Lay it. So nobody
// needs to reach the board. Choosing here is the phone's own business; the rules hear only of moves and of a card that is
// on the board.
import { esc, playerColor, ROT, useStyles } from "/shared/board-kit.js";
import { slingDeck } from "/shared/sling.js";
import { cableSVG, cardHTML, CARDS, CELLS, cellLayers, district, facePos, H, ICON, isLine, layers, maskOf, pastText, pictureOf, PLANT, placeName, power, rolePos, turnsOf, W } from "/games/lights-on/assets/shared.js";

export function mount(root, ctx) {
  useStyles("/games/lights-on/assets/shared.css");
  useStyles("/games/lights-on/deck.css");
  root.innerHTML = `<div class="lod" data-lights-on-deck>
    <header class="lod-top"><b class="lod-say"></b><span class="lod-facts"></span></header>
    <button type="button" class="lod-lid" aria-label="Your secret: tap to cover or show it"></button>
    <div class="lod-mid"><div class="lod-map"></div><div class="lod-people" hidden></div></div>
    <p class="lod-hint"></p>
    <div class="lod-hand"></div>
    <div class="lod-act"></div>
    <div class="lod-end" hidden></div></div>`;
  const box = root.querySelector(".lod"), $ = (s) => box.querySelector(s);
  let view = null, info = null, gone = false, sending = false, covered = false;
  let pick = null; // { id, rot, cell, to, toss }: what is chosen here
  const nameOf = (seat) => view?.players[seat]?.name ?? "?";
  const cardOf = (id) => view?.hand.find((c) => c.id === id);
  const held = () => (view?.held?.seat === view?.me ? view.held : null);

  async function send(name, payload) {
    if (sending) return false;
    sending = true;
    drawAct();
    const r = await ctx.send(name, payload);
    sending = false;
    if (gone) return false;
    if (r.ok && name !== "fling") pick = null;
    draw();
    return r.ok;
  }

  // ---------- flinging a card to the board ----------
  const sling = slingDeck(box, ctx, {
    line: () => $(".lod-hand").getBoundingClientRect().top - 46,
    canSling: (id) => {
      const c = cardOf(Number(id));
      if (!view?.myTurn) return "Wait for your turn";
      if (held()) return "Your card is on the board already";
      if (c && isLine(c.kind) && view.blown) return "Your fuse is blown: no lines until it is repaired";
      return true;
    },
    onSling: async (id) => {
      const n = Number(id), rot = pick?.id === n ? pick.rot : 0;
      const ok = await send("fling", { card: n, rot });
      if (ok) pick = null;
      return ok;
    },
  });
  const flush = () => {
    if (gone) return;
    if (sling.busy()) return void setTimeout(flush, 60);
    draw();
  };

  // ---------- drawing ----------
  function drawTop() {
    const v = view, over = v.phase !== "playing";
    $(".lod-say").textContent = over ? "The round is over" : v.myTurn ? "Your turn" : `${nameOf(v.turn)} is on`;
    box.classList.toggle("go", v.myTurn);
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
      : `<i class="lod-medal lo-role" style="${rolePos(v.role)}"></i><span><b>${star ? "You are a stargazer" : "You are crew"}</b><small>${star ? "Keep the city dark till dawn" : `Switch ${v.need} lights on before dawn`}</small>${seen ? `<small class="lod-seen">${esc(seen)}</small>` : ""}</span>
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
    const c = pick ? cardOf(pick.id) : null, h = held(), pw = power(maskOf(v.grid)), off = !!c && isLine(c.kind) && v.blown;
    const now = off ? [] : c ? (c.fits ? c.fits[pick.rot] : c.cells) : [], some = c?.fits && !off ? new Set(c.fits.flat()) : new Set();
    let html = "";
    for (let i = 0; i < CELLS; i++) {
      const g = v.grid[i], d = district(i), live = i === PLANT || (!!pw.live[i] && i !== v.faulty);
      const here = pick?.cell === i ? c : h?.cell === i ? h : null, line = here && isLine(here.kind) ? here : null;
      const rot = line ? (here === h ? h.rot : pick.rot) : g?.rot ?? 0;
      const cls = ["lod-cell", g ? "line" : d ? "district" : i === PLANT ? "plant" : "empty", live ? "live" : "", now.includes(i) ? "now" : some.has(i) ? "some" : "", here ? "here" : "", line && !(here === h ? h.ok : now.includes(i)) ? "bad" : "", v.faulty === i ? "faulty" : ""].join(" ");
      const up = d || i === PLANT ? `transform:rotate(${-t * 90}deg)` : "";
      html += `<i class="${cls}" data-cell="${i}" style="left:${(i % W) * 120}px;top:${Math.floor(i / W) * 120}px">${line || g ? `<span style="transform:rotate(${rot * 90}deg)">${layers(pictureOf((line ?? g).kind, line ? line.id ?? line.card : g.id))}</span><svg viewBox="-60 -60 120 120">${cableSVG((line ?? g).kind, rot)}</svg>` : `<span style="${up}">${cellLayers(i)}</span>`}${d ? `<em style="${up}">${d.name}${v.faulty === i ? " ✕" : ""}</em>` : ""}</i>`;
    }
    const map = $(".lod-map");
    map.dataset.turn = String(t);
    map.style.width = `${cols * s}px`;
    map.style.height = `${rows * s}px`;
    map.innerHTML = `<div class="lod-grid" style="transform:translate(-50%, -50%) scale(${s / 120}) rotate(${t * 90}deg)">${html}</div>`;
  }
  function drawPeople() {
    const c = pick ? cardOf(pick.id) : null, on = c && (c.kind === "blow" || c.kind === "fix");
    $(".lod-people").hidden = !on;
    $(".lod-map").hidden = !!on;
    if (!on) return;
    $(".lod-people").innerHTML = view.order
      .map((s, i) => {
        const p = view.players[s], ok = c.seats.includes(s);
        return `<button type="button" data-seat="${s}" class="${pick.to === s ? "on" : ""}" ${ok ? "" : "disabled"} style="--seat:${playerColor(info, s)}"><i class="lo-facepic" style="${facePos(i)}"></i><span><b>${esc(p.name)}${s === view.me ? " (you)" : ""}</b><small>${p.blown ? "Fuse blown" : "Fuse is fine"}</small></span></button>`;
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
      hint.textContent = h.ok ? (line ? "It fits there." : "Play it there?") : line ? "Drag it to its square on the board, or take it back to play it here." : `On the board: drop it ${h.kind === "cut" ? "on a line" : h.kind === "look" ? "on a corner district" : "on a player's box"}.`;
      el.innerHTML = btn("back", ICON.back, "Take back") + (line ? btn("hturn", ICON.turn, "Turn") : "") + btn("hok", ICON.ok, line ? "Lay it" : "Play it", "go", !h.ok);
      return;
    }
    if (!c) {
      const last = v.past.at(-1);
      hint.textContent = v.phase !== "playing" ? "" : v.myTurn ? (v.blown ? "Your fuse is blown. Play an action card or throw one away." : "Fling a card up onto the board, or tap it to play it here.") : last ? `${last.seat === v.me ? "You" : nameOf(last.seat)} ${pastText(last, nameOf)}.` : "Look at your cards while you wait.";
      el.innerHTML = "";
      return;
    }
    const line = isLine(c.kind), any = line ? c.fits.some((f) => f.length) : c.cells.length + c.seats.length > 0;
    const ok = line ? pick.cell !== null && c.fits[pick.rot].includes(pick.cell) : c.cells.includes(pick.cell) || c.seats.includes(pick.to);
    if (pick.toss) hint.textContent = "Throw this card away, face down?";
    else if (line && v.blown) hint.textContent = "Your fuse is blown: no lines until it is repaired.";
    else if (!any) hint.textContent = `${CARDS[c.kind].text} There is no place for it now.`;
    else if (ok) hint.textContent = line ? "It fits. Lay it here?" : c.kind === "look" ? `Look at the ${placeName(pick.cell)}?` : c.kind === "cut" ? "Cut this line?" : `${CARDS[c.kind].name} for ${pick.to === v.me ? "yourself" : nameOf(pick.to)}?`;
    else if (line && pick.cell !== null) hint.textContent = "It doesn't fit this way. Turn it.";
    else hint.textContent = line ? "Tap a bright square on the map." : c.kind === "cut" ? "Cable cutter: tap a line on the map." : c.kind === "look" ? "Telescope: tap a corner district." : `${CARDS[c.kind].name}: choose a player.`;
    el.innerHTML = pick.toss
      ? btn("no", ICON.back, "Keep it") + btn("toss2", ICON.bin, v.myTurn ? "Throw it away" : "Wait for your turn", "go", !v.myTurn)
      : btn("toss", ICON.bin, "Throw away") + (line ? btn("turn", ICON.turn, "Turn") : "") + btn("ok", ICON.ok, v.myTurn ? (line ? "Lay it" : "Play it") : "Wait", "go", !ok || !v.myTurn || (line && v.blown));
  }
  function drawEnd() {
    const r = view.reveal, el = $(".lod-end");
    el.hidden = !r;
    if (!r) return;
    const g = r.result.gains[view.me], star = view.role === "stars", mine = star !== r.result.crew;
    el.className = `lod-end ${r.result.crew ? "crew" : "night"}`;
    el.innerHTML = `<i class="lod-big lo-role" style="${rolePos(view.role)}"></i><h2>${r.result.crew ? "Lights on!" : "Dawn, and a dark city"}</h2>
      <p>You were ${star ? "a stargazer" : "crew"}: ${mine ? "you win the round, 3 points" : "no points for the city"}.<br>${star ? "Dark" : "Lit"} ${esc(placeName(view.fav))}: ${g.fav ? "as you wished, 2 points" : "not this time"}.</p>
      <ul>${view.order.map((s, i) => `<li><i class="lo-facepic" style="${facePos(i)}"></i><b>${esc(nameOf(s))}</b><i class="lo-role" style="${rolePos(r.roles[s])}"></i><span>${r.roles[s] === "stars" ? "Stargazer" : "Crew"}</span><em>${view.players[s].points}</em></li>`).join("")}</ul>
      ${view.phase === "roundEnd" ? "<small>The next round begins soon.</small>" : ""}`;
  }
  function draw() {
    if (!view || gone) return;
    if (pick && !cardOf(pick.id)) pick = null;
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
  let down = { x: 0, y: 0 };
  box.addEventListener("pointerdown", (e) => (down = { x: e.clientX, y: e.clientY }));
  box.addEventListener("click", (e) => {
    // A card dragged a little and let go is no tap.
    if (!view || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 12) return;
    if (e.target.closest(".lod-lid")) return (covered = !covered), drawLid();
    const card = e.target.closest("[data-sling]");
    if (card) return choose(Number(card.dataset.sling));
    const who = e.target.closest("[data-seat]");
    if (who && pick) return (pick.to = Number(who.dataset.seat)), (pick.toss = false), draw();
    const what = e.target.closest("[data-do]")?.dataset.do;
    if (what) return press(what);
    if (e.target.closest(".lod-map") && pick) tapMap(e);
  });
  function tapMap(e) {
    const c = cardOf(pick.id), line = isLine(c.kind);
    // The nearest square that can take the card, so that a finger needn't be exact.
    const may = new Set(line ? c.fits.flat() : c.cells);
    let best = null, near = 46;
    for (const el of box.querySelectorAll(".lod-cell")) {
      const n = Number(el.dataset.cell);
      if (!may.has(n)) continue;
      const r = el.getBoundingClientRect(), d = Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2);
      if (d < near) (near = d), (best = n);
    }
    if (best === null) return;
    if (line && pick.cell === best) return turn();
    pick.cell = best;
    pick.toss = false;
    if (line && !c.fits[pick.rot].includes(best)) pick.rot = [1, 2, 3].map((k) => (pick.rot + k) % 4).find((r) => c.fits[r].includes(best)) ?? pick.rot;
    ctx.vibrate(10);
    draw();
  }
  function press(what) {
    const h = held();
    if (what === "back") return void send("back", {});
    if (what === "hturn") return void send("aim", { rot: (h.rot + 1) % 4, cell: h.cell, to: h.to });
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
    },
    destroy() {
      gone = true;
      sizes.disconnect();
      sling.destroy();
      root.innerHTML = "";
    },
  };
}
