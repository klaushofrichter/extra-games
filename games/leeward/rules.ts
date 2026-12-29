// Leeward: the SDK's side of the game. The land's own rules are in engine/ (what fits, what a place pays), the AI players
// in ai/agent.ts.
import { count, defineGame, list, mostAward, type GameAward, type GameContext, type GameEvent, type StepDescription, type StepInfo } from "@game-table/sdk";
import { shuffle } from "@game-table/sdk/cards";
import { expert } from "./ai/expert.ts";
import { choose, type Level, type Seen, type Style } from "./ai/agent.ts";
import { choices, held, lastCount, lay, settle, towerWorth, whyTower, worth, type Banner, type Choice, type Land, type Paid, type Source } from "./engine/land.ts";
import { at, FULL_SIGHT, inSight, regions, riverSpots, SIDES, sight, spots, type Placed, type Region, type Spot } from "./engine/map.ts";
import { LAND, RIVER, TILES, type Tile } from "./engine/tiles.ts";

export const BANNERS = 6;
/** The table may choose who begins; after this long chance does. */
export const START_MS = 45_000;
export interface House { seat: number; name: string; left: number; score: number; by: Record<Source, number>; planted: number; feats: Feats }
/** What the awards at the end look at. */
export interface Feats { turn: number; island: number; bridge: number; shared: number; snug: number; far: number; late: number; idle: number; outdone: number }
/** A line of the story: whose it is, the place it is about, and the flags that stood there. */
export interface Told { seat: number; points?: number; source?: Source; tile: string; why: string; tiles: string[]; flags: Banner[]; /** In which round, from 1; end: paid at the last count. */ round: number; end?: true }
/** Where a flag may go, with how large the place is now and what it would pay if the sea were charted now. */
export interface Offer extends Choice { tiles: string[]; now: number }
/** A place on the map, for whoever asks what a tile is: what it pays if the sea were charted now, and whose flags are there. */
export interface Place { kind: Source; tiles: string[]; parts: { tile: string; part: number | "tower" }[]; open: boolean; now: number; markets: number; shoals: number; lights: number; flags: { seat: number; n: number }[] }
export interface State {
  phase: "start" | "lay" | "plant" | "over";
  /** Who begins, if the table has chosen (a seat). */
  pick: number | null;
  /** How often the table has turned the map, a quarter each time. */
  quarter: number;
  /** The land before the tile just laid, while it may still be moved. */
  before: { banners: Banner[]; houses: House[]; log: number } | null;
  /** The story so far, for the table to look up: every flag planted (without points) and every payment. */
  log: Told[];
  /** The score of the house to move when its turn began. */
  mark: number;
  /** All tiles to lay in this game. */
  total: number;
  /** Index into `houses`. */
  turn: number;
  houses: House[];
  river: string[];
  pile: string[];
  tile: string | null;
  /** The tile that lies open beside the pile: the house to move may take it instead. Not while the river is laid. */
  other: string | null;
  /** Whether a tile lies open at all (a setting). */
  open: boolean;
  /** Tiles kept back so that every house lays equally many; they replace tiles that fit nowhere. */
  spare: string[];
  /** The river is still being laid. */
  onRiver: boolean;
  map: Placed[];
  banners: Banner[];
  /** Where the player to move holds the tile now, for everyone to see. */
  aim: Spot | null;
  choices: Offer[];
  recalls: string[];
  /** Tiles that fitted nowhere. */
  aside: number;
  /** The tiles put aside: everybody saw them. (A game begun before 2026.12.29.2 has none.) */
  gone?: string[];
  moves: number;
  turnMs: number;
}

const pileOf = (tiles: Tile[], random: () => number): string[] => shuffle(tiles.flatMap((t) => Array<string>(t.count).fill(t.id)), random);
const fitting = (s: State, id: string) => (s.onRiver ? riverSpots(s.map, id) : spots(s.map, id));
/** The round of the tile laid last, and of how many: everybody lays as many tiles. One tile lies there from the start. */
const roundOf = (s: State) => Math.max(1, Math.ceil((s.map.length - 1) / s.houses.length));
const land = (s: State): Land => ({ map: s.map, banners: s.banners });

function pay(s: State, paid: Paid[], events: GameEvent[], end = false) {
  for (const p of paid) {
    const h = s.houses.find((x) => x.seat === p.seat)!;
    h.score += p.points;
    h.by[p.source] += p.points;
    h.left += p.back;
    const f = h.feats;
    if (p.source === "town" && !end) f.island = Math.max(f.island, p.size);
    if (p.source === "road" && !end) f.bridge = Math.max(f.bridge, p.size);
    if (p.shared) f.shared += p.points;
    if (p.source === "joined") f.outdone += p.back;
    if (end) { f.late += p.points; if (!p.points) f.idle += p.back; }
    s.log.push({ seat: p.seat, points: p.points, source: p.source, tile: p.tile, why: p.why, tiles: p.tiles, flags: p.flags, round: roundOf(s), ...(end ? { end: true as const } : {}) });
  }
  if (paid.length) events.push({ name: "paid", data: { paid } });
}

/** The next tile for the house to move; tiles that fit nowhere are put aside. Without one the land is done. */
function draw(s: State, ctx: GameContext, events: GameEvent[]) {
  s.aim = null;
  s.choices = [];
  s.recalls = [];
  s.before = null;
  s.mark = s.houses[s.turn]!.score;
  for (;;) {
    s.onRiver = s.river.length > 0;
    s.tile = (s.onRiver ? s.river : s.pile).shift() ?? null;
    if (s.open && !s.onRiver && s.other === null) s.other = s.pile.shift() ?? null;
    if (s.tile === null) { if (s.other === null) break; [s.tile, s.other] = [s.other, null]; }
    const places = fitting(s, s.tile);
    if (places.length) {
      s.phase = "lay";
      const p = places[0]!;
      if (places.every((q) => q.x === p.x && q.y === p.y)) s.aim = p; // nothing to look for: it lies there already, ready to be laid
      if (s.turnMs) ctx.setTimer("turn", s.turnMs);
      return;
    }
    s.aside++;
    (s.gone ??= []).push(s.tile);
    events.push({ name: "aside", data: { tile: s.tile } });
    if (s.spare.length) s.pile.push(s.spare.shift()!);
  }
  s.phase = "over";
  pay(s, lastCount(land(s)), events, true); // every banner comes home, also one that earned nothing
  s.banners = [];
  events.push({ name: "end" });
}

/** The turn ends: what is closed pays, the next house draws. */
function finish(s: State, ctx: GameContext, events: GameEvent[]) {
  if (s.turnMs) ctx.clearTimer("turn");
  const done = settle(land(s), regions(s.map));
  s.banners = done.land.banners;
  pay(s, done.paid, events);
  const h = s.houses[s.turn]!;
  h.feats.turn = Math.max(h.feats.turn, h.score - s.mark);
  s.turn = (s.turn + 1) % s.houses.length;
  draw(s, ctx, events);
}

const copy = (s: State): State => structuredClone(s);
const whole = (n: unknown): n is number => Number.isInteger(n) && Math.abs(n as number) < 200;

function layTile(s: State, spot: Spot, ctx: GameContext, events: GameEvent[]) {
  const h = s.houses[s.turn]!, r = lay(land(s), s.tile!, spot);
  events.push({ name: "laid", data: { seat: h.seat, tile: s.tile, ...spot } });
  s.before = { banners: s.banners, houses: structuredClone(s.houses), log: s.log.length };
  s.map = r.land.map;
  s.banners = r.land.banners;
  s.aim = null;
  s.moves++;
  const f = s.houses[s.turn]!.feats, near = SIDES.filter(([dx, dy]) => s.map.some((t) => t.x === spot.x + dx && t.y === spot.y + dy)).length;
  if (near > 2) f.snug++;
  f.far = Math.max(f.far, Math.abs(spot.x) + Math.abs(spot.y));
  pay(s, r.paid, events);
  s.choices = h.left ? choices(r.land, r.all).map((c) => offer(s, r.all, c)) : [];
  // A tower that sees everything pays by itself at the end of the turn.
  s.recalls = s.banners.filter((b) => b.seat === h.seat && b.part === "tower" && seen(s, b.tile) < FULL_SIGHT).map((b) => b.tile);
  if (s.choices.length || s.recalls.length) s.phase = "plant";
  else finish(s, ctx, events);
}
const TOLD: Record<string, string> = { town: "Flag on an island", road: "Flag on a bridge", meadow: "Flag on a fishing ground", tower: "Flag on a lighthouse" };
/** What a flag there would hold. */
function offer(s: State, all: Region[], c: Choice): Offer {
  const t = s.map.at(-1)!, tile = at(t.x, t.y);
  if (c.part === "tower") return { ...c, tiles: inSight(s.map, t.x, t.y), now: towerWorth(seen(s, tile)) };
  const r = all.find((x) => x.parts.some((q) => q.tile === tile && q.part === c.part))!;
  return { ...c, tiles: r.tiles, now: worth(r, all, false) };
}
const seen = (s: { map: Placed[] }, tile: string) => sight(s.map, ...(tile.split(",").map(Number) as [number, number]));

function plant(s: State, part: number | "tower", ctx: GameContext, events: GameEvent[]) {
  const h = s.houses[s.turn]!, t = s.map.at(-1)!, tile = at(t.x, t.y);
  h.left--;
  h.planted++;
  s.banners.push({ seat: h.seat, tile, part });
  const c = s.choices.find((x) => x.part === part)!;
  s.log.push({ seat: h.seat, tile, why: TOLD[c.kind]!, tiles: c.tiles, flags: [{ seat: h.seat, tile, part }], round: roundOf(s) });
  events.push({ name: "planted", data: { seat: h.seat, tile, part } });
  finish(s, ctx, events);
}

/** The tile just laid comes up again, and everything it did is undone; it stays where it was, to be moved from there. */
function lift(s: State, events: GameEvent[]) {
  const t = s.map.pop()!;
  events.push({ name: "lifted", data: { seat: s.houses[s.turn]!.seat, tile: `${t.x},${t.y}` } });
  s.log.length = s.before!.log;
  Object.assign(s, { phase: "lay", banners: s.before!.banners, houses: s.before!.houses, before: null, choices: [], recalls: [], aim: { x: t.x, y: t.y, turn: t.turn }, moves: s.moves + 1 });
}

/**
 * The mixed current in two waves of five, each with a bridge across it and one or two islands (E-316): so there are new
 * fishing grounds early on, and something to claim all the way. Within a wave the order is chance's.
 */
export function inWaves(mixed: string[], random: () => number): string[] {
  const has = (kind: string) => (id: string) => TILES.get(id)!.parts.some((p) => p.kind === kind);
  const bridges = mixed.filter(has("road")), isles = mixed.filter(has("town")), water = mixed.filter((id) => !bridges.includes(id) && !isles.includes(id));
  const waves = [[bridges[0]!, isles[0]!], [bridges[1]!, isles[1]!]];
  waves[random() < 0.5 ? 0 : 1]!.push(isles[2]!);
  for (const id of water) waves.find((w) => w.length < 5)!.push(id);
  return waves.flatMap((w) => {
    for (let i = w.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [w[i], w[j]] = [w[j]!, w[i]!]; }
    return w;
  });
}

/** The first turn: the house the table chose, or one by chance. */
function begin(s: State, ctx: GameContext, events: GameEvent[]) {
  ctx.clearTimer("start");
  const chosen = s.houses.findIndex((h) => h.seat === s.pick);
  s.turn = chosen < 0 ? Math.floor(ctx.random() * s.houses.length) : chosen;
  events.push({ name: "begins", data: { seat: s.houses[s.turn]!.seat, chance: chosen < 0 } });
  draw(s, ctx, events);
}

/** The tile in hand against the one lying open; `spot`: where it was put down at once. */
function swap(s: State, spot: Spot | null) {
  [s.tile, s.other] = [s.other, s.tile];
  s.moves++;
  const places = fitting(s, s.tile!), p = places[0]!;
  s.aim = spot ?? null;
  if (!spot) s.aim = places.every((q) => q.x === p.x && q.y === p.y) ? p : null;
}
/** The places of a tile, each with the turns it fits in. */
function placesOf(s: State, id: string) {
  const places = new Map<string, { x: number; y: number; turns: number[] }>();
  for (const p of fitting(s, id)) {
    const k = at(p.x, p.y), q = places.get(k) ?? { x: p.x, y: p.y, turns: [] };
    q.turns.push(p.turn);
    places.set(k, q);
  }
  return [...places.values()];
}

/** Every place on the map. */
function known(s: State): Place[] {
  const all = regions(s.map), count = (bs: Banner[]) => [...new Set(bs.map((b) => b.seat))].map((seat) => ({ seat, n: bs.filter((b) => b.seat === seat).length }));
  const out: Place[] = all.filter((r) => r.kind !== "river").map((r) => ({ kind: r.kind as Source, tiles: r.tiles, parts: r.parts, open: r.kind === "meadow" || r.open > 0, now: worth(r, all, r.kind !== "meadow" && !r.open), markets: r.markets, shoals: r.orchards, lights: r.towers, flags: count(held(land(s), r)) }));
  for (const t of s.map) if (TILES.get(t.id)!.tower) {
    const tile = at(t.x, t.y), n = seen(s, tile);
    out.push({ kind: "tower", tiles: inSight(s.map, t.x, t.y), parts: [{ tile, part: "tower" }], open: n < FULL_SIGHT, now: towerWorth(n), markets: 0, shoals: 0, lights: 0, flags: count(s.banners.filter((b) => b.tile === tile && b.part === "tower")) });
  }
  return out;
}
/** Whether laying the tile where it is tried ends the turn: there is no flag to plant and none to call home. */
function endsTurn(s: State): boolean {
  if (s.phase !== "lay" || !s.aim) return false;
  const h = s.houses[s.turn]!, r = lay(land(s), s.tile!, s.aim), left = h.left + r.paid.filter((p) => p.seat === h.seat).reduce((n, p) => n + p.back, 0);
  return !(left && choices(r.land, r.all).length) && !r.land.banners.some((b) => b.seat === h.seat && b.part === "tower" && seen(r.land, b.tile) < FULL_SIGHT);
}

/** What everyone may see: all but the order of the tiles to come. */
function open(s: State) {
  const h = s.houses[s.turn]!, lays = s.phase === "lay";
  return {
    phase: s.phase, turn: s.phase === "over" || s.phase === "start" ? -1 : h.seat, turnName: s.phase === "start" ? "" : h.name, pick: s.pick, quarter: s.quarter, total: s.total, tile: s.tile, places: lays ? placesOf(s, s.tile!) : [], aim: s.aim,
    /** The tile lying open, and where it would fit. */
    other: s.other, otherPlaces: lays && s.other ? placesOf(s, s.other) : [],
    map: s.map, banners: s.banners, choices: s.choices, recalls: s.recalls,
    /** What each flag called home would pay now, and the tiles its lighthouse sees. */
    homes: s.recalls.map((tile) => ({ tile, now: towerWorth(seen(s, tile)), tiles: inSight(s.map, ...(tile.split(",").map(Number) as [number, number])) })),
    known: known(s), ends: endsTurn(s),
    houses: s.houses, pile: s.pile.length + s.river.length + (s.other ? 1 : 0), gone: s.gone ?? [], onRiver: s.onRiver, moves: s.moves, log: s.log,
    /** The round being played: a new one begins when everybody has laid a tile. */
    round: Math.max(1, Math.ceil((s.map.length - (lays ? 0 : 1)) / s.houses.length)), rounds: Math.ceil((s.total - 1) / s.houses.length),
  };
}
export type View = ReturnType<typeof open> & { myTurn: boolean; seat: number };

const KIND: Record<string, string> = { town: "an island", road: "a bridge", meadow: "a fishing ground", tower: "a lighthouse" };
function describe({ kind, intent, timer, accepted, reason, events, after }: StepInfo<State>): StepDescription | null {
  if (kind === "intent" && !accepted) return { text: `Refused: ${reason}` };
  if (intent?.name === "spin") return { text: "Turns the map" };
  if (intent?.name === "pick") return { text: "Chooses who begins" };
  if (intent?.name === "swap") return { text: "Takes the open tile instead" };
  if (intent?.name === "lift") return { text: "Takes the tile up again" };
  const begins = events.find((e) => e.name === "begins")?.data as { seat: number; chance: boolean } | undefined;
  if (begins) return { text: `${after.houses.find((h) => h.seat === begins.seat)!.name} begins (${begins.chance ? "drawn by chance" : "chosen on the board"})` };
  if (intent?.name === "aim") return { text: "Tries a place for the tile" };
  const laid = events.find((e) => e.name === "laid")?.data as { tile: string } | undefined;
  const planted = events.find((e) => e.name === "planted")?.data as { part: number | "tower" } | undefined;
  const paid = events.flatMap((e) => (e.name === "paid" ? (e.data as { paid: Paid[] }).paid : []));
  if (kind !== "intent" && !timer) return null;
  const name = (seat: number) => after.houses.find((h) => h.seat === seat)!.name;
  return {
    text: laid ? `Lays ${laid.tile.replace("-", " ")}` : planted ? "Plants a flag" : intent?.name === "recall" ? "Calls a flag home from its lighthouse" : "Plants no flag",
    columns: { tile: laid?.tile ?? null, banner: planted ? String(planted.part) : null, points: paid.reduce((a, p) => a + p.points, 0) || null },
    steps: paid.map((p) => ({ seat: p.seat, text: `${name(p.seat)}: ${count(p.points, "point")} for ${p.source === "joined" ? "a place that went to more flags" : KIND[p.source]}`, auto: true })),
  };
}

/** How long the expert may think about a move (0.3 seconds win as often on a quick computer, E-317; a slow one gets the same moves out of this). */
const THINK_MS = 1500;

export default defineGame<State>({
  setup(ctx, settings) {
    const s: State = {
      phase: "start", turn: 0, pick: null, quarter: 0, before: null, mark: 0, total: 0, log: [],
      houses: ctx.seats.map((x) => ({ seat: x.seat, name: x.name, left: BANNERS, score: 0, by: { town: 0, road: 0, tower: 0, meadow: 0, joined: 0 }, planted: 0, feats: { turn: 0, island: 0, bridge: 0, shared: 0, snug: 0, far: 0, late: 0, idle: 0, outdone: 0 } })),
      river: [], pile: pileOf(LAND, ctx.random), tile: null, other: null, open: settings.openTile !== false, spare: [], onRiver: false, map: [], banners: [], aim: null, choices: [], recalls: [], aside: 0, gone: [], moves: 0,
      turnMs: Number(settings.turnSeconds ?? 0) * 1000,
    };
    if (settings.land === "short") s.pile = s.pile.slice(0, 36);
    if (settings.river !== false) {
      // The current sets out to the west or the east: the table is wider than it is high (Klaus).
      s.map = [{ x: 0, y: 0, id: "spring", turn: ctx.random() < 0.5 ? 1 : 3 }];
      s.river = [...inWaves(pileOf(RIVER, ctx.random).filter((id) => id !== "spring" && id !== "lake"), ctx.random), "lake"];
    } else s.map = [{ x: 0, y: 0, id: s.pile.splice(s.pile.indexOf("hamlet") < 0 ? 0 : s.pile.indexOf("hamlet"), 1)[0]!, turn: 0 }];
    s.spare = s.pile.splice(0, (s.river.length + s.pile.length) % s.houses.length);
    s.total = s.map.length + s.river.length + s.pile.length;
    if (ctx.seats.every((x) => x.kind === "ai")) begin(s, ctx, []);
    else ctx.setTimer("start", START_MS);
    return s;
  },

  onIntent(state, seat, intent, ctx) {
    const h = state.houses[state.turn]!;
    if (intent.name === "spin") {
      const q = (intent.payload as { quarter?: unknown } | null)?.quarter;
      return whole(q) ? { state: { ...state, quarter: q } } : { reject: "The map turns by quarters." };
    }
    if (state.phase === "over") return { reject: "The sea is charted." };
    if (state.phase === "start") {
      const pick = (intent.payload as { seat?: unknown } | null)?.seat ?? null;
      if (intent.name !== "pick") return { reject: "Choose on the board who begins." };
      if (pick !== null && !state.houses.some((x) => x.seat === pick)) return { reject: "Nobody sits there." };
      return { state: { ...state, pick: pick as number | null } };
    }
    if (h.seat !== seat) return { reject: `It is ${h.name}'s turn.` };
    const p = (intent.payload ?? {}) as Record<string, unknown>, s = copy(state), events: GameEvent[] = [];
    if (intent.name === "swap") {
      if (state.phase !== "lay" || !state.other) return { reject: "There is no tile to swap with." };
      if (!fitting(state, state.other).length) return { reject: "The other tile fits nowhere." };
      const spot = p.x === undefined ? null : fitting(state, state.other).find((q) => q.x === p.x && q.y === p.y && q.turn === p.turn);
      if (spot === undefined) return { reject: "The other tile doesn't fit there." };
      swap(s, spot);
      return { state: s };
    }
    if (intent.name === "aim" || intent.name === "lay") {
      if (state.phase !== "lay") return { reject: "The tile is laid: plant a flag or go on without one." };
      if (intent.name === "aim" && p.x === undefined) return ((s.aim = null), { state: s });
      if (intent.name === "lay" && p.moves !== state.moves) return { reject: "The map has changed: look again." };
      if (!whole(p.x) || !whole(p.y) || !whole(p.turn)) return { reject: "That is no place on the map." };
      const spot = fitting(state, state.tile!).find((q) => q.x === p.x && q.y === p.y && q.turn === p.turn);
      if (!spot) return { reject: "The tile doesn't fit there." };
      if (intent.name === "aim") return ((s.aim = spot), { state: s });
      layTile(s, spot, ctx, events);
      return { state: s, events };
    }
    if (state.phase !== "plant") return { reject: "Lay the tile first." };
    if (intent.name === "lift") lift(s, events);
    else if (intent.name === "pass") finish(s, ctx, events);
    else if (intent.name === "plant") {
      const c = state.choices.find((x) => x.part === p.part);
      if (!c) return { reject: "No flag can be planted there." };
      plant(s, c.part, ctx, events);
    } else if (intent.name === "recall") {
      const tile = state.recalls.find((x) => x === p.tile);
      if (!tile) return { reject: "You have no flag on a lighthouse there." };
      s.banners = s.banners.filter((b) => !(b.tile === tile && b.part === "tower"));
      pay(s, [{ seat, points: towerWorth(seen(s, tile)), source: "tower", tile, back: 1, why: whyTower(seen(s, tile)), size: 1, tiles: inSight(s.map, ...(tile.split(",").map(Number) as [number, number])), flags: [{ seat, tile, part: "tower" }] }], events);
      finish(s, ctx, events);
    } else return { reject: "Leeward doesn't know that move." };
    return { state: s, events };
  },

  /** Out of time: the tile goes where it fits, without a banner. */
  onTimer(state, id, ctx) {
    const s = copy(state), events: GameEvent[] = [];
    if (id === "start" && state.phase === "start") return (begin(s, ctx, events), { state: s, events });
    if (id !== "turn" || (state.phase !== "lay" && state.phase !== "plant")) return { reject: "nothing to do" };
    if (s.phase === "lay") {
      const all = fitting(s, s.tile!);
      layTile(s, s.aim ?? all[Math.floor(ctx.random() * all.length)]!, ctx, events);
      // (without a place for a banner the turn has ended already)
      if ((s.phase as State["phase"]) !== "plant") return { state: s, events };
    }
    finish(s, ctx, events);
    return { state: s, events };
  },

  onSeatChanged(state, info) {
    const s = copy(state);
    // (also in what a lifted tile brings back)
    for (const all of [s.houses, s.before?.houses]) { const h = all?.find((x) => x.seat === info.seat); if (h) h.name = info.name; }
    return { state: s };
  },

  view: (state, seat): View => ({ ...open(state), myTurn: (state.phase === "lay" || state.phase === "plant") && state.houses[state.turn]!.seat === seat, seat }),
  boardView: (state) => open(state),

  isOver(state) {
    if (state.phase !== "over") return null;
    const rank = [...state.houses].sort((a, b) => b.score - a.score), best = rank[0]!.score;
    const winners = rank.filter((h) => h.score === best);
    const top = (id: string, icon: string, title: string, blurb: string, of: (h: House) => number, unit = "point") =>
      mostAward({ id, icon, title, blurb }, state.houses.map((h) => ({ seat: h.seat, score: of(h) })), (n) => count(n, unit));
    return {
      text: winners.length === 1 ? `${winners[0]!.name} wins with ${count(best, "point")}.` : `${list(winners.map((h) => h.name))} share the sea with ${count(best, "point")} each.`,
      highlights: { winners: winners.map((h) => h.seat), scores: Object.fromEntries(state.houses.map((h) => [h.seat, h.score])), tiles: state.map.length },
      table: { columns: ["Player", "Points", "Islands", "Bridges", "Lighthouses", "Fishing", "Outnumbered"], rows: rank.map((h) => [h.name, h.score, h.by.town, h.by.road, h.by.tower, h.by.meadow, h.by.joined]) },
      awards: [
        top("islander", "🏝️", "Island Chief", "Most points from islands.", (h) => h.by.town),
        top("bridges", "🌉", "Bridge Builder", "Most points from bridges.", (h) => h.by.road),
        top("keeper", "🗼", "Lighthouse Keeper", "Most points from lighthouses.", (h) => h.by.tower),
        top("fisher", "🎣", "Master Fisher", "Most points from fishing grounds.", (h) => h.by.meadow),
        top("largest", "👑", "Largest Island", "Finished the largest island.", (h) => h.feats.island, "tile"),
        top("longest", "🪵", "Longest Bridge", "Finished the longest bridge.", (h) => h.feats.bridge, "tile"),
        top("wave", "🌊", "Big Wave", "Most points in a single turn.", (h) => h.feats.turn),
        top("flags", "🚩", "Flag Bearer", "Planted the most flags.", (h) => h.planted, "flag"),
        top("snug", "🧩", "Safe Harbour", "Laid the most tiles that closed a gap: three neighbours or more.", (h) => h.feats.snug, "tile"),
        top("far", "🧭", "Explorer", "Laid the tile farthest from where the current begins.", (h) => h.feats.far, "tile"),
        top("tide", "🌅", "Late Tide", "Most points when the last tile was laid.", (h) => h.feats.late),
        top("friend", "🤝", "Good Neighbour", "Most points from places shared with others.", (h) => h.feats.shared),
        top("drifter", "🐚", "Washed Ashore", "Most flags sent home by stronger ones.", (h) => h.feats.outdone, "flag"),
        top("dreamer", "🐡", "Empty Nets", "Most flags that waited to the end for nothing.", (h) => h.feats.idle, "flag"),
      ].filter((a): a is GameAward => a !== null),
    };
  },

  ai(view, seat, ctx, options) {
    const level = (options.level as Level) ?? "clever", style = (options.character as Style) ?? "balanced";
    if (level === "expert") return expert(view as Seen, seat, ctx.random, style, Math.min(Date.now() + THINK_MS, ctx.deadline - 3000));
    return choose(view as Seen, seat, ctx.random, level, style);
  },
  aiFallback(view, seat, ctx) {
    const v = view as Seen;
    if (v.turn !== seat) return null;
    if (v.phase === "plant") return { name: "pass", payload: null };
    const p = v.places[Math.floor(ctx.random() * v.places.length)];
    return p ? { name: "lay", payload: { x: p.x, y: p.y, turn: p.turns[0], moves: v.moves } } : null;
  },
  describe,
});
