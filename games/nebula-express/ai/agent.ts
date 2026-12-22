// Nebula Express's AI players (E-121, E-122). They read only their seat's view (the public map and companies, the
// Spaceport, the events, their own passengers): never another hand, never another company's order before the reveal.
// One evaluator for everyone: every legal order is valued as the Smiles it is worth, by features weighted per
// character (ai/characters.ts); the levels differ in what they compute. Randomness only from the AI's own stream.
import { bestRoutes, cometCloses, graphOf, judgeTrip, MODULE_IDS, MAX_MODULES, RULES, servedBy, SPECIES, wormId, type Card, type FlyCtx, type Graph } from "../engine/core.ts";
import { buildMaxOf, capacityOf, handLimitOf, laneCostOf, moduleCostOf, recruitTakeOf, type Order, type PlayerView, type SeatView } from "../engine/game.ts";
import { base, CHARACTERS, LEVELS, type Level, type Weights } from "./characters.ts";

export { CHARACTERS, LEVELS };
export const CHARACTER_NAMES = Object.keys(CHARACTERS);
export const LEVEL_NAMES = Object.keys(LEVELS);
export interface AiOptions {
  character?: string;
  level?: string;
}
export type { SeatView };


interface Reach { conn: { cost: number[]; lanes: number[] }; gaps: Map<number, { gap: number; free: number }> }
interface Ctx {
  v: PlayerView;
  g: Graph;
  seat: number;
  w: Weights;
  lv: Level;
  /** rounds still to come after this one */
  left: number;
  credits: number;
  modules: string[];
  lambda: number;
  players: number;
  served: boolean[];
  /** Within one decision: what an ownership (by its array) brings, so it is worked out once (see reachOf). */
  memo: WeakMap<number[], Reach>;
  /** The same by the ownership itself, for the whole decision: most orders looked at ahead leave the lanes as they are. */
  shared: Map<string, Reach>;
}

const me = (v: PlayerView, seat: number) => v.companies.find((c) => c.seat === seat)!;

/** The ¢'s worth in Smiles now: 1/3 at the end, more while lanes and modules can still be bought. */
function lambdaOf(_left: number, w: Weights) {
  return (1 / RULES.convert) * w.credit;
}

/** Cost (¢-ish) and lanes to build to bring the network to each star: own lanes are free, free lanes cost their
 * length and a round's share, others' lanes can't carry a network. */
function connection(x: Ctx, owner: number[], served: boolean[]): { cost: number[]; lanes: number[] } {
  const g = x.g, n = g.n;
  const cost = new Array(n).fill(Infinity), lanes = new Array(n).fill(0), done = new Array(n).fill(false);
  for (let i = 0; i < n; i++) if (served[i]) cost[i] = 0;
  for (;;) {
    let u = -1;
    for (let i = 0; i < n; i++) if (!done[i] && cost[i] < Infinity && (u < 0 || cost[i] < cost[u])) u = i;
    if (u < 0) break;
    done[u] = true;
    for (const [id, o] of g.adj[u]) {
      const ow = owner[id];
      if (ow >= 0 && ow !== x.seat) continue;
      const w = ow === x.seat ? 0 : g.lanes[id][2] + 1;
      if (cost[u] + w < cost[o]) {
        cost[o] = cost[u] + w;
        lanes[o] = lanes[u] + (ow < 0 ? 1 : 0);
      }
    }
  }
  return { cost, lanes };
}

/** How far a passenger is from being ready to fly with this ownership: ¢ to build or pay, lanes to build. */
function gapOf(x: Ctx, owner: number[], conn: { cost: number[]; lanes: number[] }, card: Card): { gap: number; free: number } {
  const g = x.g;
  const n = g.n;
  const best = new Array(n).fill(Infinity),
    free = new Array(n).fill(0),
    done = new Array(n).fill(false);
  best[card.from] = 0;
  for (;;) {
    let u = -1;
    for (let i = 0; i < n; i++) if (!done[i] && best[i] < Infinity && (u < 0 || best[i] < best[u])) u = i;
    if (u < 0 || u === card.to) break;
    done[u] = true;
    for (const [id, o] of g.adj[u]) {
      const ow = owner[id];
      const w = ow === x.seat ? 0.05 : ow >= 0 ? x.v.toll + 0.3 : g.lanes[id][2] + 1;
      if (best[u] + w < best[o]) {
        best[o] = best[u] + w;
        free[o] = free[u] + (ow < 0 ? 1 : 0);
      }
    }
  }
  const end = conn.cost[card.from] <= conn.cost[card.to] ? card.from : card.to;
  return { gap: best[card.to] + conn.cost[end], free: free[card.to] + conn.lanes[end] };
}

/** The network's reach with this ownership (connection), worked out once per ownership in a decision. */
function reachOf(x: Ctx, owner: number[]) {
  let m = x.memo.get(owner);
  if (!m) {
    const key = String.fromCharCode(...owner.map((o) => o + 1));
    m = x.shared.get(key);
    if (!m) x.shared.set(key, (m = { conn: connection(x, owner, servedBy(x.g, owner, x.seat, me(x.v, x.seat).home)), gaps: new Map() }));
    x.memo.set(owner, m);
  }
  return m;
}
/** gapOf for a passenger with this ownership, worked out once per passenger and ownership in a decision. */
function gapFor(x: Ctx, owner: number[], card: Card) {
  const m = reachOf(x, owner);
  const trip = card.from * x.g.n + card.to;
  let r = m.gaps.get(trip);
  if (!r) m.gaps.set(trip, (r = gapOf(x, owner, m.conn, card)));
  return r;
}

/** A passenger's worth to this character if delivered (Smiles, ¢ at λ), before tolls. */
function worth(x: Ctx, card: Card) {
  const tr = SPECIES[card.species].trait;
  let v = card.fare * (tr.t === "group" ? 2 : 1) * x.w.fare;
  v += x.w.long * (card.fare - 5) * 0.5;
  v += x.w.count * 2;
  if (tr.t === "tipper") v += tr.tip * x.lambda;
  else if (tr.t !== "group") v += 2 * x.w.trait; // a typical trait bonus
  v += Math.min(card.fare, 2) * x.w.own;
  if (x.modules.includes("lounge")) v += 1;
  return Math.max(0.5, v);
}

/** The potential of the passengers in hand with this ownership and these ¢: worth × affordability × time. */
function potential(x: Ctx, cards: Card[], owner: number[], credits: number): number {
  if (!cards.length) return 0;
  let sum = 0;
  for (const card of cards) {
    const { gap, free } = gapFor(x, owner, card);
    const val = worth(x, card);
    const ready = free === 0 && gap < 0.5 + x.v.toll * 6;
    if (x.lv.planning === "ready" && !ready) {
      sum -= RULES.penalty * 0.3;
      continue;
    }
    // Rounds until it can fly: building what is missing, and saving up for what it costs.
    const shortage = Math.max(0, gap - credits);
    const need = (ready ? 1 : 1 + Math.ceil(free / x.v.buildMax)) + Math.ceil(shortage / (RULES.income + 1.5));
    if (need > x.left) {
      sum -= RULES.penalty * (x.left < 4 ? 1 : 0.3);
      continue;
    }
    sum += val * Math.pow(x.w.tempo, need);
  }
  return sum;
}

interface Cand {
  order: Order;
  value: number;
}

// ---------- the orders ----------

function flyCands(x: Ctx, hand: Card[]): Cand[] {
  const v = x.v;
  const fc: FlyCtx = { g: x.g, owner: v.owner, seat: x.seat, served: x.served, ev: v.event, modules: x.modules, toll: v.toll };
  const ready = v.hand.filter((h) => h.routes.length);
  if (!ready.length) return [];
  const leader = Math.max(...v.companies.filter((c) => c.seat !== x.seat).map((c) => c.smiles));
  const trips = ready.map((h) => {
    let best: { lanes: number[]; val: number; cost: number; warp: number } | null = null;
    const routes = x.lv.routes === "first" ? h.routes.slice(0, 1) : h.routes;
    for (const r of routes) {
      const t = judgeTrip(fc, h, { lanes: r.lanes });
      if (!t.ok) continue;
      let val = t.fareSmiles * x.w.fare + t.ownSmiles * x.w.own + t.traitSmiles * x.w.trait + x.w.count * 2 + x.w.long * (h.fare - 5) * 0.5 + (x.modules.includes("lounge") ? 1 : 0) + t.tips * x.lambda - t.cost * x.lambda * x.w.tollPaid;
      if (x.lv.rivals) for (const [o, amt] of Object.entries(t.tolls)) {
        const c = v.companies.find((cc) => cc.seat === +o);
        if (c && c.smiles >= leader) val -= amt * x.lambda * 0.5;
      }
      if (!best || val > best.val) best = { lanes: r.lanes, val, cost: t.cost, warp: t.warp };
    }
    if (!best) return null;
    // Hard: hold a trip that a festival next round would double (when there is time).
    if (x.lv.forecast && v.next.kind === "festival" && (v.next.star === h.from || v.next.star === h.to) && x.left >= 1) best.val -= h.fare * x.w.fare * 0.9 * x.w.event;
    const cabins = SPECIES[h.species].trait.t === "group" ? 2 : 1;
    return { id: h.id, card: h as Card, cabins, ...best };
  });
  const list = trips.filter((t): t is NonNullable<typeof t> => !!t);
  const out: Cand[] = [];
  const capacity = v.capacity;
  const n = list.length;
  const keep = hand.filter(() => true);
  for (let mask = 1; mask < 1 << n; mask++) {
    let cab = 0,
      cost = 0,
      warp = 0,
      val = 0;
    const pick: typeof list = [];
    for (let i = 0; i < n; i++)
      if (mask & (1 << i)) {
        pick.push(list[i]);
        cab += list[i].cabins;
        cost += list[i].cost;
        warp += list[i].warp;
        val += list[i].val;
      }
    if (cab > capacity || warp > 1 || cost > x.credits) continue;
    // Chatterboxes (E-129): a Smile for each other passenger in this Fly.
    for (const p of pick) {
      const tr = SPECIES[p.card.species].trait;
      if (tr.t === "chatter") val += (pick.length - 1) * tr.each * x.w.trait;
    }
    // Potential lost (the passengers no longer to fly later) and kept.
    const rest = keep.filter((c) => !pick.some((p) => p.card === c));
    const after = potential(x, rest, v.owner, x.credits - cost);
    out.push({ order: { kind: "fly", trips: pick.map((p) => ({ card: p.id, lanes: p.lanes })) }, value: val + after - x.lambda * cost * 0 });
  }
  return out;
}

function buildCands(x: Ctx, hand: Card[]): Cand[] {
  const v = x.v;
  const g = x.g;
  const lanes = v.buildable.filter((b) => b.cost <= x.credits);
  if (!lanes.length) return [];
  const home = me(v, x.seat).home;
  const base = potential(x, hand, v.owner, x.credits);
  const servedNow = x.served;
  const clustersNow = new Set(servedNow.flatMap((on, i) => (on ? [g.map.stars[i].k] : [])));
  const hubOf = (id: number) => (x.lv.hub ? g.between[id] * (x.players - 1) * Math.min(x.left, 10) * v.toll * 1.2 * x.lambda * x.w.hub : 0);
  const costOf = new Map(v.buildable.map((b) => [b.id, b.cost]));
  const risks = new Map<number, number>();
  const risk = (id: number) => {
    let r = risks.get(id);
    if (r === undefined) risks.set(id, (r = riskOf(id)));
    return r;
  };
  // Companies before this one in the dispatch order may claim a lane next to their network first: each one's network
  // and the free lanes next to it, worked out once.
  let rivals: { sv: boolean[]; near: number }[] | undefined;
  const riskOf = (id: number) => {
    if (!x.lv.clash) return 0;
    if (!rivals) {
      const mine = v.dispatch.indexOf(x.seat);
      rivals = v.companies
        .filter((c) => !(c.seat === x.seat || v.dispatch.indexOf(c.seat) > mine || c.locked === undefined))
        .map((c) => {
          const sv = servedBy(g, v.owner, c.seat, c.home);
          return { sv, near: g.lanes.filter(([p1, p2], j) => v.owner[j] < 0 && (sv[p1] || sv[p2])).length };
        });
    }
    const [a, b] = g.lanes[id];
    let p = 0;
    for (const { sv, near } of rivals) if (sv[a] || sv[b]) p += Math.min(0.6, 1.6 / Math.max(1, near));
    return Math.min(0.9, p);
  };
  const crudeNow = x.lv.planning === "ready" ? crude(x, hand, v.owner) : 0;
  const evalSet = (ids: number[]) => {
    const owner = [...v.owner];
    let cost = 0;
    for (const id of ids) {
      owner[id] = x.seat;
      cost += costOf.get(id)!;
    }
    if (cost > x.credits) return null;
    const after = x.lv.planning === "ready" ? crude(x, hand, owner) - crudeNow : potential(x, hand, owner, x.credits - cost) - base;
    const sv = servedBy(g, owner, x.seat, home);
    const clusters = new Set(sv.flatMap((on, i) => (on ? [g.map.stars[i].k] : [])));
    const newStars = sv.filter(Boolean).length - servedNow.filter(Boolean).length;
    const reach = x.lv.hub ? ((clusters.size - clustersNow.size) * RULES.grand * (x.left > 0 ? 1 : 1) + newStars * 0.25) * x.w.reach : 0;
    let val = after * x.w.laneFuture + reach - cost * x.lambda;
    for (const id of ids) {
      const h = hubOf(id);
      val += h;
      // A lane lost in a clash (E-132): its share of what the set brings is lost, but its ¢ come back with the apology.
      const r = risk(id);
      val -= r * Math.max(0, h + after / ids.length);
      val += r * ((costOf.get(id) ?? 0) + RULES.apology) * x.lambda;
    }
    return val;
  };
  const singles = lanes.map((b) => ({ ids: [b.id], value: evalSet([b.id]) ?? -Infinity })).sort((a, b) => b.value - a.value);
  const out: Cand[] = singles.map((s) => ({ order: { kind: "build", lanes: s.ids }, value: s.value }));
  const top = singles.slice(0, x.lv.pairs);
  const max = v.buildMax;
  for (let i = 0; i < top.length; i++)
    for (let j = 0; j < top.length; j++) {
      if (i === j) continue;
      const ids = [top[i].ids[0], top[j].ids[0]];
      const val = evalSet(ids);
      if (val !== null) out.push({ order: { kind: "build", lanes: ids }, value: val });
    }
  // Chains: a lane that hangs on the best one.
  if (top.length) {
    const first = top[0].ids[0];
    const [a, b] = g.lanes[first];
    for (const [id] of [...g.adj[a], ...g.adj[b]]) {
      if (id === first || v.owner[id] >= 0 || lanes.some((l) => l.id === id)) continue;
      const cost = laneCostOf(v, x, id);
      if (cometCloses(v.event, x.modules, id)) continue;
      const ids = [first, id];
      const owner = [...v.owner];
      owner[first] = owner[id] = x.seat;
      const tot = costOf.get(first)! + cost;
      if (tot > x.credits) continue;
      const val = (potential(x, hand, owner, x.credits - tot) - base) * x.w.laneFuture - tot * x.lambda + hubOf(first) + hubOf(id);
      out.push({ order: { kind: "build", lanes: ids }, value: val });
    }
  }
  if (max >= 3 && top.length >= 3) {
    const ids = top.slice(0, 3).map((t) => t.ids[0]);
    const val = evalSet(ids);
    if (val !== null) out.push({ order: { kind: "build", lanes: ids }, value: val });
  }
  return out;
}

/** Easy's view of lanes: how many of its passengers they make ready right away. */
function crude(x: Ctx, hand: Card[], owner: number[]) {
  let s = 0;
  for (const c of hand) {
    const { gap } = gapFor(x, owner, c);
    s += worth(x, c) * Math.max(0, 1 - gap / 6) * 0.5;
  }
  return s;
}

/** Passengers this company can't hope to fly before the end (E-129: worth sending back when recruiting). */
function hopeless(x: Ctx, hand: Card[]): Card[] {
  return hand.filter((card) => {
    if ((card as { routes?: unknown[] }).routes?.length) return false;
    const { gap, free } = gapFor(x, x.v.owner, card);
    const shortage = Math.max(0, gap - x.credits);
    const need = 1 + Math.ceil(free / x.v.buildMax) + Math.ceil(shortage / (RULES.income + 1.5));
    return need > x.left;
  });
}

function recruitCands(x: Ctx, hand: Card[]): Cand[] {
  const v = x.v;
  // Late in the game, passengers it can't fly go back first (each would cost a Smile at the end).
  const back = x.left <= x.w.habits.cleanup ? hopeless(x, hand) : [];
  if (back.length) hand = hand.filter((c) => !back.includes(c));
  const room = v.handLimit - hand.length;
  const take = Math.min(v.recruitTake, Math.max(0, room));
  const base = potential(x, hand, v.owner, x.credits);
  const bonus = RULES.recruitBonus * x.lambda;
  // Pass (E-128): always possible, 1¢; the only way to that coin when booked out.
  const pass: Cand = { order: { kind: "pass" }, value: bonus };
  if (take <= 0) return [pass];
  const port = v.port.map((p, i) => (p ? { i, card: p as Card } : null)).filter((p): p is { i: number; card: Card } => !!p);
  const one = port.map((p) => ({ i: p.i, val: potential(x, [...hand, p.card], v.owner, x.credits) - base }));
  const deckVal = one.length ? Math.max(0, one.reduce((a, b) => a + b.val, 0) / one.length) * 0.7 : 0.5;
  const mine = v.dispatch.indexOf(x.seat);
  const before = x.lv.clash ? mine : 0;
  const portVal = one.map((o) => ({ ...o, val: o.val * (1 - Math.min(0.6, 0.12 * before)) + deckVal * Math.min(0.6, 0.12 * before) }));
  portVal.sort((a, b) => b.val - a.val);
  const out: Cand[] = [];
  // The best k from the port and the deck.
  const picks: ("deck" | number)[] = [];
  let val = bonus;
  for (let k = 0; k < take; k++) {
    const p = portVal[k];
    if (p && p.val > deckVal) {
      picks.push(p.i);
      val += p.val;
    } else {
      picks.push("deck");
      val += deckVal;
    }
  }
  // Near the end a passenger may never fly: it costs a Smile.
  if (x.left < 2) val -= take * RULES.penalty * 0.7;
  const sendBack = back.length ? { back: back.map((c) => (c as Card & { id: number }).id) } : {};
  out.push({ order: { kind: "recruit", take: picks, ...sendBack }, value: val * x.w.recruit + back.length * RULES.penalty });
  out.push(pass);
  return out;
}

/** What a module is worth over the rounds left (simple models; tuned by simulation). */
const MODULE_WORTH: Record<string, (x: Ctx) => number> = {
  // Smiles over the rounds left, before the character's liking
  cabin: (x) => x.left * 0.35,
  warp: (x) => x.left * 0.2,
  lounge: (x) => x.left * 0.35,
  office: (x) => x.left * 0.2,
  pass: (x) => x.left * 0.3 * x.v.toll,
  drone: (x) => x.left * 0.3,
  sails: (x) => x.left * x.lambda,
  shield: (x) => x.left * 0.1,
};
function refitCands(x: Ctx): Cand[] {
  const v = x.v;
  if (!v.modulesOn || x.modules.length >= MAX_MODULES) return [];
  const out: Cand[] = [];
  for (const m of MODULE_IDS) {
    if (x.modules.includes(m)) continue;
    const cost = v.moduleCosts[m];
    if (cost > x.credits) continue;
    const like = x.w.modules.includes(m) ? x.w.moduleLike : 1;
    out.push({ order: { kind: "refit", module: m }, value: MODULE_WORTH[m](x) * like * x.w.module - cost * x.lambda });
  }
  return out;
}

/** A character's weights drawn back towards the neutral ones by `t` (0: as they are). */
function blendOf(w: Weights, t: number): Weights {
  if (!t) return w;
  // A careless player has no favourite modules either.
  const out = { ...w, modules: t >= 0.5 ? [] : w.modules, habits: { ...w.habits } };
  for (const k of ["build", "refit", "recruit"] as const) out.habits[k] = w.habits[k] * (1 - t) + t;
  for (const k of Object.keys(base) as (keyof Weights)[]) if (typeof base[k] === "number") (out as any)[k] = (w[k] as number) * (1 - t) + (base[k] as number) * t;
  return out;
}

/** An AI player's order: a lock intent, or null when it has nothing to do now. */
export function decide(view: SeatView, seat: number, random: () => number, options: AiOptions = {}) {
  if (!("hand" in view) || !view.myTurn || view.phase !== "orders") return null;
  const v = view as PlayerView;
  const lv = LEVELS[options.level ?? "normal"] ?? LEVELS.normal;
  const w = blendOf(CHARACTERS[options.character ?? "tycoon"] ?? CHARACTERS.tycoon, lv.blend);
  const order = choose(v, seat, w, lv, random);
  return { name: "lock", payload: { round: v.round, order } };
}

/** The opening's last round (E-175): an eighth of the game, at least two rounds. */
export const openingOf = (rounds: number) => Math.max(2, Math.ceil(rounds / 8));

/** Every order this company may give now, each valued against doing nothing (Smiles). */
function candidates(v: PlayerView, seat: number, w: Weights, lv: Level, shared: Ctx["shared"]): Cand[] {
  const g = graphOf(v.map);
  const c = me(v, seat);
  const left = v.rounds - v.round;
  const x: Ctx = { v, g, seat, w, lv, left, credits: c.credits, modules: c.modules, lambda: lambdaOf(left, w), players: v.companies.length, served: servedBy(g, v.owner, seat, c.home), memo: new WeakMap(), shared };
  const hand: Card[] = v.hand;
  const cands = [...flyCands(x, hand), ...buildCands(x, hand), ...recruitCands(x, hand), ...refitCands(x)];
  // Value of each order against doing nothing useful: Fly realises Smiles; the rest change the potential.
  const base = potential(x, hand, v.owner, x.credits);
  for (const k of cands) if (k.order.kind === "fly") k.value -= base;
  // The character's habits in the opening (E-175): what it does first when several orders are worth doing.
  if (v.round <= openingOf(v.rounds))
    for (const k of cands) {
      const kind = k.order.kind;
      if (k.value > 0 && (kind === "build" || kind === "refit" || kind === "recruit")) k.value *= w.habits[kind];
    }
  return cands;
}

/**
 * The view this company would see next round after this order, as far as it can tell from its own view (Hard's look
 * ahead): its own order carried out, income, next round's event (the forecast); the others' orders unknown, cards from
 * the deck unknown.
 */
export function imagine(v: PlayerView, seat: number, order: Order): PlayerView | null {
  if (v.round >= v.rounds) return null;
  // A shallow copy: what the order changes is copied (this company, the hand, the owners), the rest is shared and only read.
  const n: PlayerView = { ...v, companies: v.companies.map((cc) => (cc.seat === seat ? { ...cc } : cc)), hand: [...v.hand], owner: [...v.owner] };
  const g = graphOf(v.map);
  const c = me(n, seat);
  const fc: FlyCtx = { g, owner: v.owner, seat, served: servedBy(g, v.owner, seat, c.home), ev: v.event, modules: c.modules, toll: v.toll };
  if (order.kind === "fly") {
    for (const t of order.trips) {
      const card = v.hand.find((h) => h.id === t.card)!;
      const r = judgeTrip(fc, card, { lanes: t.lanes }, order.trips.length - 1);
      if (!r.ok) continue;
      c.smiles += r.smiles;
      c.credits += r.tips - r.cost;
      n.hand = n.hand.filter((h) => h.id !== t.card);
    }
  } else if (order.kind === "build") {
    for (const id of order.lanes) {
      c.credits -= v.buildable.find((b) => b.id === id)?.cost ?? g.lanes[id][2];
      n.owner[id] = seat;
    }
  } else if (order.kind === "recruit") {
    if (order.back?.length) n.hand = n.hand.filter((h) => !order.back!.includes(h.id));
    for (const t of order.take) if (t !== "deck" && v.port[t]) n.hand.push({ ...(v.port[t] as Card & { id: number }), routes: [] });
    c.credits += RULES.recruitBonus;
  } else if (order.kind === "pass") {
    c.credits += RULES.recruitBonus;
  } else if (order.kind === "refit") {
    c.credits -= v.moduleCosts[order.module];
    c.modules = [...c.modules, order.module];
  }
  c.credits += RULES.income + (c.modules.includes("sails") ? 1 : 0);
  n.round += 1;
  n.event = v.next;
  n.next = { kind: "calm" };
  const served = servedBy(g, n.owner, seat, c.home);
  const fc2: FlyCtx = { g, owner: n.owner, seat, served, ev: n.event, modules: c.modules, toll: v.toll };
  n.hand = n.hand.map((h) => ({ ...h, routes: bestRoutes(fc2, h) }));
  n.buildable = g.lanes.flatMap(([a, b], id) => (n.owner[id] < 0 && (served[a] || served[b]) && !cometCloses(n.event, c.modules, id) ? [{ id, cost: laneCostOf(n, c, id) }] : []));
  n.capacity = capacityOf(n, c);
  n.handLimit = handLimitOf(c);
  n.recruitTake = recruitTakeOf(n, c);
  n.buildMax = buildMaxOf(c);
  n.moduleCosts = Object.fromEntries(MODULE_IDS.map((m) => [m, moduleCostOf(n, m)]));
  return n;
}

export function choose(v: PlayerView, seat: number, w: Weights, lv: Level, random: () => number): Order {
  const shared: Ctx["shared"] = new Map();
  const cands = candidates(v, seat, w, lv, shared);
  if (!cands.length) return { kind: "pass" };
  if (lv.noise) for (const k of cands) k.value *= 1 + (random() * 2 - 1) * lv.noise;
  cands.sort((a, b) => b.value - a.value);
  // Hard: the best few orders, each followed by the best order it allows next round.
  if (lv.ahead) {
    // On a crowded map the others claim the lanes its plans need before it gets there (E-132): next round counts less
    // when few free lanes are left for each company.
    if (lv.crowd) lv = { ...lv, gamma: lv.gamma * Math.min(1, v.lanesLeft / (lv.crowd * v.companies.length)) };
    const plain = { ...lv, ahead: 0, clash: false };
    /** The best this company can make of the rounds after a view, `depth` rounds deep (its own orders only). */
    const best = (view: PlayerView, depth: number): number => {
      const follow = candidates(view, seat, w, plain, shared);
      if (!follow.length) return 0;
      if (depth <= 1) return follow.reduce((m, f) => Math.max(m, f.value), 0);
      follow.sort((a, b) => b.value - a.value);
      let top = 0;
      for (const f of follow.slice(0, lv.wide)) {
        const n2 = imagine(view, seat, f.order);
        top = Math.max(top, f.value + (n2 ? lv.gamma * best(n2, depth - 1) : 0));
      }
      return Math.max(0, top);
    };
    for (const k of cands.slice(0, lv.ahead)) {
      const next = imagine(v, seat, k.order);
      if (!next) continue;
      k.value += lv.gamma * best(next, lv.depth);
    }
    const top = cands.slice(0, lv.ahead).sort((a, b) => b.value - a.value);
    cands.splice(0, top.length, ...top);
  }
  if (process.env.NE_DEBUG && +process.env.NE_DEBUG === seat) console.log(`seat ${seat} r${v.round}`, cands.slice(0, 6).map((k) => `${k.order.kind}${JSON.stringify((k.order as any).lanes ?? (k.order as any).take ?? (k.order as any).module ?? (k.order as any).trips?.length)}=${k.value.toFixed(2)}`).join("  "));
  if (lv.slip && random() < lv.slip) return cands[Math.floor(random() * Math.min(5, cands.length))].order;
  return cands[0].order;
}

/** A quick order for the table's fallback: Normal Tycoon without noise. */
export function quickOrder(view: SeatView, seat: number) {
  return decide(view, seat, () => 0.5, { character: "tycoon", level: "normal" });
}
export { wormId };
