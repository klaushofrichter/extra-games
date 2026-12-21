// Nebula Express phone, phase 1 (E-122): plain but complete and easy to read. The header (your company, Smiles,
// credits, the round, the time left), the event and the forecast, then one screen at a time: choose an order (four big
// tiles), Fly (your passengers with their routes), Build (the lanes you may claim, as big rows), Recruit, Refit; Lock
// in, and Change until the last company locks in. Every star named anywhere is a button that shows it on the phone's
// own map, pulsing and centred (private: nothing is sent); only "Point at it on the board" shows it to the table (the
// quiet intent point, Klaus, E-122). Every pick is sent as the quiet intent select, so a time-out plays it.
// After Klaus's first game (E-126): a double tap on a big map shows the detail around that spot, and a tap or a double
// tap there brings the whole map back (as Copper Pipes, E-103, E-109); a tap on a passenger shows its trip, start and
// end told apart, and can point at both on the board; with several routes the trip's map steps through them (swipe,
// or tap its left or right side).
// After his second game (E-127): one finger drags the detail about (as Copper Pipes, E-094), and the page under a window
// never scrolls; a passenger's face or name opens its card (who it is, its wish explained with the star kinds and the
// sights); the Recruit screen shows the Spaceport's passengers like your own (a mini-map, their trips and routes); the
// lanes picked to claim pulse in your colour; pointing at a trip shows the route on the phone to the board.
// After his third game (E-128): the board chooses who goes first (the phone waits); a tap on your banner lights your
// network on the board and on any map open here; booked out, Recruit becomes Pass (+1¢); Recruit locks in only with a
// pick; a passenger's window steps to the next passenger of its list with a swipe below the map (wrapping round).
// E-129: two stars named together are one chip ("Deneb – Rigel", "Mirfak → Regulus") that never breaks, and shows both;
// a double tap zooms a map in and out again (a single tap only selects); the zoom keeps the stars' names inside; closing
// a window keeps the page where it was.
import { esc, noTapAfterDrag, playerColor, remainingMs, ROT, useStyles } from "/shared/board-kit.js";
import { ART } from "/games/nebula-express/assets/art.js";
import { MAPS } from "/games/nebula-express/assets/maps.js";
import { clusterOf, homeStars, describeEvent, eventStars, flyable, KIND_NAME, logEntries, recruitText, logItemHTML, stranded, kindGlyph, MODULE_INFO, SIGHT_FILE, SPECIES_ABOUT, SPECIES_ID, SPECIES_INFO, starName, sunStars, isLastRound, endText, playerName, assetUrl } from "/games/nebula-express/assets/shared.js";

const ORDERS = { fly: "Fly", build: "Build", recruit: "Recruit", refit: "Refit", pass: "Pass" };
/** Two taps this close in time (ms) and place (px) are a double tap, which shows the detail (E-126, as Copper Pipes). */
const DOUBLE_TAP_MS = 300, DOUBLE_TAP_PX = 30;
/** How much the detail enlarges the map, and how long the map glides there (at once with reduced motion). */
const ZOOM = 2.5, GLIDE_MS = 450;
/** A finger that moves this far (px) sideways across the trip's map steps to the next route (E-126). */
const SWIPE_PX = 40;
/** A finger that moves less than this (px) is a tap; more, and it drags the detail (as Copper Pipes, E-094). */
const TAP_SLOP = 10;
/** A star kind by its name: "Ice" → "blue". */
const KIND_OF = Object.fromEntries(Object.entries(KIND_NAME).map(([k, name]) => [name, k]));

/** "1 lane", "3 lanes" (E-149). */
const lanesText = (n) => `${n} ${n === 1 ? "lane" : "lanes"}`;

export function mount(root, ctx) {
  useStyles("/games/nebula-express/deck.css");
  root.innerHTML = `<div class="ned"><div class="ned-head"></div><div class="ned-events"></div><div class="ned-main"></div><div class="ned-sheet" hidden></div><div class="ned-info" hidden></div></div>`;
  const $ = (s) => root.querySelector(s);
  /**
   * The header, the events and the screen are written only when their HTML changed: an update that changes nothing
   * here (another company locks in, the 500 ms tick) keeps the page as it is, a map's glide and pulse going on. Every
   * write to them goes through put, so the last string written is what they show.
   */
  const written = new Map();
  const put = (sel, html) => {
    if (written.get(sel) === html) return;
    written.set(sel, html);
    $(sel).innerHTML = html;
  };
  let view = null, info = null;
  let screen = "home";
  /** Nothing picked yet: a new round starts from this. */
  const freshSel = () => ({ fly: [], routes: {}, build: [], star: null, recruit: [], back: [], refit: null });
  let sel = freshSel();
  let sheet = null; // { stars: [..], lanes: [..], title } or a passenger's trip: { card } (in your hand or the Spaceport)
  let about = null; // the species whose card is open (E-127)
  let aboutCard = null; // the passenger it was opened from, if any (E-128: its card steps through the same list)
  let zoom = null; // the detail of a big map: { key: "sheet" | "build", x, y } (its middle in the map's viewBox)
  let glide = null; // the viewBox a map glides from after the next render: { key, from: [x, y, w, h] }
  let lastTap = null, lastOpen = false;
  let round = -1;
  let tick = 0;
  const off = new AbortController();
  const m = () => MAPS[view.map];
  const mine = () => view.companies.find((c) => c.seat === view.me);
  const color = (seat) => playerColor(info, seat);
  /** Send a quiet intent; a refusal shows as a toast. */
  const sendOrToast = (name, data) => ctx.send(name, data).then((r) => r?.ok === false && ctx.toast?.(r.reason));
  const nameOf = (seat) => playerName(info, view, seat);
  const turn = () => -(ROT[info?.viewEdge] ?? 0);
  const star = (i) => `<button type="button" class="ned-star" data-star="${i}">${esc(starName(m(), i))}</button>`;
  /** A trip's start and end as one button (Klaus, E-134): the start on mint, the end on pink, no words, one line. */
  const tripPair = (a, b) =>
    `<button type="button" class="ned-star ned-pair ned-trippair" data-stars="${a},${b}" aria-label="From ${esc(starName(m(), a))} to ${esc(starName(m(), b))}"><span class="s">${esc(starName(m(), a))}</span> → <span class="e">${esc(starName(m(), b))}</span></button>`;
  /** Two stars named together, one chip (E-129): a lane "A – B" (with the lane shown), a trip "A → B"; it shows both. */
  const pair = (a, b, { sep = "–", lane = null } = {}) =>
    `<button type="button" class="ned-star ned-pair" data-stars="${a},${b}"${lane !== null ? ` data-lane-of="${lane}"` : ""}>${esc(starName(m(), a))} ${sep} ${esc(starName(m(), b))}</button>`;
  const asset = (p) => assetUrl(ctx, p);
  /** An alien's face: its portrait once phase 2's art is there, a coloured disc until then. */
  const pic = (f, cls) => (ART.has(f) ? `<img class="${cls}" src="${asset(f)}" alt="">` : "");
  /** An alien's face, a button that opens its card (E-127). */
  const face = (species, card = null) => {
    const f = `alien-${SPECIES_ID[species]}.webp`;
    // Your card on the board (E-133): its face says so, and a tap takes it back instead of opening it.
    if (onBoard(card)) return `<button type="button" class="ned-face ned-onboard" data-takeback style="--c:${SPECIES_INFO[species].tint}" aria-label="${esc(SPECIES_INFO[species].name)} is on the board: tap to take it back">${ART.has(f) ? `<img src="${asset(f)}" alt="">` : ""}<span class="ned-boardbadge">board</span></button>`;
    return `<button type="button" class="ned-face" data-who="${species}"${card !== null ? ` data-whocard="${card}"` : ""} style="--c:${SPECIES_INFO[species].tint}" aria-label="About ${esc(SPECIES_INFO[species].name)}">${ART.has(f) ? `<img src="${asset(f)}" alt="">` : ""}</button>`;
  };
  /** An alien's name, a button that opens its card (E-127). */
  const who = (species, cls = "ned-sp", card = null) => `<button type="button" class="${cls} ned-whobtn" data-who="${species}"${card !== null ? ` data-whocard="${card}"` : ""}>${esc(SPECIES_INFO[species].name)}</button>`;
  /** A passenger in your hand or at the Spaceport, by its card's id. */
  const cardOf = (id) => view.hand?.find((x) => x.id === id) ?? view.port?.find((x) => x && x.id === id) ?? null;

  // ---------- the phone's own map (private) ----------
  const FLAG = `<line x1="0" y1="0" x2="0" y2="26" stroke="#1F1A3D" stroke-width="4"/><path d="M0,0 L20,6 L0,13Z" fill="#FF7AC6" stroke="#1F1A3D" stroke-width="3"/>`;
  /** The whole map's viewBox, turned the way the player sits. */
  // A margin round the map (E-129: the names below the lowest stars were cut off in the detail).
  // E-153: grown to hold every star with its name, for maps that use the board's edges (all six since E-155). E-155: as
  // wide as the star's name too: names show only in the detail (E-143), 22 px bold and centred (26 at a trip's ends),
  // about 8 px a letter each side of the star with its stroke, upright in every turn.
  function fullBox() {
    const t = turn(), a = (t * Math.PI) / 180, cos = Math.round(Math.cos(a)), sin = Math.round(Math.sin(a));
    const [bx, by, bw, bh] = Math.abs(t) === 90 ? [560, -40, 800, 1160] : [390, 150, 1140, 790];
    let x0 = bx, y0 = by, x1 = bx + bw, y1 = by + bh;
    for (const st of m().stars) {
      const dx = st.x - 960, dy = st.y - 540, x = 960 + dx * cos - dy * sin, y = 540 + dx * sin + dy * cos;
      const half = Math.max(60, st.n.length * 8 + 12);
      (x0 = Math.min(x0, x - half)), (x1 = Math.max(x1, x + half)), (y0 = Math.min(y0, y - 40)), (y1 = Math.max(y1, y + 70));
    }
    return [x0, y0, x1 - x0, y1 - y0];
  }
  /** The detail's viewBox: ZOOM times closer around (x, y), kept inside the whole map. */
  function detailBox(x, y) {
    const [fx, fy, fw, fh] = fullBox();
    const w = fw / ZOOM, h = fh / ZOOM;
    return [Math.min(Math.max(x - w / 2, fx), fx + fw - w), Math.min(Math.max(y - h / 2, fy), fy + fh - h), w, h];
  }
  const boxOf = (key) => (key && zoom?.key === key ? detailBox(zoom.x, zoom.y) : fullBox());
  function mapSVG({ w = 360, h = 240, stars = [], lanes = [], from = null, to = null, tiny = false, buildable = [], picked = [], zkey = null, trip = false, cluster = null } = {}) {
    const map = m();
    const r = turn();
    const detail = !!zkey && zoom?.key === zkey;
    const vb = boxOf(zkey).join(" ");
    let s = "";
    for (const c of map.clusters) s += `<ellipse cx="${c.x}" cy="${c.y}" rx="${c.rx}" ry="${c.ry}" fill="${c.tint}" opacity=".18"/>`;
    // A Nebula's cluster (Klaus, E-143), lit as on the board.
    if (cluster !== null && map.clusters[cluster]) {
      const c = map.clusters[cluster];
      s += `<ellipse class="nm-haze" cx="${c.x}" cy="${c.y}" rx="${c.rx}" ry="${c.ry}"/>`;
    }
    if (map.hole) s += `<circle cx="${map.hole.x}" cy="${map.hole.y}" r="${map.hole.r}" fill="#1a1240" stroke="#FF7AC6" stroke-width="20"/>`;
    // The route is drawn last, over the other lanes, with a dark casing, so that it stands out from any company's
    // colour (E-126).
    let route = "";
    const routeLine = (A, B) => `<line class="nm-l casing" x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}"/><line class="nm-l route" x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}"/>`;
    map.lanes.forEach(([a, b], id) => {
      const A = map.stars[a], B = map.stars[b];
      const o = view.owner[id];
      if (lanes.includes(id) && !picked.includes(id) && !tiny) return void (route += routeLine(A, B));
      const cls = picked.includes(id) ? "pick" : lanes.includes(id) ? "route" : buildable.includes(id) ? "can" : o >= 0 ? "own" : "free";
      // A lane picked to claim pulses in your colour (E-127).
      const c = cls === "pick" ? color(view.me) : o >= 0 ? color(o) : null;
      s += `<line class="nm-l ${cls}${o === view.me ? " mine" : ""}" x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}" ${c ? `style="--c:${c}"` : ""}/>`;
    });
    if (lanes.includes(view.wormLane) && view.event.kind === "wormhole") {
      const A = map.stars[view.event.a], B = map.stars[view.event.b];
      if (tiny) s += `<line class="nm-l route" x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}"/>`;
      else route += routeLine(A, B);
    }
    s += route;
    map.stars.forEach((st, i) => {
      const hot = stars.includes(i);
      const ring = trip && from === i ? `<circle class="nm-pulse start" r="34"/>` : trip && to === i ? `<circle class="nm-pulse end" r="34"/>` : hot ? `<circle class="nm-pulse" r="34"/>` : "";
      s += `<g class="nm-s${hot ? " hot" : ""}" data-star="${i}" transform="translate(${st.x} ${st.y})">${ring}${from === i ? `<circle class="nm-from" r="30"/>` : ""}${to === i ? `<circle class="nm-to" r="30"/>` : ""}${kindGlyph(st.c, tiny ? 16 : detail ? 9 : 13)}</g>`;
    });
    // The sights, a pink flag by their star (E-127: the Sightseer's card explains them).
    if (!tiny) for (const sg of map.sights) s += `<g class="nm-sight" transform="translate(${map.stars[sg.star].x + 16} ${map.stars[sg.star].y - 34})">${FLAG}</g>`;
    // Your network, lit when you tap your banner (E-128): the stars on your lanes, or your home.
    if (!tiny) for (const i of view.served ?? []) s += `<circle class="nm-net" cx="${map.stars[i].x}" cy="${map.stars[i].y}" r="30" style="--c:${color(view.me)}"/>`;
    const home = mine()?.home;
    if (home !== undefined) s += `<circle class="nm-home" cx="${map.stars[home].x}" cy="${map.stars[home].y}" r="22" style="--c:${color(view.me)}"/>`;
    // Names only in the detail (Klaus, E-143): on the whole galaxy, a phone's small map, they were too small to read
    // (iOS drew them as black bars); the rings say which stars, the card's chips name them, a double tap zooms in.
    if (!tiny && detail)
      map.stars.forEach((st, i) => {
        const end = trip && i === from ? "start" : trip && i === to ? "end" : "";
        s += `<g transform="rotate(${-r} ${st.x} ${st.y})">${end ? `<text class="nm-tag ${end}" x="${st.x}" y="${st.y - 28}">${end === "start" ? "START" : "END"}</text>` : ""}<text class="nm-n${end ? ` ${end}` : ""}" x="${st.x}" y="${st.y + 30}">${esc(st.n)}</text></g>`;
      });
    const z = zkey ? ` data-zkey="${zkey}"${detail ? ` data-detail=""` : ""}` : "";
    return `<svg class="nm${tiny ? " tiny" : ""}"${z} viewBox="${vb}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><g transform="rotate(${r} 960 540)">${s}</g></svg>`;
  }

  /** Show stars on the phone's own map (nothing is sent; a button may point at one on the board). */
  function showStars(stars, title, lanes = [], cluster = null, pairSep = null) {
    sheet = { stars, title, lanes, cluster, pairSep };
    zoom = null;
    renderSheet();
  }
  /** A passenger's trip on the phone's map: start and end told apart, its route (E-126). */
  function showTrip(id) {
    sheet = { card: id };
    zoom = null;
    renderSheet();
  }
  /** The route a passenger flies (or would fly): the one chosen on the card or in the trip's map, else the first. */
  const routeIndex = (h) => ((sel.routes[h.id] ?? 0) % Math.max(1, h.routes.length) + h.routes.length) % Math.max(1, h.routes.length);
  /** "Warp drive in use", on the button for 1.8 s and as a toast. */
  function warpBusy(btn = null) {
    ctx.toast?.(WARP_BUSY);
    if (!btn) return;
    const html = btn.innerHTML;
    btn.textContent = WARP_BUSY;
    btn.classList.add("ned-busy");
    setTimeout(() => btn.isConnected && ((btn.innerHTML = html), btn.classList.remove("ned-busy")), 1800);
  }
  /**
   * The route a step of d leads to (wrapping round). A picked passenger can't take a warp route while another one flies
   * with the warp drive (E-148): such routes are passed over ("Warp drive in use" said); null when none other is left.
   */
  function nextRoute(h, d, btn = null) {
    const n = h.routes.length,
      at = routeIndex(h);
    for (let k = 1; k < n; k++) {
      const i = (((at + d * k) % n) + n) % n;
      if (sel.fly.includes(h.id) && h.routes[i].warp > 0 && warpTaken(h.id)) continue;
      if (k > 1) warpBusy();
      return i;
    }
    warpBusy(btn);
    return null;
  }
  /** Step to the previous or next route of the trip shown (wrapping round); a picked passenger tells the rules. */
  function stepRoute(d) {
    const h = sheet?.card !== undefined && cardOf(sheet.card);
    if (!h || h.routes.length < 2) return;
    const i = nextRoute(h, d);
    if (i === null) return;
    sel.routes[h.id] = i;
    render();
    if (sel.fly.includes(h.id)) told();
  }
  /** Close the trip's or the stars' window (and its detail). */
  function closeSheet() {
    sheet = null;
    if (zoom?.key === "sheet") zoom = null;
    renderSheet();
  }
  const canChoose = () => view.phase === "orders" && !view.myLocked && (screen === "home" || screen === "fly");
  function renderSheet() {
    const el = $(".ned-sheet");
    if (!sheet || !view || !("hand" in view)) return void ((el.hidden = true), lockScroll());
    const map = m();
    if (sheet.card !== undefined) {
      const h = cardOf(sheet.card);
      if (!h) return void ((sheet = null), (el.hidden = true), lockScroll());
      el.hidden = false;
      const n = h.routes.length;
      const route = routeOf(h.id);
      const mineToo = view.hand.some((x) => x.id === h.id);
      const port = view.port.findIndex((x) => x && x.id === h.id);
      const picked = sel.fly.includes(h.id);
      const steps = n > 1 ? `<button type="button" class="ned-rstep prev" data-rstep="-1" aria-label="Previous route">‹</button><button type="button" class="ned-rstep next" data-rstep="1" aria-label="Next route">›</button>` : "";
      const taking = sel.recruit.includes(port);
      const dear = mineToo && n && canChoose() && !picked ? tooDear(h) : null;
      const choose = mineToo
        ? n && canChoose() ? `${dear ? `<p class="ned-status dear">${esc(dear)}</p>` : ""}<button type="button" class="ned-pickbtn ned-tripfly" data-pick="${h.id}" ${dear ? "disabled" : ""}>${picked ? "✓ Flying this route" : "Fly this route"}${warpIcon(h.id)}</button>` : ""
        : port >= 0 && view.phase === "orders" && !view.myLocked && screen === "recruit" ? `<button type="button" class="ned-pickbtn ned-take" data-port="${port}">${taking ? "✓ Taking this one" : "Take this one"}</button>` : "";
      // Opened from Recruit's send-back list, your own passenger can be sent back from here too (Klaus, E-154).
      const sendBack = mineToo && view.phase === "orders" && !view.myLocked && screen === "recruit" ? `<button type="button" class="ned-pickbtn ned-sendback ned-tripback${sel.back.includes(h.id) ? " on" : ""}" data-back="${h.id}">${sel.back.includes(h.id) ? "✓ Sending this back" : "Send this back"}</button>` : "";
      el.innerHTML = `<div class="ned-card ned-sheetcard ned-tripcard"><div class="ned-row">${face(h.species, h.id)}${who(h.species, "ned-title", h.id)}<button type="button" class="ned-close" aria-label="Close">✕</button></div>
        <p class="ned-legend">${tripPair(h.from, h.to)}</p>
        <div class="ned-carousel${n > 1 ? " many" : ""}">${mapSVG({ w: 340, h: 300, from: h.from, to: h.to, lanes: route?.lanes ?? [], zkey: "sheet", trip: true })}${steps}</div>
        <p class="ned-sub ned-routeinfo">${n ? `${n > 1 ? `<b class="ned-routeof">Route ${routeIndex(h) + 1} of ${n}</b> · ` : ""}${lanesText(route.lanes.length)} · ${route.cost ? `${route.cost}¢ tolls` : "no toll"} · <i class="ned-smile"></i> ${route.smiles}` : esc(whyNoRoute(h))}</p>
        <div class="ned-swipe" data-swipe="sheet">${passengerNav(h.id, "sheet")}
        ${!mineToo ? `<p class="ned-small">At the Spaceport: ${n ? "you could fly it now" : "you could not fly it yet"}.</p>` : ""}
        <p class="ned-small">${n > 1 ? "Swipe the map or tap its sides for the other routes. " : ""}Double tap the map to zoom in or out; drag it when zoomed.</p>
        ${choose}${sendBack}
        ${view.phase !== "over" ? `<button type="button" class="ned-point" data-point="${h.from}" data-to="${h.to}"${route ? ` data-lanes="${route.lanes.join(",")}"` : ""}>Point at start and end on the board</button><p class="ned-small">Everyone sees both${route ? " and this route" : ""} in your colour.</p>` : ""}</div></div>`;
      return lockScroll();
    }
    el.hidden = false;
    const one = sheet.stars.length === 1 ? sheet.stars[0] : null;
    el.innerHTML = `<div class="ned-card ned-sheetcard"><div class="ned-row"><b class="ned-title">${esc(sheet.title)}</b><button type="button" class="ned-close" aria-label="Close">✕</button></div>
      ${mapSVG({ w: 340, h: 300, stars: sheet.stars, lanes: sheet.lanes, zkey: "sheet", cluster: sheet.cluster ?? null })}
      <p class="ned-sub">${sheet.cluster !== null && sheet.cluster !== undefined ? `<b>${esc(map.clusters[sheet.cluster]?.name ?? "")}</b>: ${sheet.stars.length} stars` : sheet.pairSep ? `<b>${esc(starName(map, sheet.stars[0]))} ${sheet.pairSep} ${esc(starName(map, sheet.stars[1]))}</b> in ${esc(clusterOf(map, sheet.stars[0]))}${clusterOf(map, sheet.stars[1]) !== clusterOf(map, sheet.stars[0]) ? ` and ${esc(clusterOf(map, sheet.stars[1]))}` : ""}` : sheet.stars.map((i) => `${sheet.stars.length > 1 ? star(i) : `<b>${esc(starName(map, i))}</b>`} in ${esc(clusterOf(map, i))}`).join(" · ")}</p>
      <p class="ned-small">Double tap the map to zoom in or out; drag it when zoomed.</p>
      ${one !== null && view.phase !== "over" ? `<button type="button" class="ned-point" data-point="${one}">Point at ${esc(starName(map, one))} on the board</button><p class="ned-small">Everyone sees it pulse in your colour.</p>` : ""}
      ${sheet.pairSep && view.phase !== "over" ? `<button type="button" class="ned-point" data-point="${sheet.stars[0]}" data-to="${sheet.stars[1]}"${sheet.lanes.length ? ` data-lanes="${sheet.lanes.join(",")}"` : ""}>Point at ${esc(starName(map, sheet.stars[0]))} ${sheet.pairSep} ${esc(starName(map, sheet.stars[1]))} on the board</button><p class="ned-small">Everyone sees both pulse in your colour.</p>` : ""}</div>`;
    lockScroll();
  }

  /**
   * Why a passenger has no route (Klaus, E-127): a route may use anyone's claimed lanes (paying their tolls), but it
   * must start or end at a star you serve (your home or an end of one of your lanes).
   */
  function whyNoRoute(h, short = false) {
    const served = new Set(view.served ?? []);
    if (!served.has(h.from) && !served.has(h.to)) return short ? "No route yet: neither end on your network" : "No route yet: neither end is a star you serve (your home, or an end of your lanes). Other companies' lanes are fine, for their toll.";
    const t = SPECIES_INFO[h.species].traitShort;
    if (t === "In a hurry") return short ? "No route yet of at most 3 lanes" : "No route yet of at most 3 claimed lanes.";
    if (t === "Shy") return short ? "No route yet on your own lanes" : "No route yet on your own lanes only.";
    return short ? "No route yet: no claimed lanes join it" : "No route yet: claimed lanes (anyone's) don't join its stars yet.";
  }

  // ---------- who a passenger is (E-127) ----------
  const kindIcon = (k) => `<svg class="ned-kind" viewBox="-26 -26 52 52" aria-hidden="true">${kindGlyph(k, 13)}</svg>`;
  /** A passenger's wish in plain words, with the star kinds and the sights it means. */
  function wishText(sp) {
    const n = (sp.trait.match(/\+(\d+)/) ?? [])[1];
    const t = sp.traitShort;
    const map = m();
    if (t === "Group") return "Travels as a group: takes 2 of your cabins, and pays double the fare.";
    if (t === "In a hurry") return `Flies only on a route of at most 3 lanes, and gives +${n} Smiles for it.`;
    if (t.startsWith("Loves ")) {
      const k = t.slice(6);
      return `+${n} Smile for every ${k} star ${kindIcon(KIND_OF[k])} on the route, the start and the end too.`;
    }
    if (t.startsWith("Avoids ")) {
      const k = t.slice(7);
      return `+${n} Smiles when no ${k} star ${kindIcon(KIND_OF[k])} lies on the way between the start and the end.`;
    }
    if (t === "Sightseer") {
      const sights = map.sights.map((sg) => `<li>${pic(`sight-${SIGHT_FILE[sg.name] ?? "cafe"}.webp`, "ned-sightpic")}<span><b>${esc(sg.name)}</b> at ${star(sg.star)}</span></li>`).join("");
      return `+${n} Smiles when the route passes a sight. A sight is a place to visit at a star: the board shows its picture by the star, and your map a pink flag <svg class="ned-kind" viewBox="-6 -4 30 34" aria-hidden="true">${FLAG}</svg>. On this map:<ul class="ned-sights">${sights}</ul>`;
    }
    if (t === "Shy") return `Flies only on your own lanes (no tolls, no warp jump, no wormhole), and gives +${n} Smiles for it.`;
    if (t === "Thrill-seeker") return `+${n} Smiles when the route uses a hyperlane: a long lane of length 3, marked with a 3 on the board.`;
    if (t === "Penny-pincher") return `+${n} Smiles when the route uses no other company's lane, so it pays no tolls.`;
    // The perks of E-129.
    if (t === "Homebody") return `+${n} Smiles when the trip ends at a star of your network: your home <svg class="ned-kind" viewBox="-26 -26 52 52" aria-hidden="true"><circle r="20" fill="none" stroke="${color(view.me)}" stroke-width="6" stroke-dasharray="6 5"/></svg> or an end of one of your own lanes.`;
    if (t === "Chatterbox") return `+${n} Smile for each other passenger you deliver in the same Fly: fly it with company.`;
    if (t === "Collector") return `+${n} Smiles when the route passes at least three kinds of star (the start and the end count): ${Object.keys(KIND_NAME).map((k) => kindIcon(k)).join(" ")}`;
    if (t === "Big tipper") return `Tips you ${(sp.trait.match(/\+(\d+)¢/) ?? [])[1]}¢ when you deliver it.`;
    return `Happy with any route: +${n} Smile when you deliver it.`;
  }
  /** The passengers a window steps through (E-128): your own, or the Spaceport's, whichever the passenger is in. */
  const listOf = (id) => (view.hand.some((x) => x.id === id) ? view.hand.map((x) => x.id) : view.port.filter(Boolean).map((x) => x.id));
  /** "‹ Passenger k of n ›" under a window's map: a swipe here, or the arrows, go to the next or previous one. */
  function passengerNav(id, kind) {
    const list = listOf(id);
    if (list.length < 2) return "";
    const where = view.hand.some((x) => x.id === id) ? "Your passenger" : "Spaceport passenger";
    return `<div class="ned-pnav"><button type="button" class="ned-pstep" data-pstep="-1" data-pkind="${kind}" aria-label="Previous passenger">‹</button><span class="ned-pof">${where} ${list.indexOf(id) + 1} of ${list.length}</span><button type="button" class="ned-pstep" data-pstep="1" data-pkind="${kind}" aria-label="Next passenger">›</button></div>`;
  }
  /** Step a window to the next or previous passenger of its list, wrapping round (Klaus, E-128). */
  function stepPassenger(d, kind) {
    const id = kind === "sheet" ? sheet?.card : aboutCard;
    if (id === undefined || id === null) return;
    const list = listOf(id);
    const i = list.indexOf(id);
    if (i < 0 || list.length < 2) return;
    const next = list[(i + d + list.length) % list.length];
    if (kind === "sheet") {
      sheet = { card: next };
      if (zoom?.key === "sheet") zoom = null;
      renderSheet();
    } else {
      aboutCard = next;
      about = cardOf(next)?.species ?? about;
      renderInfo();
    }
  }

  function renderInfo() {
    const el = $(".ned-info");
    if (about === null || !view) return void ((el.hidden = true), (el.innerHTML = ""), lockScroll());
    const sp = SPECIES_INFO[about], ab = SPECIES_ABOUT[about];
    const f = `alien-${SPECIES_ID[about]}.webp`;
    el.hidden = false;
    el.innerHTML = `<div class="ned-card ned-infocard ned-swipe" data-swipe="info" role="dialog" aria-label="${esc(sp.name)}"><div class="ned-row"><b class="ned-title">${esc(sp.name)}</b><button type="button" class="ned-infox" data-infoclose aria-label="Close">✕</button></div>
      ${onBoard(aboutCard) ? `<button type="button" class="ned-portrait ned-onboard" data-takeback style="--c:${sp.tint}" aria-label="On the board: tap to take it back">${ART.has(f) ? `<img src="${asset(f)}" alt="" draggable="false">` : ""}<span class="ned-boardbadge">On the board · tap to take back</span></button>` : `<div class="ned-portrait" style="--c:${sp.tint}">${ART.has(f) ? `<img src="${asset(f)}" alt="" draggable="false">` : ""}</div>`}
      ${flingable() ? `<p class="ned-small ned-flinghint">Push the picture up and off the top: the card shows this passenger on the board.</p>` : ""}
      <p class="ned-looks">${esc(ab.looks)}</p><p class="ned-manner">“${esc(ab.manner)}”</p>
      ${homeLine(about)}
      <div class="ned-wish"><b>${esc(sp.traitShort)}</b><div class="ned-wishtext">${wishText(sp)}</div></div>
      <div class="ned-kinds"><b>Star kinds</b>${Object.entries(KIND_NAME).map(([k, name]) => `<span>${kindIcon(k)} ${name}</span>`).join("")}</div>
      ${aboutCard !== null && cardOf(aboutCard) ? passengerNav(aboutCard, "info") : ""}
</div>`;
    lockScroll();
  }

  // ---------- fling a passenger to the board (Klaus, E-129, E-133; the board side is the platform's sling, D-189) ----------
  /** A passenger's card can be flung when it is yours or at the Spaceport (its trip then shows on the board). */
  const flingable = () => aboutCard !== null && view?.phase !== "over" && !!cardOf(aboutCard);
  /** Your card on the board (E-133): a tap on its portrait here takes it back. */
  const onBoard = (card) => card !== null && card !== undefined && view?.shown?.seat === view?.me && view?.shown?.card === card;
  function takeBack() {
    sendOrToast("hide", {});
  }
  // The card is pushed up and off the top by its portrait (E-133; Klaus, E-144: the whole card as a handle stuck on
  // phones whose browser scrolled it instead, the board kept showing it half out). The portrait takes no scrolling
  // (touch-action: none), so any drag on it moves the whole card; the rest of the card scrolls and taps as usual. Our own
  // gesture rather than the platform's slingDeck; the board side is the platform's slingBoard.
  const FLING_START = 10, FLING_SHARE = 0.35, FLING_FLICK = 0.8;
  let pull = null, raf = 0, latest = null, pushed = false, pulling = false;
  const infoEl = () => $(".ned-info");
  function sendGesture(data, now = false) {
    latest = data;
    if (now) {
      cancelAnimationFrame(raf);
      raf = 0;
      ctx.gesture?.(data);
      // The platform drops a gesture that follows another within 8 ms: the end goes again a moment later, so the board
      // never keeps the card half out (Klaus, E-144).
      if (data.end) setTimeout(() => ctx.gesture?.(data), 60);
      return;
    }
    raf ||= requestAnimationFrame(() => ((raf = 0), ctx.gesture?.(latest)));
  }
  function posePull(p, dx, dy) {
    p.dx = dx;
    p.dy = dy;
    p.a = Math.max(-10, Math.min(10, dx / 25));
    p.el.style.transform = `translate(${dx}px, ${dy}px) rotate(${p.a}deg)`;
    // The card turns about its middle, so its middle is where it was at the start, moved by (dx, dy): the share off the
    // top and the sideways place come from the start's measures, not the layout read every frame.
    const cy = p.cy + dy, cx = p.cx + dx;
    p.f = Math.max(0, Math.min(1, (p.top - (cy - p.h / 2)) / p.h));
    const w = window.innerWidth || 1;
    p.x = Math.max(-1, Math.min(1, (cx - w / 2) / (w / 2)));
    if (p.f > 0 || p.sent) ((p.sent = true), sendGesture({ id: p.id, f: p.f, x: p.x, a: p.a }));
  }
  function glidePull(p, dx, dy, ms, done) {
    const x0 = p.dx, y0 = p.dy, t0 = performance.now();
    const step = (t) => {
      const k = Math.min(1, (t - t0) / ms), e = 1 - (1 - k) ** 3;
      if (p.el.isConnected) posePull(p, x0 + (dx - x0) * e, y0 + (dy - y0) * e);
      if (k < 1 && p.el.isConnected) requestAnimationFrame(step);
      else done();
    };
    requestAnimationFrame(step);
  }
  function settle(p) {
    glidePull(p, 0, 0, 200, () => {
      if (p.sent) sendGesture({ id: p.id, end: true }, true);
      p.el.style.transform = "";
      p.el.classList.remove("ned-pulling");
      pulling = false;
      if (about !== null) renderInfo();
    });
  }
  /** The fling's direction turns the card on the board: straight up keeps it facing you, sideways up to half a turn. */
  function flingTurn(samples) {
    const end = samples.at(-1);
    const start = [...samples].reverse().find((q) => end && end.t - q.t >= 90) ?? samples[0];
    if (!end || !start || (end.x === start.x && end.y === start.y)) return 0;
    const deg = (Math.atan2(end.x - start.x, start.y - end.y) * 180) / Math.PI; // 0: straight up
    return Math.round(Math.max(-180, Math.min(180, Math.max(-90, Math.min(90, deg)) * 2)));
  }
  root.addEventListener("pointerdown", (e) => {
    const card = e.target.closest(".ned-info .ned-infocard");
    if (!pull?.on) pushed = false; // (a push is forgotten with the next press)
    const handle = e.target.closest(".ned-info .ned-portrait:not(.ned-onboard)");
    if (pull?.on || !card || !handle || !flingable() || (e.pointerType === "mouse" && e.button !== 0)) return void (pull = pull?.on ? pull : null);
    e.preventDefault();
    const r = card.getBoundingClientRect();
    pull = { pid: e.pointerId, el: card, id: String(aboutCard), sx: e.clientX, sy: e.clientY, on: false, dx: 0, dy: 0, a: 0, f: 0, x: 0, h: card.offsetHeight, cx: r.left + r.width / 2, cy: r.top + r.height / 2, top: infoEl().getBoundingClientRect().top, sent: false, samples: [{ t: e.timeStamp, x: e.clientX, y: e.clientY }] };
  }, { signal: off.signal });
  root.addEventListener("pointermove", (e) => {
    const p = pull;
    if (!p || p.pid !== e.pointerId) return;
    p.samples.push({ t: e.timeStamp, x: e.clientX, y: e.clientY });
    while (p.samples.length > 2 && e.timeStamp - p.samples[0].t > 120) p.samples.shift();
    const dx = e.clientX - p.sx, dy = e.clientY - p.sy;
    if (!p.on) {
      if (Math.hypot(dx, dy) < FLING_START) return;
      p.on = pulling = true;
      try { p.el.setPointerCapture(e.pointerId); } catch {}
      p.el.classList.add("ned-pulling");
      ctx.vibrate?.(8);
    }
    e.preventDefault();
    posePull(p, e.clientX - p.sx, e.clientY - p.sy);
  }, { signal: off.signal, passive: false });
  const letGo = (e) => {
    const p = pull;
    if (!p || p.pid !== e.pointerId) return;
    pull = null;
    if (!p.on) return;
    pushed = true;
    const s = p.samples, a = s[0], b = s.at(-1), dt = Math.max(1, b.t - a.t);
    const vy = (b.y - a.y) / dt, vx = (b.x - a.x) / dt;
    // Out: a third of the card off the top, or pushed a quarter of the screen up (a tall card), or flicked up.
    const out = e.type === "pointerup" && (p.f >= FLING_SHARE || -p.dy >= 0.25 * (window.innerHeight || 600) || (vy < -FLING_FLICK && p.dy < -40));
    if (!out) return settle(p);
    if (!cardOf(Number(p.id))) return void (settle(p), ctx.toast?.("That passenger has gone"));
    const turn = flingTurn(s);
    const r = p.el.getBoundingClientRect(), top = infoEl().getBoundingClientRect().top;
    // Off the top, keeping its drift, while its last poses reach the board; then the move.
    glidePull(p, p.dx + vx * 40, p.dy - (r.bottom - top) - 6, Math.max(70, 160 * (1 - p.f)), async () => {
      sendGesture({ id: p.id, f: 1, x: p.x, a: p.a }, true);
      p.el.style.visibility = "hidden";
      ctx.vibrate?.(20);
      const res = await ctx.send("show", { card: Number(p.id), turn });
      if (res?.ok === false) {
        ctx.toast?.(res.reason);
        p.el.style.visibility = "";
        return settle(p);
      }
      pulling = false;
      about = null;
      renderInfo();
    });
  };
  root.addEventListener("pointerup", letGo, { signal: off.signal });
  root.addEventListener("pointercancel", letGo, { signal: off.signal });
  // A push is no tap: the click that follows it does nothing.
  noTapAfterDrag(infoEl(), () => pushed && !(pushed = false));

  // ---------- an event card tapped here marks the same card on the board (Klaus, E-143) ----------
  let lastMark = 0;
  /** A live gesture (not logged, no rules run), at most every 1.5 s: the board's status box marks the card for 2 s. */
  function markOnBoard(which) {
    const t = Date.now();
    if (t - lastMark < 1500) return;
    lastMark = t;
    // The platform passes only a sling's fields (games-service D-202): the card goes as the gesture's id.
    ctx.gesture?.({ id: `ne-ev:${which}` });
  }

  // ---------- your network (E-128) ----------
  let flashTimer = 0;
  function showNetwork() {
    sendOrToast("point", { network: true });
    const el = root.querySelector(".ned");
    el.classList.remove("ned-flash");
    void el.offsetWidth;
    el.classList.add("ned-flash");
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => el.classList.remove("ned-flash"), 1200);
  }

  // ---------- the page under a window never scrolls (E-127) ----------
  const lockedEls = [];
  function lockScroll() {
    const on = !$(".ned-sheet").hidden || !$(".ned-info").hidden;
    if (on && !lockedEls.length) {
      for (let el = root.parentElement; el; el = el.parentElement) {
        const st = getComputedStyle(el);
        if (/(auto|scroll)/.test(st.overflowY) || el === document.scrollingElement || el === document.body) {
          lockedEls.push([el, el.style.overflow, el.scrollTop]);
          el.style.overflow = "hidden";
        }
      }
    } else if (!on) while (lockedEls.length) {
      // Closing a window keeps the page where it was (E-129): some browsers reset the scroll when overflow changes.
      const [el, was, top] = lockedEls.pop();
      el.style.overflow = was;
      el.scrollTop = top;
    }
  }

  // ---------- double tap: the detail of a big map (E-126, as Copper Pipes' E-103 and E-109) ----------
  /**
   * A tap on a big map: a double tap changes the scale, both ways (Klaus, E-129): from the whole map to the detail around
   * it, and from the detail back to the whole map. A single tap only selects (a star in the Build map).
   */
  function tapMap(svg, e) {
    const key = svg.dataset.zkey;
    const now = performance.now();
    const at = { t: now, x: e.clientX, y: e.clientY };
    const near = (p) => p && now - p.t <= DOUBLE_TAP_MS && Math.hypot(at.x - p.x, at.y - p.y) <= DOUBLE_TAP_PX;
    if (!near(lastTap)) return void (lastTap = at);
    lastTap = null;
    if (zoom?.key === key) {
      glide = { key, from: boxOf(key) };
      zoom = null;
      return void render();
    }
    const ctm = svg.getScreenCTM?.();
    if (!ctm) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
    glide = { key, from: boxOf(key) };
    zoom = { key, x: p.x, y: p.y };
    render();
  }
  /** After a render, the map that changed its view glides there from where it was. */
  function runGlide() {
    if (!glide) return;
    const { key, from } = glide;
    glide = null;
    const svg = root.querySelector(`svg.nm[data-zkey="${key}"]`);
    if (!svg) return;
    const to = boxOf(key);
    if (matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const t0 = performance.now();
    const frame = (t) => {
      if (!svg.isConnected) return;
      const k = Math.min(1, (t - t0) / GLIDE_MS);
      const e = 1 - Math.pow(1 - k, 3);
      svg.setAttribute("viewBox", from.map((v, i) => v + (to[i] - v) * e).join(" "));
      if (k < 1) requestAnimationFrame(frame);
    };
    svg.setAttribute("viewBox", from.join(" "));
    requestAnimationFrame(frame);
  }

  // ---------- selections ----------
  function currentOrder() {
    if (screen === "fly" && sel.fly.length) return { kind: "fly", trips: sel.fly.map((id) => ({ card: id, lanes: routeOf(id)?.lanes ?? [] })) };
    if (screen === "build" && sel.build.length) return { kind: "build", lanes: sel.build };
    // Recruit needs a pick (E-128): Lock in waits for one; booked out, the order is Pass.
    // Sending back alone is a Recruit too (Klaus, E-144).
    if (screen === "recruit" && (sel.recruit.length || sel.back.length)) return { kind: "recruit", take: sel.recruit, ...(sel.back.length ? { back: sel.back } : {}) };
    if (screen === "pass") return { kind: "pass" };
    if (screen === "refit" && sel.refit) return { kind: "refit", module: sel.refit };
    return null;
  }
  // The warp drive (Klaus, E-148): one passenger per Fly may jump an unclaimed lane; its button carries the module's
  // picture while the route shown uses it.
  const usesWarp = (id) => (routeOf(id)?.warp ?? 0) > 0;
  /** Another passenger picked to fly already jumps with the warp drive. */
  const warpTaken = (id) => sel.fly.some((x) => x !== id && usesWarp(x));
  const warpIcon = (id) => (usesWarp(id) ? ` <i class="ned-warp" role="img" aria-label="with the Warp drive" style="--m:url(${asset("module-warp.webp")})"></i>` : "");
  const WARP_BUSY = "Warp drive in use";
  const routeOf = (id) => {
    const h = cardOf(id);
    return h?.routes[routeIndex(h)];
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
    // A tap on the banner lights your network on the board (and on a map open here) for a second (Klaus, E-128).
    return `<div class="ned-card ned-company" role="button" tabindex="0" data-network aria-label="Show my lanes on the board" style="--c:${color(view.me)}"><div class="ned-row"><b class="ned-name">${esc(nameOf(view.me))}'s Starliner</b>${time}</div>
      <div class="ned-row ned-nums"><span><i class="ned-smile"></i> <b>${c.smiles}</b></span><span><b>${c.credits}</b>¢</span><span>Round ${view.round} of ${view.rounds}</span></div></div>`;
  }
  function events() {
    const map = m();
    const ev = (e, label, cls) => {
      const d = describeEvent(map, e);
      const stars = eventStars(map, e);
      const chips = stars.length === 2 ? pair(stars[0], stars[1], { sep: e.kind === "wormhole" ? "↔" : "–", lane: e.kind === "comet" ? e.lane : null }) : stars.map(star).join(" ");
      // The Solar flare (Klaus, E-134): a tap on its card shows the Sun stars here and lights them on the board.
      const flare = e.kind === "flare" ? ` data-flare` : "";
      // Every card takes a tap (Klaus, E-143): its stars (a Nebula: its cluster) on this phone's map, and the board
      // marks the same card in its status box.
      return `<div class="ned-ev ${cls}" data-evtap="${cls}"${flare} role="button" tabindex="0" aria-label="Show ${esc(d.title)}">${pic(`event-${e.kind}.webp`, "ned-evpic")}<b>${label}: ${esc(d.title)}</b> ${chips}<span>${esc(d.text)}</span></div>`;
    };
    // The last round has no next event (Klaus, E-136): the end comes instead.
    const end = `<div class="ned-ev next ned-end"><b>Then: End of game</b><span>${endText(true)}</span></div>`;
    // Without space events (Klaus, E-137): only the end's card, in the last round (no replay on the phone).
    // "ending": the game ended early (every lane claimed, no passengers left), so no next round comes either.
    const last = isLastRound(view);
    if (view.eventsOn === false) return last ? end : "";
    return ev(view.event, "Now", "now") + (last ? end : ev(view.next, "Next", "next"));
  }
  /** A passenger's home star or stars on this map (Klaus, E-195), each a star chip; none: a wanderer here. */
  function homeLine(species) {
    const h = homeStars(m(), species);
    return `<div class="ned-homeline">${h.length ? `Home: ${h.map((i) => star(i)).join(" ")}` : "A wanderer: no home star on this map"}</div>`;
  }
  /** A passenger card; a tap on it (not on a button) shows its trip on the phone's map (E-126). */
  function passenger(h, { pick = false, picked = false, port = -1, back = false } = {}) {
    const sp = SPECIES_INFO[h.species];
    const route = routeOf(h.id);
    const ready = h.routes?.length > 0;
    const affordable = flyable(h, mine().credits, routeIndex(h));
    // The route shown is the best, not the cheapest: another one may fit the credits (its trip window steps to it).
    const other = !affordable && flyable(h, mine().credits, null);
    const taking = port >= 0 && sel.recruit.includes(port);
    const sending = back && sel.back.includes(h.id);
    const dear = pick && ready && !picked ? tooDear(h) : null;
    return `<div class="ned-card ned-pass${picked || taking || sending ? " picked" : ""}${back ? " ned-backcard" : ""}${pick && !ready ? " off" : ""}${port >= 0 ? " ned-portcard" : ""}${port >= 0 && h.linked ? " ned-linked" : ""}${mine() && stranded(m(), view.owner, view.me, mine().home, h.from, h.to) ? " ned-stranded" : ""}" data-card="${h.id}" data-routes="${h.routes.length}"${port >= 0 ? ` data-portcard="${port}"` : ""}>
      <div class="ned-mini" data-mini="${h.id}" role="button" aria-label="Show the trip on the map">${mapSVG({ w: 96, h: 64, from: h.from, to: h.to, lanes: route ? route.lanes : [], tiny: true })}</div>
      <div class="ned-pbody"><div class="ned-row ned-whorow">${face(h.species, h.id)}${who(h.species, "ned-sp", h.id)}<b class="ned-fare"><i class="ned-smile"></i> ${h.fare}</b></div>
      <div class="ned-trip">${pair(h.from, h.to, { sep: "→" })}</div>
      <div class="ned-trait">${esc(sp.trait)}</div>
      ${homeLine(h.species)}
      <div class="ned-status ${ready ? (affordable || other ? "ok" : "dear") : ""}">${ready ? `${port >= 0 ? "You could fly it" : affordable ? "Route ready" : other ? "A cheaper route is ready" : `Tolls ${route?.cost}¢, you have ${mine().credits}¢`}${route ? ` · ${lanesText(route.lanes.length)} · ${route.cost ? `${route.cost}¢` : "no toll"} · <i class="ned-smile"></i> ${route.smiles}` : ""}` : esc(whyNoRoute(h, true))}</div>
      ${port >= 0 ? `<button type="button" class="ned-pickbtn ned-take" data-port="${port}">${taking ? "✓ Taking" : "Take this one"}</button>` : ""}
      ${back ? `<button type="button" class="ned-pickbtn ned-sendback" data-back="${h.id}">${sending ? "✓ Sending back" : "Send back"}</button>` : ""}
      ${dear ? `<div class="ned-status dear">${esc(dear)}</div>` : ""}
      ${pick && ready ? `<div class="ned-row"><button type="button" class="ned-pickbtn" data-pick="${h.id}" ${dear ? "disabled" : ""}>${picked ? "✓ Flying" : "Fly this one"}${warpIcon(h.id)}</button>${picked && h.routes.length > 1 ? `<button type="button" class="ned-other" data-other="${h.id}">Other route (${routeIndex(h) + 1}/${h.routes.length})</button>` : ""}</div>` : ""}</div></div>`;
  }
  /** A tile that is dimmed but still opens, to look (Klaus, E-144): Refit with 3 modules fitted shows them. */
  const look = (k) => k === "refit" && view.modulesOn && mine().modules.length >= 3;
  function home() {
    // Ready: a route whose tolls are within your credits (Klaus, E-137); any of its routes, as the Fly screen can choose.
    const ready = view.hand.filter((h) => flyable(h, mine().credits, null)).length;
    const canBuild = view.buildable.some((b) => b.cost <= mine().credits);
    const room = view.handLimit - view.hand.length;
    const tiles = [
      ["fly", `${ready} of ${view.hand.length} ready`, ready > 0],
      ["build", canBuild ? `up to ${view.buildMax} lanes` : "nothing to claim", canBuild],
      // Booked out (E-128): Recruit becomes Pass, which only brings 1¢.
      room > 0 ? ["recruit", `${Math.min(view.recruitTake, room)} passengers, +1¢`, true] : ["pass", `booked out: just take 1¢`, true],
      ["refit", !view.modulesOn ? "off in this game" : mine().modules.length >= 3 ? "3 fitted" : "add a module", view.modulesOn && mine().modules.length < 3],
    ];
    // Last round, as a plain card (E-128: the folded box looked empty).
    const last = view.last && view.last.round === view.round - 1 ? results(true) : "";
    // A tap opens the whole round, as the board's log shows it; another tap folds it back to you (Klaus, E-134).
    const all = last && lastOpen ? `<ul class="ned-log">${logEntries(view, view.last, m(), nameOf, esc).map((e) => logItemHTML(e, esc, nameOf, color)).join("")}</ul>` : "";
    return `${last ? `<div class="ned-card ned-last${lastOpen ? " open" : ""}" data-lastlog role="button" tabindex="0" aria-expanded="${lastOpen}"><b>Round ${view.last.round}: ${lastOpen ? "what everyone did" : "what happened to you"}</b>${lastOpen ? all : last}<span class="ned-small ned-lasthint">${lastOpen ? "Tap to show only yours" : "Tap for the whole round"}</span></div>` : ""}<h2 class="ned-h">Choose this round's order</h2><div class="ned-tiles">${tiles.map(([k, hint, ok]) => `<button type="button" class="ned-tile t-${k}${!ok && look(k) ? " ned-dim" : ""}" data-screen="${k}" ${ok || look(k) ? "" : "disabled"}>${pic(k === "pass" ? "coin.webp" : `order-${k}.webp`, "ned-tilepic")}<b>${k === "pass" ? "Pass: +1¢" : ORDERS[k]}</b><span>${esc(hint)}</span></button>`).join("")}</div>
      <h3 class="ned-h3">Your passengers (${view.hand.length} of ${view.handLimit})</h3>${view.hand.map((h) => passenger(h)).join("") || `<p class="ned-small">None: Recruit some.</p>`}`;
  }
  /**
   * Can this passenger join the Fly with the credits the rules will check (E-129)? Its route's tolls and warp jump,
   * with those already picked, against your credits now; a toll holiday makes the tolls 0. Null when it can, else why.
   */
  function tooDear(h) {
    const r = routeOf(h.id);
    if (!r) return null;
    const others = sel.fly.filter((id) => id !== h.id).map(routeOf).filter(Boolean).reduce((a, x) => a + x.cost, 0);
    const have = mine().credits;
    if (r.cost + others <= have) return null;
    return others ? `Tolls ${r.cost}¢ more (${r.cost + others}¢ with the others), you have ${have}¢` : `Tolls ${r.cost}¢, you have ${have}¢`;
  }
  function fly() {
    const cab = sel.fly.reduce((a, id) => a + (SPECIES_INFO[view.hand.find((h) => h.id === id)?.species]?.traitShort === "Group" ? 2 : 1), 0);
    const routes = sel.fly.map(routeOf).filter(Boolean);
    const smiles = routes.reduce((a, r) => a + r.smiles, 0), cost = routes.reduce((a, r) => a + r.cost, 0);
    return `<h2 class="ned-h">Fly: pick passengers</h2><p class="ned-sub">${view.capacity} cabins · a group takes 2</p>
      ${view.hand.map((h) => passenger(h, { pick: true, picked: sel.fly.includes(h.id) })).join("")}
      <div class="ned-card ned-sum">Cabins ${cab} of ${view.capacity} · <i class="ned-smile"></i> ${smiles} · ${cost}¢</div>${cost > mine().credits ? `<p class="ned-status dear">Tolls ${cost}¢, you have ${mine().credits}¢: choose another route or fewer passengers.</p>` : ""}${actions("Lock in: Fly", sel.fly.length > 0 && cab <= view.capacity && cost <= mine().credits)}`;
  }
  /**
   * A lane you build, from your own star to the other (Klaus, E-143): the end that is your home or an end of another
   * of your lanes (or of a lane picked before it) comes first; when both or neither are, as the map has it.
   */
  function ownLane(id, picked = sel.build) {
    const map = m();
    const [a, b] = map.lanes[id];
    const home = mine()?.home;
    const before = picked.includes(id) ? picked.slice(0, picked.indexOf(id)) : picked;
    // Lanes of the same order after this one don't count (built later, they can't be where it starts).
    const later = new Set(picked.filter((l) => !before.includes(l)));
    const owned = view.owner.flatMap((o, l) => (o === view.me && !later.has(l) ? [l] : []));
    const at = (x, lanes) => x === home || lanes.some((l) => l !== id && map.lanes[l].slice(0, 2).includes(x));
    // A star you already serve comes first, before one only a lane picked this round reaches (Klaus, E-150).
    const servedA = at(a, owned), servedB = at(b, owned);
    if (servedA !== servedB) return servedB ? [b, a] : [a, b];
    const mineAt = (x) => at(x, [...owned, ...before]);
    return mineAt(b) && !mineAt(a) ? [b, a] : [a, b];
  }
  /**
   * The lanes on offer (Klaus, E-142): those touching your network, and, once you have picked a lane, those hanging on
   * the stars it reaches (a second lane may build on the first, as the rules check them in the order picked).
   */
  function offered() {
    const map = m();
    const reach = new Set(sel.build.flatMap((id) => map.lanes[id].slice(0, 2)));
    return [...view.buildable, ...(view.chainable ?? []).filter((b) => reach.has(map.lanes[b.id][0]) || reach.has(map.lanes[b.id][1]))];
  }
  /** Drops picked lanes that no longer hang on anything (their first lane was unpicked), keeping the order. */
  function pruneBuild() {
    for (;;) {
      const ok = new Set(sel.build.map((id, i) => {
        const before = sel.build.slice(0, i);
        const reach = new Set(before.flatMap((x) => m().lanes[x].slice(0, 2)));
        const [a, b] = m().lanes[id];
        return view.buildable.some((l) => l.id === id) || reach.has(a) || reach.has(b) ? id : -1;
      }));
      const next = sel.build.filter((id) => ok.has(id));
      if (next.length === sel.build.length) return;
      sel.build = next;
    }
  }
  function build() {
    const map = m();
    const offer = offered();
    // In the order of their names as shown, from your own star (Klaus, E-148; E-143's direction); chained ones too.
    const lanes = offer.filter((b) => sel.star === null || map.lanes[b.id][0] === sel.star || map.lanes[b.id][1] === sel.star);
    const ends = new Map(lanes.map((b) => [b.id, ownLane(b.id)]));
    const label = new Map([...ends].map(([id, e]) => [id, e.map((x) => starName(map, x)).join(" – ")]));
    lanes.sort((a, b) => label.get(a.id).localeCompare(label.get(b.id)) || a.id - b.id);
    const cost = sel.build.reduce((a, id) => a + (offer.find((b) => b.id === id)?.cost ?? 0), 0);
    // All lanes picked (Klaus, E-149): no more lanes on offer, on the map or in the list; a tap on a picked one frees it.
    const full = sel.build.length >= view.buildMax;
    const shown = full ? lanes.filter((b) => sel.build.includes(b.id)) : lanes;
    const row = (b) => {
      const len = map.lanes[b.id][2];
      const [a, c] = ends.get(b.id);
      const on = sel.build.includes(b.id);
      return `<button type="button" class="ned-lanerow${on ? " on" : ""}" data-lane="${b.id}"><span>${on ? `${sel.build.indexOf(b.id) + 1}. ` : ""}${esc(starName(map, a))} – ${esc(starName(map, c))}${len === 3 ? " (hyperlane)" : ""}</span><b>${b.cost}¢</b></button>`;
    };
    return `<h2 class="ned-h">Build: claim up to ${view.buildMax} lanes</h2>
      <div class="ned-card ned-mapcard" data-buildmap>${mapSVG({ w: 340, h: 230, buildable: full ? [] : offer.map((b) => b.id), picked: sel.build, stars: sel.star === null ? [] : [sel.star], zkey: "build" })}<p class="ned-small">${sel.star === null ? "Tap a star to see its lanes, or pick from the list. Double tap to zoom in or out." : `Lanes at ${esc(starName(map, sel.star))} · <button type="button" class="ned-linkbtn" data-allstars>all lanes</button>`}</p></div>
      <div class="ned-lanes">${shown.map(row).join("") || `<p class="ned-small">No lane to claim here.</p>`}${full ? `<p class="ned-small">${view.buildMax === 1 ? "Your lane is picked" : `All ${view.buildMax} lanes are picked`}: tap one to free it.</p>` : ""}</div>
      <div class="ned-card ned-sum">Cost ${cost}¢ of your ${mine().credits}¢</div>${actions("Lock in: Build", sel.build.length > 0 && cost <= mine().credits)}`;
  }
  /** Room for new passengers this Recruit: the passengers sent back first make room (E-129). */
  const roomNow = () => Math.min(view.recruitTake, Math.max(0, view.handLimit - view.hand.length + sel.back.length));
  function recruit() {
    const room = roomNow();
    // The Spaceport's passengers like your own (E-127): a mini-map, the trip, the routes you could fly them on.
    const card = (c, i) => (c ? passenger(c, { port: i }) : "");
    const deckN = sel.recruit.filter((x) => x === "deck").length;
    return `<h2 class="ned-h">Recruit: take ${room} (+1¢)</h2><p class="ned-sub">Pick from the Spaceport or the deck; recruiting also brings 1¢.</p>
      <div class="ned-ports">${view.port.map(card).join("")}<button type="button" class="ned-port deck${deckN ? " on" : ""}" data-deck><b>Mystery passenger</b><span>from the deck${deckN ? ` ×${deckN}` : ""}</span></button></div>
      ${view.hand.length ? `<h3 class="ned-h3">Send back first? (${sel.back.length} of ${view.hand.length})</h3><p class="ned-sub">A passenger you can't fly goes back to the deck and makes room; it costs nothing more than this Recruit.</p>
      <div class="ned-backs">${view.hand.map((h) => passenger(h, { back: true })).join("")}</div>` : ""}
      ${actions(sel.recruit.length || !sel.back.length ? "Lock in: Recruit" : "Lock in: Send back", sel.recruit.length > 0 || sel.back.length > 0)}`;
  }
  /** Pass (Klaus, E-128): booked out, a company can only take its 1¢ this round. */
  function pass() {
    return `<h2 class="ned-h">Pass: +1¢</h2><div class="ned-card"><p><b>Booked out (${view.hand.length} of ${view.handLimit} passengers).</b> Your liner can take no more passengers until some are delivered.</p>
      <p>Pass skips this round's order and brings 1¢ (as Recruit does). Fly, Build or Refit, if you can, are other ways on.</p>
      <p>Or <button type="button" class="ned-linkbtn" data-screen="recruit">send some back and recruit</button>: passengers you can't fly go back to the deck.</p></div>${actions("Lock in: Pass", true)}`;
  }
  function refit() {
    // With 3 fitted there is no room (Klaus, E-144): the screen shows what you have, nothing can be picked.
    const full = mine().modules.length >= 3;
    if (full) sel.refit = null;
    const rows = Object.entries(MODULE_INFO).map(([k, mod]) => {
      const owned = mine().modules.includes(k);
      const cost = view.moduleCosts[k];
      const ok = !full && !owned && cost <= mine().credits;
      return `<button type="button" class="ned-mod${sel.refit === k ? " on" : ""}" data-module="${k}" ${ok ? "" : "disabled"}>${pic(`module-${k}.webp`, "ned-modpic")}<b>${esc(mod.name)}</b><span>${esc(mod.text)}</span><em>${owned ? "fitted" : `${cost}¢`}</em></button>`;
    });
    return `<h2 class="ned-h">Refit: one module (${mine().modules.length} of 3)</h2>${full ? `<p class="ned-status dear ned-full">Your liner has 3 modules: no more room.</p>` : ""}${rows.join("")}${actions("Lock in: Refit", !full && !!sel.refit)}`;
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
    if (o.kind === "build") return o.lanes.map((id) => ownLane(id, o.lanes).map((x) => starName(map, x)).join("–")).join(", ");
    if (o.kind === "recruit") return [o.take.length || !o.back?.length ? `${o.take.length} passengers` : "", o.back?.length ? `sending back ${o.back.length}` : ""].filter(Boolean).join(", ");
    if (o.kind === "pass") return "1¢ this round";
    return MODULE_INFO[o.module]?.name ?? "";
  }
  function results(inline = false) {
    const st = view.last?.steps.find((s) => s.seat === view.me);
    const map = m();
    const lane = (id) => pair(...ownLane(id, st?.won ?? []), { lane: id });
    const lost = (id) => pair(map.lanes[id][0], map.lanes[id][1], { lane: id });
    const lines = [];
    if (st) {
      if (st.kind === "fly") for (const t of st.trips ?? []) lines.push(`Delivered ${esc(SPECIES_INFO[mine().delivered.find((d) => d.id === t.card)?.species]?.name ?? "a passenger")}: +${t.smiles} <i class="ned-smile"></i>${t.tips ? `, +${t.tips}¢ tip` : ""}${t.cost ? `, −${t.cost}¢ tolls` : ""}`);
      for (const id of st.won ?? []) lines.push(`Claimed ${lane(id)}`);
      for (const id of st.lost ?? []) lines.push(`Sorry: ${lost(id)} went to an earlier company (+1¢)`);
      if (st.kind === "recruit") lines.push(`${recruitText(st, { verb: ["Recruited", "sent back"] }).replace(/^sent/, "Sent")}, +1¢`);
      // Another company was first to a passenger it chose, or none was left (E-206).
      for (const x of st.lostTo ?? []) lines.push(`Sorry: ${esc(SPECIES_INFO[x.species]?.name ?? "a passenger")} went to ${esc(nameOf(x.seat))} first`);
      if (st.short) lines.push(`Sorry: no passenger was left for you${st.short > 1 ? ` (${st.short} short)` : ""}`);
      if (st.kind === "pass") lines.push("Passed: +1¢");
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
      put(".ned-main", `<div class="ned-card">Watching the game</div>`);
      return;
    }
    if (view.round !== round) {
      round = view.round;
      screen = "home";
      sel = freshSel();
      if (zoom?.key === "build") zoom = null;
    }
    put(".ned-head", head());
    // No space events before round 1 starts (Klaus, E-143): who goes first, the light show.
    put(".ned-events", ["over", "starter", "drawing"].includes(view.phase) ? "" : events());
    let main = "";
    if (view.phase === "starter") main = `<div class="ned-card ned-locked"><b class="ned-big">Who goes first?</b><p>The board chooses: a tap on a player's box there picks who goes first, or Start leaves it to chance. Then everyone chooses their first order.</p></div>`;
    else if (view.phase === "drawing") main = `<div class="ned-card ned-locked"><b class="ned-big">Drawing who goes first…</b><p>Watch the board: the light stops on the company that goes first. Then everyone chooses their first order.</p></div>`;
    // The last round on the board first; the results come with the winner's announcement (Klaus, E-137).
    else if (view.phase === "ending") main = `<div class="ned-card ned-locked"><b class="ned-big">The last round…</b><p>Watch the board: it shows the last round, then the winner. Your results follow here.</p></div>`;
    else if (view.phase !== "orders") main = results();
    else if (view.myLocked) main = locked();
    else main = ({ home, fly, build, recruit, refit, pass }[screen] ?? home)();
    put(".ned-main", main);
    if (zoom?.key === "build" && !$('svg.nm[data-zkey="build"]')) zoom = null;
    renderSheet();
    if (about !== null && !pulling) renderInfo(); // not under a finger: after the push
    runGlide();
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
      if (dragged) return void (dragged = false);
      // A passenger's face or name: its card (E-127); a tap beside the card closes it.
      // Your card on the board: a tap on its portrait takes it back (E-133).
      if (e.target.closest("[data-takeback]")) return takeBack();
      const whoBtn = e.target.closest("[data-who]");
      if (whoBtn) return void ((about = Number(whoBtn.dataset.who)), (aboutCard = whoBtn.dataset.whocard !== undefined ? Number(whoBtn.dataset.whocard) : null), renderInfo());
      if (e.target.closest("[data-lastlog]") && !e.target.closest("button")) return void ((lastOpen = !lastOpen), render());
      const evCard = e.target.closest("[data-evtap]");
      if (evCard && !e.target.closest("button")) {
        markOnBoard(evCard.dataset.evtap);
        if (evCard.dataset.flare !== undefined) {
          sendOrToast("point", { flare: true });
          return showStars(sunStars(map), "The Sun stars (closed in the Solar flare)");
        }
        const ev = evCard.dataset.evtap === "now" ? view.event : view.next;
        const title = describeEvent(map, ev).title;
        if (ev.kind === "nebula") return showStars(map.stars.flatMap((st, i) => (st.k === ev.cluster ? [i] : [])), title, [], ev.cluster);
        const stars = eventStars(map, ev);
        // A Wormhole's or a Comet's two ends: one button that lights both on the board (Klaus, E-208).
        if (stars.length) return showStars(stars, title, ev.kind === "comet" ? [ev.lane] : [], null, stars.length === 2 ? (ev.kind === "wormhole" ? "↔" : "–") : null);
        return;
      }
      // Your banner: your network lights up on the board, and on a map open here (Klaus, E-128).
      if (e.target.closest("[data-network]")) return void showNetwork();
      const ps = e.target.closest("[data-pstep]");
      if (ps) return stepPassenger(Number(ps.dataset.pstep), ps.dataset.pkind);
      if (e.target.closest("[data-infoclose]") || e.target.classList.contains("ned-info")) return void ((about = null), renderInfo());
      if (e.target.classList.contains("ned-sheet")) return closeSheet();
      // A tap on a big map counts towards a double tap; a star there still does what a tap on it did.
      const big = e.target.closest("svg.nm[data-zkey]");
      if (big) tapMap(big, e);
      // A tap on a passenger card (its mini-map or anywhere but a button) shows its trip (E-126).
      const card = e.target.closest(".ned-main .ned-pass");
      if (card && !e.target.closest("button")) return showTrip(Number(card.dataset.card));
      const t = e.target.closest("button, [data-star]");
      if (!t) return;
      if (t.dataset.point !== undefined) {
        const to = t.dataset.to === undefined ? {} : { to: Number(t.dataset.to) };
        const lanes = t.dataset.lanes ? { lanes: t.dataset.lanes.split(",").map(Number) } : {};
        sendOrToast("point", { star: Number(t.dataset.point), ...to, ...lanes });
        return;
      }
      if (t.dataset.rstep) return stepRoute(Number(t.dataset.rstep));
      if (t.classList.contains("ned-close")) return closeSheet();
      if (t.closest("[data-buildmap]") && t.dataset.star !== undefined) return void ((sel.star = Number(t.dataset.star)), render());
      // A star named on a passenger's card: the card gives way to the star's map.
      if (t.dataset.star !== undefined && t.closest(".ned-info")) (about = null), renderInfo();
      if (t.dataset.stars) {
        const [a, b] = t.dataset.stars.split(",").map(Number);
        if (t.closest(".ned-info")) (about = null), renderInfo();
        // A passenger's trip chip on its card opens its trip window; any other pair shows both stars (and the lane).
        const card = t.closest(".ned-main .ned-pass");
        if (card) return showTrip(Number(card.dataset.card));
        // A lane (one claimed, lost or closed) or a Wormhole's two ends: one line and one button for the board (E-208).
        // A trip's own "A → B" (its window's legend) keeps both stars to pick from, as before.
        if (t.classList.contains("ned-trippair")) return showStars([a, b], `${starName(map, a)} and ${starName(map, b)}`);
        const isLane = t.dataset.laneOf !== undefined;
        return showStars([a, b], `${starName(map, a)} ${isLane ? "–" : "↔"} ${starName(map, b)}`, isLane ? [Number(t.dataset.laneOf)] : [], null, isLane ? "–" : "↔");
      }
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
        // A second passenger on the warp drive is refused here, as the rules would (E-148).
        if (!sel.fly.includes(id) && usesWarp(id) && warpTaken(id)) return void warpBusy(t);
        sel.fly = sel.fly.includes(id) ? sel.fly.filter((x) => x !== id) : [...sel.fly, id];
        // Chosen from the trip's map on the home screen: the phone goes on to Fly with it.
        screen = "fly";
      } else if (t.dataset.other) {
        const id = Number(t.dataset.other);
        const i = nextRoute(cardOf(id), 1, t);
        if (i === null) return;
        sel.routes[id] = i;
      } else if (t.dataset.lane) {
        const id = Number(t.dataset.lane);
        if (sel.build.includes(id)) ((sel.build = sel.build.filter((x) => x !== id)), pruneBuild());
        else if (sel.build.length < view.buildMax) sel.build = [...sel.build, id];
      } else if (t.dataset.back !== undefined) {
        const id = Number(t.dataset.back);
        sel.back = sel.back.includes(id) ? sel.back.filter((x) => x !== id) : [...sel.back, id];
        sel.recruit = sel.recruit.slice(0, roomNow());
      } else if (t.dataset.port !== undefined) {
        const i = Number(t.dataset.port);
        const room = roomNow();
        if (sel.recruit.includes(i)) sel.recruit = sel.recruit.filter((x) => x !== i);
        else if (sel.recruit.length < room) sel.recruit = [...sel.recruit, i];
      } else if (t.dataset.deck !== undefined) {
        const room = roomNow();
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

  // One finger on a big map (E-127, as Copper Pipes' E-094): in the detail it drags the map about, kept inside the
  // whole map; on the trip's whole map a sideways swipe steps through the routes (E-126). A finger that moves less than
  // TAP_SLOP is a tap; a drag or a swipe is none.
  let drag = null, dragged = false, pswipe = null;
  root.addEventListener("pointerdown", (e) => {
    dragged = false;
    // Below a window's map, a sideways swipe goes to the next or previous passenger (E-128).
    const zone = e.target.closest("[data-swipe]");
    pswipe = zone && !e.target.closest("svg.nm") ? { id: e.pointerId, x: e.clientX, y: e.clientY, kind: zone.dataset.swipe } : null;
    const svg = e.target.closest("svg.nm[data-zkey]");
    if (!svg || (e.pointerType === "mouse" && e.button !== 0)) return void (drag = null);
    const key = svg.dataset.zkey;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, svg, key, moved: false, from: zoom?.key === key ? { x: zoom.x, y: zoom.y } : null, swipe: !!svg.closest(".ned-carousel.many") };
  }, { signal: off.signal });
  root.addEventListener("pointermove", (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) >= TAP_SLOP) {
      drag.moved = true;
      try { drag.svg.setPointerCapture?.(e.pointerId); } catch {}
    }
    if (!drag.moved || !drag.from || zoom?.key !== drag.key) return;
    e.preventDefault();
    // Map units per screen pixel (the map keeps its aspect: the larger ratio of the two).
    const r = drag.svg.getBoundingClientRect();
    const [, , w, h] = boxOf(drag.key);
    const k = Math.max(w / r.width, h / r.height);
    const b = detailBox(drag.from.x - dx * k, drag.from.y - dy * k);
    zoom.x = b[0] + b[2] / 2;
    zoom.y = b[1] + b[3] / 2;
    if (drag.svg.isConnected) drag.svg.setAttribute("viewBox", b.join(" "));
  }, { signal: off.signal });
  const lift = (e) => {
    if (pswipe && pswipe.id === e.pointerId) {
      const p = pswipe;
      pswipe = null;
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      if (e.type === "pointerup" && Math.abs(dx) >= SWIPE_PX && Math.abs(dx) >= 1.5 * Math.abs(dy)) {
        dragged = true;
        setTimeout(() => (dragged = false), 400);
        stepPassenger(dx < 0 ? 1 : -1, p.kind);
        return;
      }
    }
    if (!drag || drag.id !== e.pointerId) return;
    const d = drag;
    drag = null;
    if (!d.moved) return;
    dragged = true;
    setTimeout(() => (dragged = false), 400);
    lastTap = null;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (e.type === "pointerup" && !d.from && d.swipe && Math.abs(dx) >= SWIPE_PX && Math.abs(dx) >= Math.abs(dy)) stepRoute(dx < 0 ? 1 : -1);
  };
  root.addEventListener("pointerup", lift, { signal: off.signal });
  root.addEventListener("pointercancel", lift, { signal: off.signal });

  return {
    update(v, _events, i) {
      view = v;
      info = i;
      render();
      clearInterval(tick);
      if (view?.phase === "orders" && remainingMs(info, "round") !== null) tick = setInterval(() => put(".ned-head", head()), 500);
    },
    destroy() {
      off.abort();
      cancelAnimationFrame(raf);
      sheet = null;
      $(".ned-sheet").hidden = $(".ned-info").hidden = true;
      lockScroll();
      clearInterval(tick);
    },
  };
}
