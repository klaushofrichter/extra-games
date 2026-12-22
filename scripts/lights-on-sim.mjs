// Lights On (E-209): a rough simulation of the concept's rules, to find numbers that work before anything is built.
// Simple players: the crew lays what brings the lights nearer; stargazers hinder, more boldly towards dawn; everybody
// remembers who made things worse. Not the game's rules or AI.
//   node scripts/lights-on-sim.mjs [games per table] [json options]     e.g. 300 '{"target":7,"only":[4]}'
const W = 11, H = 7, C = 5 + 3 * W, NEAR = [3 * W, 3 * W + 10], FAR = [0, 10, 6 * W, 6 * W + 10], DIST = [...NEAR, ...FAR];
const STEP = [[1, 0, -1, 4], [2, 1, 0, 8], [4, 0, 1, 1], [8, -1, 0, 2]]; // N E S W: bit, dx, dy, the opposite bit
const nb = Array.from({ length: W * H }, (_, i) => STEP.map(([b, dx, dy, o]) => { const x = (i % W) + dx, y = Math.floor(i / W) + dy; return x < 0 || y < 0 || x >= W || y >= H ? null : [y * W + x, b, o]; }));
const rot = (m) => ((m << 1) | (m >> 3)) & 15;
const BASE = {
  target: 8, near: 1, far: 3, hand: 5, faulty: 1, fav: 1, cap: 0,
  lines: { straight: 10, corner: 10, tee: 9, cross: 5, dead: 6 }, acts: { blow: 6, fix: 6, cut: 4, look: 4 },
  roles: { 2: [2, 1], 3: [3, 1], 4: [4, 1], 5: [4, 2], 6: [5, 2], 7: [5, 3], 8: [6, 3] },
};
const MASK = { straight: 5, corner: 3, tee: 7, cross: 15, dead: 1 };
const isDist = (i) => DIST.includes(i);

function play(n, o, rnd) {
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const deck = shuffle([...Object.entries(o.lines), ...Object.entries(o.acts)].flatMap(([k, c]) => Array(c).fill(k)));
  const total = deck.length;
  const [cr, st] = o.roles[n];
  const roles = shuffle([...Array(cr).fill(0), ...Array(st).fill(1)]).slice(0, n);
  const hands = roles.map(() => deck.splice(0, o.hand)), favs = roles.map(() => DIST[Math.floor(rnd() * 6)]);
  const faulty = o.faulty ? FAR[Math.floor(rnd() * 4)] : -1;
  const g = new Int8Array(W * H).fill(-1); g[C] = 15;
  const blown = roles.map(() => false), sus = roles.map(() => roles.map(() => 0)), known = roles.map(() => ({}));
  const revealed = {};
  const worth = (d, p) => (d === faulty && (revealed[d] || known[p]?.[d]) ? 0 : NEAR.includes(d) ? o.near : o.far);
  /** Live cells from the plant, and how many empty squares each district still needs. */
  function look() {
    const live = new Uint8Array(W * H), q = [C]; live[C] = 1; const lit = [], open = new Int16Array(W * H).fill(99), bfs = [];
    for (let h = 0; h < q.length; h++) for (const e of nb[q[h]]) {
      if (!e || !(g[q[h]] & e[1])) continue;
      const j = e[0];
      if (isDist(j)) { if (!live[j]) { live[j] = 1; lit.push(j); } } else if (g[j] < 0) { if (open[j] === 99) { open[j] = 1; bfs.push(j); } } else if (g[j] & e[2] && !live[j]) { live[j] = 1; q.push(j); }
    }
    for (let h = 0; h < bfs.length; h++) for (const e of nb[bfs[h]]) if (e && g[e[0]] < 0 && !isDist(e[0]) && open[e[0]] === 99) { open[e[0]] = open[bfs[h]] + 1; bfs.push(e[0]); }
    const need = {}; for (const d of DIST) if (!live[d]) need[d] = Math.min(...nb[d].filter(Boolean).map((e) => open[e[0]]));
    return { live, lit, need };
  }
  const lights = (L) => L.lit.reduce((a, d) => a + (d === faulty ? 0 : NEAR.includes(d) ? o.near : o.far), 0);
  const score = (L, p, fav = 0) => DIST.reduce((a, d) => a + (worth(d, p) + (d === favs[p] ? fav : 0)) * (L.live[d] ? 1 : 0.8 ** (L.need[d] + 0.6)), 0);
  const fits = (i, m, live) => { let ok = false; for (const e of nb[i]) { if (!e) continue; const j = e[0]; if (isDist(j) || g[j] < 0) continue; if (!!(m & e[1]) !== !!(g[j] & e[2])) return false; if (m & e[1] && live[j]) ok = true; } return ok; };
  let turns = 0, laid = 0, L = look();
  for (let p = Math.floor(rnd() * n); hands.some((h) => h.length) && turns < 400; p = (p + 1) % n) {
    const hand = hands[p]; if (!hand.length) continue; turns++;
    const dawn = 1 - (deck.length + hands.flat().length) / total, bad = roles[p] === 1, now = score(L, p, bad ? 0 : o.fav), moves = [];
    if (!blown[p]) for (const k of new Set(hand)) { if (!(k in MASK)) continue; const seen = new Set(); let m = MASK[k];
      for (let r = 0; r < 4; r++, m = rot(m)) { if (seen.has(m)) continue; seen.add(m);
        for (let i = 0; i < W * H; i++) if (g[i] < 0 && !isDist(i) && fits(i, m, L.live)) { g[i] = m; const s = score(look(), p, bad ? 0 : o.fav) - now; g[i] = -1; moves.push({ k, i, m, v: s }); } } }
    if (hand.includes("cut")) for (let i = 0; i < W * H; i++) if (g[i] >= 0 && i !== C) { const m = g[i]; g[i] = -1; const s = score(look(), p, bad ? 0 : o.fav) - now; g[i] = m; moves.push({ k: "cut", i, v: s - (bad ? 0 : 0.15) }); }
    const suspect = sus[p].map((s, q) => [s, q]).filter(([, q]) => q !== p).sort((a, b) => b[0] - a[0])[0];
    if (hand.includes("fix")) { if (blown[p]) moves.push({ k: "fix", q: p, v: bad ? -2 : 2 }); else if (!bad) blown.forEach((b, q) => b && sus[p][q] < 0.25 && moves.push({ k: "fix", q, v: 0.5 })); }
    if (hand.includes("blow")) { if (!bad && suspect?.[0] > 0.45 && !blown[suspect[1]]) moves.push({ k: "blow", q: suspect[1], v: 0.7 }); if (bad) { const t = roles.map((_, q) => q).filter((q) => q !== p && !blown[q]); if (t.length) moves.push({ k: "blow", q: t[Math.floor(rnd() * t.length)], v: -0.2 - dawn * 0.6 }); } }
    if (hand.includes("look")) moves.push({ k: "look", v: bad ? 0 : 0.18 });
    let best;
    if (bad) { const bold = 0.1 + dawn * 1.4; const c = moves.filter((m) => m.v > -bold && m.v < 0).sort((a, b) => a.v - b.v); best = c[0]; }
    else { best = moves.sort((a, b) => b.v - a.v)[0]; if (best && best.v < 0.02) best = null; }
    if (!best) { // throw one away: the crew its worst card, a stargazer its best
      const good = { cross: 6, tee: 5, straight: 4, corner: 4, fix: 3, look: 1, cut: 2, blow: 2, dead: 0 };
      const k = [...hand].sort((a, b) => (good[a] - good[b]) * (bad ? -1 : 1))[0]; hand.splice(hand.indexOf(k), 1);
    } else {
      hand.splice(hand.indexOf(best.k), 1);
      if (best.k in MASK) { g[best.i] = best.m; laid++; } else if (best.k === "cut") g[best.i] = -1; else if (best.k === "fix") blown[best.q] = false; else if (best.k === "blow") blown[best.q] = true;
      else { const t = FAR.filter((d) => !(d in known[p]) && !revealed[d]); if (t.length) known[p][t[Math.floor(rnd() * t.length)]] = true; }
      const before = L; L = look(); if (L.lit.includes(faulty)) revealed[faulty] = true;
      if (best.k in MASK || best.k === "cut") sus.forEach((s, q) => { const d = score(L, q) - score(before, q); s[p] += d < 0 ? Math.min(0.6, -d) : -Math.min(0.12, d * 0.5); s[p] = Math.max(-0.5, s[p]); });
      if (best.k === "blow") sus.forEach((s, q) => { if (q === best.q) s[p] += 0.3; });
    }
    if (deck.length) hand.push(deck.pop());
    if (lights(L) >= o.target) return { crew: 1, turns, laid, lights: lights(L), st: roles.filter(Boolean).length };
  }
  return { crew: 0, turns, laid, lights: lights(L), st: roles.filter(Boolean).length };
}
const games = Number(process.argv[2] ?? 200), opt = { ...BASE, ...JSON.parse(process.argv[3] ?? "{}") };
let seed = 7; const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
console.log("players  crew wins  (by stargazers dealt)      turns  lines  lights when lost");
for (const n of opt.only ?? [2, 3, 4, 5, 6, 7, 8]) {
  const o = { ...opt, target: opt.target?.[n] ?? opt.target };
  const r = Array.from({ length: games }, () => play(n, o, rnd)), avg = (a, f) => (a.reduce((x, y) => x + f(y), 0) / (a.length || 1)).toFixed(1), lost = r.filter((x) => !x.crew);
  const by = [0, 1, 2, 3].map((k) => r.filter((x) => x.st === k)).map((a, k) => (a.length ? `${k}: ${Math.round((100 * a.filter((x) => x.crew).length) / a.length)}%` : "")).filter(Boolean).join("  ");
  console.log(`${n}        ${String(Math.round((100 * (games - lost.length)) / games)).padStart(3)}%       ${by.padEnd(28)}  ${avg(r, (x) => x.turns)}  ${avg(r, (x) => x.laid)}  ${avg(lost, (x) => x.lights)}`);
}
