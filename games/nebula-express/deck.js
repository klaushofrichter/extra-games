// Nebula Express phone, phase 1 (E-122): plain but complete and easy to read. The header (your company, Smiles,
// credits, the round, the time left), the event and the forecast, then one screen at a time: choose an order (four big
// tiles), Fly (your passengers with their routes), Build (the lanes you may claim, as big rows), Recruit, Refit; Lock
// in, and Change until the last company locks in. Every star named anywhere is a button that shows it on the phone's
// own map, pulsing and centred (private: nothing is sent); only "Point at it on the board" shows it to the table (the
// quiet intent point, Klaus, E-122). Every pick is sent as the quiet intent select, so a time-out plays it.
import { esc, playerColor, remainingMs, useStyles } from "/shared/board-kit.js";
import { ART } from "/games/nebula-express/assets/art.js";
import { MAPS } from "/games/nebula-express/assets/maps.js";
import { clusterOf, describeEvent, eventStars, kindGlyph, MODULE_INFO, SPECIES_ID, SPECIES_INFO, starName } from "/games/nebula-express/assets/shared.js";

const ROT = { south: 0, west: 90, north: 180, east: -90 };
const ORDERS = { fly: "Fly", build: "Build", recruit: "Recruit", refit: "Refit" };

export function mount(root, ctx) {
  useStyles("/games/nebula-express/deck.css");
  root.innerHTML = `<div class="ned"><div class="ned-head"></div><div class="ned-events"></div><div class="ned-main"></div><div class="ned-sheet" hidden></div></div>`;
  const $ = (s) => root.querySelector(s);
  let view = null, info = null;
  let screen = "home";
  let sel = { fly: [], routes: {}, build: [], star: null, recruit: [], refit: null };
  let sheet = null; // { stars: [..], lanes: [..], title }
  let round = -1;
  let shownLast = -1; // the round whose results card was opened once (it starts open, then stays as the player left it)
  let tick = 0;
  const off = new AbortController();
  const m = () => MAPS[view.map];
  const mine = () => view.companies.find((c) => c.seat === view.me);
  const color = (seat) => playerColor(info, seat);
  const nameOf = (seat) => info?.players?.find((p) => p.seat === seat)?.name ?? view.companies.find((c) => c.seat === seat)?.name ?? "";
  const turn = () => -(ROT[info?.viewEdge] ?? 0);
  const star = (i) => `<button type="button" class="ned-star" data-star="${i}">${esc(starName(m(), i))}</button>`;
  const asset = (p) => ctx.assetUrl?.(p) ?? `/games/nebula-express/assets/${p}`;
  /** An alien's face: its portrait once phase 2's art is there, a coloured disc until then. */
  const pic = (f, cls) => (ART.has(f) ? `<img class="${cls}" src="${asset(f)}" alt="">` : "");
  const face = (species) => {
    const f = `alien-${SPECIES_ID[species]}.webp`;
    return `<span class="ned-face" style="--c:${SPECIES_INFO[species].tint}">${ART.has(f) ? `<img src="${asset(f)}" alt="">` : ""}</span>`;
  };

  // ---------- the phone's own map (private) ----------
  function mapSVG({ w = 360, h = 240, stars = [], lanes = [], from = null, to = null, tiny = false, buildable = [], picked = [], labels = null } = {}) {
    const map = m();
    const r = turn();
    const side = r === 90 || r === -90;
    const vb = side ? `${960 - 360} ${540 - 530} 720 1060` : `430 190 1060 700`;
    let s = "";
    for (const c of map.clusters) s += `<ellipse cx="${c.x}" cy="${c.y}" rx="${c.rx}" ry="${c.ry}" fill="${c.tint}" opacity=".18"/>`;
    if (map.hole) s += `<circle cx="${map.hole.x}" cy="${map.hole.y}" r="${map.hole.r}" fill="#1a1240" stroke="#FF7AC6" stroke-width="20"/>`;
    map.lanes.forEach(([a, b], id) => {
      const A = map.stars[a], B = map.stars[b];
      const o = view.owner[id];
      const cls = picked.includes(id) ? "pick" : lanes.includes(id) ? "route" : buildable.includes(id) ? "can" : o >= 0 ? "own" : "free";
      s += `<line class="nm-l ${cls}" x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}" ${o >= 0 ? `style="--c:${color(o)}"` : ""}/>`;
    });
    if (lanes.includes(view.wormLane) && view.event.kind === "wormhole") {
      const A = map.stars[view.event.a], B = map.stars[view.event.b];
      s += `<line class="nm-l route" x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}"/>`;
    }
    map.stars.forEach((st, i) => {
      const hot = stars.includes(i);
      s += `<g class="nm-s${hot ? " hot" : ""}" data-star="${i}" transform="translate(${st.x} ${st.y})">${hot ? `<circle class="nm-pulse" r="34"/>` : ""}${from === i ? `<circle class="nm-from" r="30"/>` : ""}${to === i ? `<circle class="nm-to" r="30"/>` : ""}${kindGlyph(st.c, tiny ? 16 : 13)}</g>`;
    });
    const home = mine()?.home;
    if (home !== undefined) s += `<circle class="nm-home" cx="${map.stars[home].x}" cy="${map.stars[home].y}" r="22" style="--c:${color(view.me)}"/>`;
    if (!tiny)
      map.stars.forEach((st, i) => {
        if (labels ? !labels.includes(i) && !stars.includes(i) : stars.length && !stars.includes(i) && i !== from && i !== to) return;
        s += `<text class="nm-n" x="${st.x}" y="${st.y + 36}" transform="rotate(${-r} ${st.x} ${st.y})">${esc(st.n)}</text>`;
      });
    return `<svg class="nm${tiny ? " tiny" : ""}" viewBox="${vb}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><g transform="rotate(${r} 960 540)">${s}</g></svg>`;
  }

  /** Show stars on the phone's own map (nothing is sent; a button may point at one on the board). */
  function showStars(stars, title, lanes = []) {
    sheet = { stars, title, lanes };
    renderSheet();
  }
  function renderSheet() {
    const el = $(".ned-sheet");
    if (!sheet || !view) return void (el.hidden = true);
    el.hidden = false;
    const map = m();
    const one = sheet.stars.length === 1 ? sheet.stars[0] : null;
    el.innerHTML = `<div class="ned-card ned-sheetcard"><div class="ned-row"><b class="ned-title">${esc(sheet.title)}</b><button type="button" class="ned-close" aria-label="Close">✕</button></div>
      ${mapSVG({ w: 340, h: 300, stars: sheet.stars, lanes: sheet.lanes })}
      <p class="ned-sub">${sheet.stars.map((i) => `<b>${esc(starName(map, i))}</b> in ${esc(clusterOf(map, i))}`).join(" · ")}</p>
      ${one !== null && view.phase !== "over" ? `<button type="button" class="ned-point" data-point="${one}">Point at ${esc(starName(map, one))} on the board</button><p class="ned-small">Everyone sees it pulse in your colour.</p>` : ""}</div>`;
  }

  // ---------- selections ----------
  function currentOrder() {
    if (screen === "fly" && sel.fly.length) return { kind: "fly", trips: sel.fly.map((id) => ({ card: id, lanes: routeOf(id)?.lanes ?? [] })) };
    if (screen === "build" && sel.build.length) return { kind: "build", lanes: sel.build };
    if (screen === "recruit") return { kind: "recruit", take: sel.recruit.length ? sel.recruit : Array.from({ length: Math.min(view.recruitTake, Math.max(0, view.handLimit - view.hand.length)) }, () => "deck") };
    if (screen === "refit" && sel.refit) return { kind: "refit", module: sel.refit };
    return null;
  }
  const routeOf = (id) => {
    const h = view.hand.find((x) => x.id === id);
    return h?.routes[(sel.routes[id] ?? 0) % Math.max(1, h.routes.length)];
  };
  function told() {
    const o = currentOrder();
    ctx.send("select", { order: o });
  }

  // ---------- the screens ----------
  function head() {
    const c = mine();
    if (!c) return `<div class="ned-card">Watching</div>`;
    const left = remainingMs(info, "round");
    const time = left !== null && view.phase === "orders" ? `<span class="ned-time">${Math.ceil(left / 1000)} s</span>` : "";
    return `<div class="ned-card ned-company" style="--c:${color(view.me)}"><div class="ned-row"><b class="ned-name">${esc(nameOf(view.me))}'s Starliner</b>${time}</div>
      <div class="ned-row ned-nums"><span><i class="ned-smile"></i> <b>${c.smiles}</b></span><span><b>${c.credits}</b>¢</span><span>Round ${view.round} of ${view.rounds}</span></div></div>`;
  }
  function events() {
    const map = m();
    const ev = (e, label, cls) => {
      const d = describeEvent(map, e);
      const stars = eventStars(map, e);
      return `<div class="ned-ev ${cls}">${pic(`event-${e.kind}.webp`, "ned-evpic")}<b>${label}: ${esc(d.title)}</b> ${stars.map(star).join(" ")}<span>${esc(d.text)}</span></div>`;
    };
    return ev(view.event, "Now", "now") + ev(view.next, "Next", "next");
  }
  function passenger(h, { pick = false, picked = false } = {}) {
    const sp = SPECIES_INFO[h.species];
    const route = picked ? routeOf(h.id) : h.routes[0];
    const ready = h.routes?.length > 0;
    return `<div class="ned-card ned-pass${picked ? " picked" : ""}${pick && !ready ? " off" : ""}" data-card="${h.id}">
      <div class="ned-mini" data-mini="${h.id}">${mapSVG({ w: 96, h: 64, from: h.from, to: h.to, lanes: route ? route.lanes : [], tiny: true })}</div>
      <div class="ned-pbody"><div class="ned-row">${face(h.species)}<span class="ned-sp">${esc(sp.name)}</span><b class="ned-fare"><i class="ned-smile"></i> ${h.fare}</b></div>
      <div class="ned-trip">${star(h.from)} → ${star(h.to)}</div>
      <div class="ned-trait">${esc(sp.trait)}</div>
      <div class="ned-status ${ready ? "ok" : ""}">${ready ? `Route ready${route ? ` · ${route.lanes.length} lanes · ${route.cost ? `${route.cost}¢` : "no toll"} · <i class="ned-smile"></i> ${route.smiles}` : ""}` : "No route yet"}</div>
      ${pick && ready ? `<div class="ned-row"><button type="button" class="ned-pickbtn" data-pick="${h.id}">${picked ? "✓ Flying" : "Fly this one"}</button>${picked && h.routes.length > 1 ? `<button type="button" class="ned-other" data-other="${h.id}">Other route (${((sel.routes[h.id] ?? 0) % h.routes.length) + 1}/${h.routes.length})</button>` : ""}</div>` : ""}</div></div>`;
  }
  function home() {
    const ready = view.hand.filter((h) => h.routes.length).length;
    const canBuild = view.buildable.some((b) => b.cost <= mine().credits);
    const room = view.handLimit - view.hand.length;
    const tiles = [
      ["fly", `${ready} of ${view.hand.length} ready`, ready > 0],
      ["build", canBuild ? `up to ${view.buildMax} lanes` : "nothing to claim", canBuild],
      ["recruit", room > 0 ? `${Math.min(view.recruitTake, room)} passengers, +1¢` : "hand full: +1¢", true],
      ["refit", !view.modulesOn ? "off in this game" : mine().modules.length >= 3 ? "3 fitted" : "add a module", view.modulesOn && mine().modules.length < 3],
    ];
    return `${view.last && view.last.round === view.round - 1 ? `<details class="ned-card ned-last" ${round !== shownLast ? "open" : ""}><summary>Round ${view.last.round}: what happened to you</summary>${results(true)}</details>` : ""}<h2 class="ned-h">Choose this round's order</h2><div class="ned-tiles">${tiles.map(([k, hint, ok]) => `<button type="button" class="ned-tile t-${k}" data-screen="${k}" ${ok ? "" : "disabled"}>${pic(`order-${k}.webp`, "ned-tilepic")}<b>${ORDERS[k]}</b><span>${esc(hint)}</span></button>`).join("")}</div>
      <h3 class="ned-h3">Your passengers (${view.hand.length} of ${view.handLimit})</h3>${view.hand.map((h) => passenger(h)).join("") || `<p class="ned-small">None: Recruit some.</p>`}`;
  }
  function fly() {
    const cab = sel.fly.reduce((a, id) => a + (SPECIES_INFO[view.hand.find((h) => h.id === id)?.species]?.traitShort === "Group" ? 2 : 1), 0);
    const routes = sel.fly.map(routeOf).filter(Boolean);
    const smiles = routes.reduce((a, r) => a + r.smiles, 0), cost = routes.reduce((a, r) => a + r.cost, 0);
    return `<h2 class="ned-h">Fly: pick passengers</h2><p class="ned-sub">${view.capacity} cabins · a group takes 2</p>
      ${view.hand.map((h) => passenger(h, { pick: true, picked: sel.fly.includes(h.id) })).join("")}
      <div class="ned-card ned-sum">Cabins ${cab} of ${view.capacity} · <i class="ned-smile"></i> ${smiles} · ${cost}¢</div>${actions("Lock in: Fly", sel.fly.length > 0 && cab <= view.capacity)}`;
  }
  function build() {
    const map = m();
    const lanes = view.buildable.filter((b) => sel.star === null || map.lanes[b.id][0] === sel.star || map.lanes[b.id][1] === sel.star);
    const cost = sel.build.reduce((a, id) => a + (view.buildable.find((b) => b.id === id)?.cost ?? 0), 0);
    const row = (b) => {
      const [a, c, len] = map.lanes[b.id];
      const on = sel.build.includes(b.id);
      return `<button type="button" class="ned-lanerow${on ? " on" : ""}" data-lane="${b.id}"><span>${on ? `${sel.build.indexOf(b.id) + 1}. ` : ""}${esc(starName(map, a))} – ${esc(starName(map, c))}${len === 3 ? " (hyperlane)" : ""}</span><b>${b.cost}¢</b></button>`;
    };
    return `<h2 class="ned-h">Build: claim up to ${view.buildMax} lanes</h2>
      <div class="ned-card ned-mapcard" data-buildmap>${mapSVG({ w: 340, h: 230, buildable: view.buildable.map((b) => b.id), picked: sel.build, stars: sel.star === null ? [] : [sel.star], labels: [...new Set(view.buildable.flatMap((b) => map.lanes[b.id].slice(0, 2)))] })}<p class="ned-small">${sel.star === null ? "Tap a star to see its lanes, or pick from the list." : `Lanes at ${esc(starName(map, sel.star))} · <button type="button" class="ned-linkbtn" data-allstars>all lanes</button>`}</p></div>
      <div class="ned-lanes">${lanes.map(row).join("") || `<p class="ned-small">No lane to claim here.</p>`}</div>
      <div class="ned-card ned-sum">Cost ${cost}¢ of your ${mine().credits}¢</div>${actions("Lock in: Build", sel.build.length > 0 && cost <= mine().credits)}`;
  }
  function recruit() {
    const map = m();
    const room = Math.min(view.recruitTake, Math.max(0, view.handLimit - view.hand.length));
    const card = (c, i) => {
      if (!c) return "";
      const sp = SPECIES_INFO[c.species];
      const n = sel.recruit.filter((x) => x === i).length;
      return `<button type="button" class="ned-port${n ? " on" : ""}" data-port="${i}">${face(c.species)}<b>${esc(sp.name)}</b><span>${esc(starName(map, c.from))} → ${esc(starName(map, c.to))} · <i class="ned-smile"></i> ${c.fare}</span><small>${esc(sp.trait)}</small></button>`;
    };
    const deckN = sel.recruit.filter((x) => x === "deck").length;
    return `<h2 class="ned-h">Recruit: take ${room} (+1¢)</h2><p class="ned-sub">${room ? "Pick from the Spaceport or the deck." : "Your phone is full: you only get 1¢."}</p>
      <div class="ned-ports">${view.port.map(card).join("")}<button type="button" class="ned-port deck${deckN ? " on" : ""}" data-deck><b>Mystery passenger</b><span>from the deck${deckN ? ` ×${deckN}` : ""}</span></button></div>
      ${actions("Lock in: Recruit", true)}`;
  }
  function refit() {
    const rows = Object.entries(MODULE_INFO).map(([k, mod]) => {
      const owned = mine().modules.includes(k);
      const cost = view.moduleCosts[k];
      const ok = !owned && cost <= mine().credits;
      return `<button type="button" class="ned-mod${sel.refit === k ? " on" : ""}" data-module="${k}" ${ok ? "" : "disabled"}>${pic(`module-${k}.webp`, "ned-modpic")}<b>${esc(mod.name)}</b><span>${esc(mod.text)}</span><em>${owned ? "fitted" : `${cost}¢`}</em></button>`;
    });
    return `<h2 class="ned-h">Refit: one module (${mine().modules.length} of 3)</h2>${rows.join("")}${actions("Lock in: Refit", !!sel.refit)}`;
  }
  const actions = (label, ok) => `<div class="ned-actions"><button type="button" class="ned-back" data-screen="home">Back</button><button type="button" class="primary ned-lock" ${ok ? "" : "disabled"}>${esc(label)}</button></div>`;
  function locked() {
    const o = view.myLocked;
    const waiting = view.companies.filter((c) => !c.locked);
    return `<div class="ned-card ned-locked"><b class="ned-big">Locked in: ${ORDERS[o.kind]}</b><p>${esc(orderText(o))}</p></div>
      <div class="ned-card"><b>${waiting.length ? `Waiting for ${waiting.length}` : "Everyone is ready"}</b>${waiting.map((c) => `<div class="ned-who" style="--c:${color(c.seat)}">${esc(nameOf(c.seat))}</div>`).join("")}</div>
      <button type="button" class="ned-change">Change my order</button><p class="ned-small">When everyone is locked in, the board shows all orders at once.</p>`;
  }
  function orderText(o) {
    const map = m();
    if (o.kind === "fly") return o.trips.map((t) => SPECIES_INFO[view.hand.find((h) => h.id === t.card)?.species]?.name ?? "a passenger").join(", ");
    if (o.kind === "build") return o.lanes.map((id) => `${starName(map, map.lanes[id][0])}–${starName(map, map.lanes[id][1])}`).join(", ");
    if (o.kind === "recruit") return `${o.take.length} passengers`;
    return MODULE_INFO[o.module]?.name ?? "";
  }
  function results(inline = false) {
    const st = view.last?.steps.find((s) => s.seat === view.me);
    const map = m();
    const lane = (id) => `${star(map.lanes[id][0])}–${star(map.lanes[id][1])}`;
    const lines = [];
    if (st) {
      if (st.kind === "fly") for (const t of st.trips ?? []) lines.push(`Delivered ${esc(SPECIES_INFO[mine().delivered.find((d) => d.id === t.card)?.species]?.name ?? "a passenger")}: +${t.smiles} <i class="ned-smile"></i>${t.tips ? `, +${t.tips}¢ tip` : ""}${t.cost ? `, −${t.cost}¢ tolls` : ""}`);
      for (const id of st.won ?? []) lines.push(`Claimed ${lane(id)}`);
      for (const id of st.lost ?? []) lines.push(`Sorry: ${lane(id)} went to an earlier company (+1¢)`);
      if (st.kind === "recruit") lines.push(`Recruited ${(st.took?.length ?? 0) + (st.blind ?? 0)} passengers, +1¢`);
      if (st.module) lines.push(`Fitted ${esc(MODULE_INFO[st.module].name)}`);
    }
    const tollsIn = (view.last?.steps ?? []).flatMap((s) => s.trips ?? []).reduce((a, t) => a + (t.tolls[view.me] ?? 0), 0);
    if (tollsIn) lines.push(`Tolls from others: +${tollsIn}¢`);
    lines.push("Round income: +1¢");
    if (view.phase === "over") {
      const c = mine();
      const win = view.winners.includes(view.me);
      return `<div class="ned-card ned-locked"><b class="ned-big">${win ? "You win!" : `${esc(view.winners.map(nameOf).join(" and "))} ${view.winners.length > 1 ? "win" : "wins"}`}</b>
        <p><i class="ned-smile"></i> ${c.smiles}${c.final ? ` (${c.final.credits} from ¢, ${c.final.grand} for clusters, −${c.final.penalty} for passengers left)` : ""}</p></div>`;
    }
    if (inline) return `<div class="ned-results">${lines.map((l) => `<p>${l}</p>`).join("")}</div>`;
    return `<h2 class="ned-h">Round ${view.last?.round ?? ""}</h2><div class="ned-card ned-results">${lines.map((l) => `<p>${l}</p>`).join("")}</div>`;
  }

  function render() {
    if (!view || !info || !("hand" in view)) {
      $(".ned-main").innerHTML = `<div class="ned-card">Watching the game</div>`;
      return;
    }
    if (view.round !== round) {
      round = view.round;
      screen = "home";
      sel = { fly: [], routes: {}, build: [], star: null, recruit: [], refit: null };
    }
    $(".ned-head").innerHTML = head();
    $(".ned-events").innerHTML = view.phase === "over" ? "" : events();
    let main = "";
    if (view.phase !== "orders") main = results();
    else if (view.myLocked) main = locked();
    else main = { home, fly, build, recruit, refit }[screen]();
    const open = $(".ned-last")?.open;
    $(".ned-main").innerHTML = main;
    if (shownLast === round && $(".ned-last") && open !== undefined) $(".ned-last").open = open;
    shownLast = round;
    renderSheet();
  }

  async function lock() {
    const o = currentOrder();
    if (!o) return;
    const r = await ctx.send("lock", { round: view.round, order: o });
    if (r && r.ok === false) ctx.toast?.(r.reason);
  }

  root.addEventListener(
    "click",
    (e) => {
      if (!view) return;
      const map = m();
      const mini = e.target.closest("[data-mini]");
      if (mini) {
        const h = view.hand.find((x) => x.id === Number(mini.dataset.mini));
        if (h) showStars([h.from, h.to], `${SPECIES_INFO[h.species].name}: ${starName(map, h.from)} → ${starName(map, h.to)}`, (sel.fly.includes(h.id) ? routeOf(h.id) : h.routes[0])?.lanes ?? []);
        return;
      }
      const t = e.target.closest("button, [data-star]");
      if (!t) return;
      if (t.dataset.point !== undefined) {
        ctx.send("point", { star: Number(t.dataset.point) }).then((r) => r?.ok === false && ctx.toast?.(r.reason));
        return;
      }
      if (t.classList.contains("ned-close")) return void ((sheet = null), renderSheet());
      if (t.closest("[data-buildmap]") && t.dataset.star !== undefined) return void ((sel.star = Number(t.dataset.star)), render());
      if (t.dataset.star !== undefined && t.classList.contains("ned-star")) return showStars([Number(t.dataset.star)], starName(map, Number(t.dataset.star)));
      if (t.dataset.allstars !== undefined) return void ((sel.star = null), render());
      if (t.dataset.screen) {
        screen = t.dataset.screen;
        render();
        told();
        return;
      }
      if (t.dataset.pick) {
        const id = Number(t.dataset.pick);
        sel.fly = sel.fly.includes(id) ? sel.fly.filter((x) => x !== id) : [...sel.fly, id];
      } else if (t.dataset.other) {
        const id = Number(t.dataset.other);
        sel.routes[id] = (sel.routes[id] ?? 0) + 1;
      } else if (t.dataset.lane) {
        const id = Number(t.dataset.lane);
        if (sel.build.includes(id)) sel.build = sel.build.filter((x) => x !== id);
        else if (sel.build.length < view.buildMax) sel.build = [...sel.build, id];
      } else if (t.dataset.port !== undefined) {
        const i = Number(t.dataset.port);
        const room = Math.min(view.recruitTake, Math.max(0, view.handLimit - view.hand.length));
        if (sel.recruit.includes(i)) sel.recruit = sel.recruit.filter((x) => x !== i);
        else if (sel.recruit.length < room) sel.recruit = [...sel.recruit, i];
      } else if (t.dataset.deck !== undefined) {
        const room = Math.min(view.recruitTake, Math.max(0, view.handLimit - view.hand.length));
        if (sel.recruit.length < room) sel.recruit = [...sel.recruit, "deck"];
        else sel.recruit = sel.recruit.filter((x) => x !== "deck");
      } else if (t.dataset.module) sel.refit = sel.refit === t.dataset.module ? null : t.dataset.module;
      else if (t.classList.contains("ned-lock")) return void lock();
      else if (t.classList.contains("ned-change")) {
        ctx.send("unlock", { round: view.round });
        return;
      } else return;
      render();
      told();
    },
    { signal: off.signal },
  );

  return {
    update(v, _events, i) {
      view = v;
      info = i;
      render();
      clearInterval(tick);
      if (view?.phase === "orders" && remainingMs(info, "round") !== null) tick = setInterval(() => ($(".ned-head").innerHTML = head()), 500);
    },
    destroy() {
      off.abort();
      clearInterval(tick);
    },
  };
}
