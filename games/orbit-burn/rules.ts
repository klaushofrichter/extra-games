// Orbit Burn (E-230): a race with secretly chosen movement cards for 2 to 8 players. The race's rules are in
// engine/race.ts (pure functions on plain JSON), the tracks in engine/track.ts and assets/maps.js, the AI players in ai/. This
// file is the SDK adapter: seats, the series of races, views, the end and the awards.
import { count, defineGame, leastAward, list, mostAward, type GameAward, type StepInfo } from "@game-table/sdk";
import { choosePick, chooseTurn, STYLES, swapFirst, useFirst } from "./ai/agent.ts";
import { MODS as MOD_INFO } from "./assets/parts.js";
import { SHIPS } from "./assets/ships.js";
import { cardsFor, choices, endRound, gauge, leaders, mayUse, MODS, move, occupied, options, pathOf, pointsFor, power, pushOf, raceOrder, reach, reveal, shuffle, startRace, swapCard, turnPicks, useNow, viewOf, type Mod, type Option, type Pick, type Race, type Random } from "./engine/race.ts";
import { MAPS, trackOf } from "./engine/track.ts";

interface Stats { blocked: number; wasted: number; high: number; low: number; led: number; passed: number; gained: number; stop: number; left: number; wins: number; moves: number; mods: number; station: number }
interface Pilot { seat: number; name: string; /** The ship's design. */ design: number; points: number; stats: Stats }
interface Past { round: number; ship: number; card: number; mod?: Mod; /** The ship a modifier works on, if another one, and whether its shield holds. */ on?: number; held?: boolean; /** The start push, when it had one. */ push?: number; note: "" | "blocked" | "refueled" | "finished" | "out" | "swapped" }
export interface State {
  phase: "grid" | "fit" | "pick" | "move" | "result" | "over";
  /** The ship's index in the race is the pilot's here. */
  pilots: Pilot[];
  settings: { map: string; direction: string; laps: number; races: number; mods: "off" | "dealt" | "pick"; thrusters: boolean; swap: boolean; replenish?: boolean };
  raceNo: number; map: string; race: Race; grid: number[]; past: Past[];
  /** Before the race, by pilot: is the modifier settled (E-237)? */
  fit: boolean[];
  /** This round's Gravity Wells. */
  wells?: { ship: number; target: number; held: boolean }[];
  /** Each pilot's last swap: the cards given and the cards got, for their own phone only; `n` counts them. */
  swaps?: ({ gave: number[]; got: number[]; n: number } | null)[];
  /** The points of the race that just ended, by pilot. */
  won: number[];
  /** The points of every race so far, by pilot. */
  results?: number[][];
}
type Ev = { name: string; data?: unknown };
interface Ctx { random: Random; setTimer(id: string, ms: number): void; clearTimer(id: string): void }
const GRID_MS = 700, RESULT_MS = 20000;

function pickMap(s: State["settings"], n: number, random: Random): string {
  const asked = MAPS.find((m) => m.id === s.map), id = (asked && asked.ships >= n ? asked : MAPS.find((m) => m.ships >= n)!).id;
  return s.direction === "counterclockwise" || (s.direction === "random" && random() < 0.5) ? `${id}-ccw` : id;
}
function newRace(s: State, ctx: Ctx, events: Ev[]): void {
  const n = s.pilots.length, t = trackOf((s.map = pickMap(s.settings, n, ctx.random)));
  // Dealt, every pilot gets another one: there are more cards than ships.
  const mods = s.settings.mods === "dealt" ? shuffle([...MODS], ctx.random).slice(0, n) : s.pilots.map(() => null);
  s.fit = s.pilots.map(() => s.settings.mods === "off");
  s.grid = shuffle(s.pilots.map((_, i) => i), ctx.random);
  s.race = startRace(t, { laps: s.settings.laps, cards: cardsFor(t, s.settings.laps), thrusters: s.settings.thrusters, order: "leader", dock: "stop", swap: s.settings.swap, replenish: s.settings.mods !== "off" && !!s.settings.replenish, push: true }, mods, ctx.random, s.grid);
  s.phase = "grid"; s.past = []; s.won = [];
  events.push({ name: "grid", data: { race: s.raceNo } });
  ctx.setTimer("go", GRID_MS * n + 2500);
}
/** A round begins: whoever has no cards needs not choose. */
function newRound(s: State): void {
  s.phase = "pick";
  for (const x of s.race.ships) if (x.place === 0 && !x.hand.length) x.pick = { card: 0 };
}
/** Another ship can be taken from the grid on until the first ship of a race moves. */
const mayChangeShip = (s: State) => s.phase === "grid" || s.phase === "fit" || (s.phase === "pick" && s.race.round === 1);
const chosen = (s: State) => s.race.ships.every((x) => x.place !== 0 || x.pick);

/** A card given back goes to the others that nobody has; another one of those comes. */
function otherMod(s: State, me: number, random: Random): Mod {
  const held = s.race.ships.map((x) => x.mod), free = MODS.filter((m) => !held.includes(m));
  return free.length ? free[Math.floor(random() * free.length)] : s.race.ships[me].mod!;
}
/** What the ship on turn can do, with each pick it may still make. */
export function turnChoices(s: State): { pick: Pick; options: Option[] }[] {
  const t = trackOf(s.map), ship = s.race.queue[0];
  return turnPicks(t, s.race, ship).map((pick) => {
    const seen = new Map<number, Option>();
    for (const o of options(t, s.race, ship, pick)) if (!seen.has(o.to) || (seen.get(o.to)!.jumped && !o.jumped)) seen.set(o.to, o);
    return { pick, options: [...seen.values()] };
  });
}
function fly(s: State, pick: Pick, o: Option | null, events: Ev[]): void {
  const t = trackOf(s.map), r = s.race, ship = r.queue[0], x = r.ships[ship], st = s.pilots[ship].stats, before = raceOrder(t, r).indexOf(ship), from = x.space, was = x.fueled, used = x.used;
  const path = o ? pathOf(t, occupied(t, r, ship), from, reach(r, ship, pick, o), o) : [], wasted = x.wasted;
  x.pick = pick;
  move(t, r, o);
  const note: Past["note"] = !o ? "blocked" : x.place > 0 ? "finished" : x.place < 0 ? "out" : !was && x.fueled && t.spaces[x.space].station ? "refueled" : "";
  // The spare tank is never picked: it opens by itself.
  const mod = pick.mod && (x.used || pick.mod === "gravity-well") ? pick.mod : x.used && !used && x.mod === "extra-tank" ? x.mod : undefined;
  const well = mod === "gravity-well" ? s.wells?.find((w) => w.ship === ship) : undefined, push = o ? pushOf(r, ship) : 0, at = { ...(well ? { on: well.target, held: well.held } : {}), ...(push ? { push } : {}) };
  s.past.push({ round: r.round, ship, card: pick.card, ...(mod ? { mod } : {}), ...at, note });
  s.past = s.past.slice(-160); // twenty rounds with eight ships
  if (!o) st.blocked++;
  else { st.moves++; st.wasted += x.wasted - wasted; if (pick.card > 4) st.high++; if (pick.card === 1 || pick.card === 2) st.low++; }
  if (x.used && !used) st.mods++;
  if (note === "refueled") { st.station++; st.stop = Math.max(st.stop, x.line); }
  if (x.place === 0 && o) st.passed += Math.max(0, before - raceOrder(t, r).indexOf(ship));
  events.push({ name: "move", data: { ship, card: pick.card, mod: mod ?? null, ...at, from, path, finish: x.place > 0 && !!o?.finish, out: x.place < 0, note, fueled: x.fueled, gauge: gauge(t, r, x) } });
}
/** Ships without a choice move by themselves; stops where somebody has to decide, or at the end of the round. */
function advance(s: State, ctx: Ctx, events: Ev[]): void {
  const t = trackOf(s.map), r = s.race;
  while (r.queue.length) {
    const [plain, extra] = turnChoices(s), end = plain.options.find((o) => o.finish);
    if (end) { fly(s, plain.pick, end, events); continue; }
    if (plain.options.length > 1 || extra?.options.length) return;
    fly(s, plain.pick, plain.options[0] ?? null, events);
  }
  if (endRound(t, r, ctx.random)) return endRace(s, ctx, events);
  for (const i of leaders(t, r)) if (r.finished === 0) s.pilots[i].stats.led++;
  events.push({ name: "round", data: { round: r.round } });
  newRound(s);
  if (chosen(s)) open(s, ctx, events);
}
function open(s: State, ctx: Ctx, events: Ev[]): void {
  const picks = s.race.ships.map((x) => x.pick), leader = raceOrder(trackOf(s.map), s.race)[0]; // not always the first to move
  reveal(trackOf(s.map), s.race);
  s.phase = "move";
  // Who uses a Gravity Well on whom, and whether a shield holds: the board shows it before anybody moves.
  const wells = s.race.queue.filter((i) => picks[i]?.mod === "gravity-well").map((ship) => { const target = picks[ship]!.target ?? leader; return { ship, target, held: !s.race.dragged.includes(target) }; });
  s.wells = wells;
  events.push({ name: "reveal", data: { picks, order: [...s.race.queue], dragged: [...s.race.dragged], wells } });
  advance(s, ctx, events);
}
function endRace(s: State, ctx: Ctx, events: Ev[]): void {
  const n = s.pilots.length;
  s.won = s.race.ships.map((x) => pointsFor(x.place, n));
  (s.results ??= []).push(s.won);
  s.race.ships.forEach((x, i) => {
    const p = s.pilots[i];
    p.points += s.won[i];
    p.stats.left += x.hand.length + x.draw.length;
    if (x.place === 1) p.stats.wins++;
    if (x.place > 0) p.stats.gained += Math.max(0, s.grid.indexOf(i) + 1 - x.place);
  });
  s.phase = s.raceNo < s.settings.races ? "result" : "over";
  events.push({ name: "race", data: { places: s.race.ships.map((x) => x.place) } });
  if (s.phase === "result") ctx.setTimer("next", RESULT_MS);
}

/** After a swap: the log tells everybody that a card was swapped, the pilot's phone which one for which. */
function swapped(s: State, ship: number, gave: number[], mod?: Mod) {
  (s.swaps ??= s.pilots.map(() => null))[ship] = { gave, got: s.race.ships[ship].hand.slice(-gave.length), n: (s.swaps?.[ship]?.n ?? 0) + 1 };
  s.past.push({ round: s.race.round, ship, card: 0, ...(mod ? { mod } : {}), note: "swapped" });
  return { state: s, events: [{ name: "swap", data: { ship, mod: mod ?? null } }] };
}

function publicView(s: State, me = -1) {
  const t = trackOf(s.map), r = viewOf(s.race, me), order = raceOrder(t, s.race), moving = s.phase === "move" ? s.race.queue[0] : -1;
  const open = moving >= 0 ? turnChoices(s) : [];
  return {
    phase: s.phase, map: s.map, laps: s.settings.laps, races: s.settings.races, raceNo: s.raceNo, round: s.race.round, grid: s.grid, past: s.past, won: s.won, results: s.results ?? [],
    changeShip: mayChangeShip(s),
    /** The starting conditions, the same all race. */
    start: { cards: s.race.rules.cards, mods: s.settings.mods, thrusters: s.race.rules.thrusters, swap: s.race.rules.swap, replenish: !!s.race.rules.replenish, push: s.pilots.map((_, i) => s.race.push?.[i] ?? 0) },
    moving, targets: moving >= 0 ? open[0].options.map((o) => o.to) : [],
    ships: s.pilots.map((p, i) => {
      const x = s.race.ships[i];
      return {
        seat: p.seat, name: p.name, design: p.design, points: p.points, space: x.space, line: x.line, place: x.place, position: x.place > 0 ? x.place : order.indexOf(i) + 1 ? s.race.finished + order.indexOf(i) + 1 : 0, fueled: x.fueled, gauge: gauge(t, s.race, x),
        cards: x.hand.length + x.draw.length, picked: !!x.pick, card: s.phase === "move" && x.pick ? x.pick.card : null, mods: s.settings.mods !== "off" && !!x.mod, ready: s.fit[i], mod: x.used ? x.mod : null, /** Replenished: the modifier used before the present one. */ lastMod: x.renewed?.from ?? null, push: pushOf(s.race, i), /** Moves before the others in the round to come (Early Ignition). */ first: !!s.race.first?.includes(i),
      };
    }),
    leaders: s.phase === "pick" ? leaders(t, r) : [],
  };
}
export type BoardView = ReturnType<typeof publicView>;
function seatView(s: State, seat: number) {
  const me = s.pilots.findIndex((p) => p.seat === seat), v = publicView(s, me);
  if (me < 0) return { ...v, me, myTurn: false };
  const t = trackOf(s.map), x = s.race.ships[me], fitting = s.phase === "fit" && !s.fit[me], picking = s.phase === "pick" && x.place === 0 && !x.pick, going = v.moving === me;
  return {
    ...v, me, myTurn: picking || going || fitting, picking, going, fitting, fitMode: s.settings.mods,
    hand: x.hand, playable: picking ? choices(t, s.race, me) : [], pick: x.pick, /** How far my card takes me this round, a modifier and others' Gravity Wells included; and whose they are. */
    flies: s.phase === "move" && x.pick ? power(s.race, me, x.pick) : null, pulledBy: s.phase === "move" ? (s.wells ?? []).filter((w) => w.target === me && !w.held).map((w) => s.pilots[w.ship].name) : [], canTakeBack: s.phase === "pick" && !!x.pick && x.pick.card > 0,
    mod: x.mod, used: x.used, renewed: x.renewed ?? null, maySwap: picking && x.maySwap, swapped: s.swaps?.[me] ?? null, usable: picking && !!x.mod && mayUse(t, s.race, me, x.mod),
    turn: going ? turnChoices(s).map((c) => ({ mod: c.pick.mod ?? null, targets: c.options.map((o) => o.to) })) : [],
    // For the AI players: the race as this seat may know it.
    race: { ...viewOf(s.race, me) },
  };
}
export type SeatView = ReturnType<typeof seatView>;

function awards(s: State): GameAward[] {
  const by = (f: (x: Stats) => number) => s.pilots.map((p) => ({ seat: p.seat, score: f(p.stats) }));
  return [
    mostAward({ id: "ace", icon: "🏁", title: "Ace Pilot", blurb: "Won the most races." }, by((x) => x.wins), (v) => count(v, "race")),
    mostAward({ id: "front-runner", icon: "🔦", title: "Front Runner", blurb: "Led after the most rounds." }, by((x) => x.led), (v) => count(v, "round")),
    mostAward({ id: "hunter", icon: "🎯", title: "Hunter", blurb: "Passed the most ships." }, by((x) => x.passed), (v) => count(v, "ship")),
    mostAward({ id: "comeback", icon: "🚀", title: "Comeback", blurb: "Won the most places from the grid to the finish." }, by((x) => x.gained), (v) => count(v, "place")),
    mostAward({ id: "traffic", icon: "🚧", title: "Stuck in Traffic", blurb: "Was blocked most often." }, by((x) => x.blocked), (v) => count(v, "time")),
    leastAward({ id: "free-lane", icon: "🛣️", title: "Free Lane", blurb: "Was blocked least often." }, by((x) => x.blocked), (v) => count(v, "time")),
    mostAward({ id: "full-burn", icon: "🔥", title: "Full Burn", blurb: "Flew the most fives and sixes." }, by((x) => x.high), (v) => count(v, "card")),
    mostAward({ id: "light-touch", icon: "🪶", title: "Light Touch", blurb: "Flew the most ones and twos." }, by((x) => x.low), (v) => count(v, "card")),
    mostAward({ id: "scenic", icon: "🔭", title: "Scenic Route", blurb: "Flew the longest detours." }, by((x) => x.wasted), (v) => count(v, "space")),
    leastAward({ id: "straight", icon: "📏", title: "Straight Line", blurb: "Flew the fewest spaces too many." }, by((x) => x.wasted), (v) => count(v, "space")),
    mostAward({ id: "last-drop", icon: "⛽", title: "Last Drop", blurb: "Refueled the latest." }, by((x) => x.stop), (v) => `lap ${v}`),
    leastAward({ id: "early-bird", icon: "🌅", title: "Early Bird", blurb: "Refueled the earliest." }, by((x) => x.stop || 99), (v) => `lap ${v}`),
    mostAward({ id: "reserves", icon: "🃏", title: "Reserves", blurb: "Had the most cards left." }, by((x) => x.left), (v) => count(v, "card")),
    leastAward({ id: "on-fumes", icon: "💨", title: "On Fumes", blurb: "Had the fewest cards left." }, by((x) => x.left), (v) => count(v, "card")),
    leastAward({ id: "efficient", icon: "⚙️", title: "Efficient", blurb: "Needed the fewest moves." }, by((x) => x.moves), (v) => count(v, "move")),
  ].filter((a): a is GameAward => !!a && a.seats.length > 0);
}

export default defineGame<State>({
  setup(ctx, settings) {
    const zero = (): Stats => ({ blocked: 0, wasted: 0, high: 0, low: 0, led: 0, passed: 0, gained: 0, stop: 0, left: 0, wins: 0, moves: 0, mods: 0, station: 0 });
    const designs = shuffle(SHIPS.map((_, i) => i), ctx.random);
    const s = {
      phase: "grid", raceNo: 1, map: "", grid: [], past: [], won: [], fit: [],
      pilots: ctx.seats.map((x, i) => ({ seat: x.seat, name: x.name, design: designs[i], points: 0, stats: zero() })),
      settings: { map: String(settings.map), direction: String(settings.direction), laps: Number(settings.laps), races: Number(settings.races), mods: String(settings.modifiers) as State["settings"]["mods"], thrusters: !!settings.thrusters, swap: !!settings.blockedSwap, replenish: !!settings.replenish },
    } as unknown as State;
    newRace(s, ctx, []);
    return s;
  },

  onIntent(old, seat, intent, ctx) {
    const me = old.pilots.findIndex((p) => p.seat === seat), p = (intent.payload ?? {}) as Record<string, unknown>;
    if (me < 0) return { reject: "You are not in this race" };
    const s = structuredClone(old), t = trackOf(s.map), x = s.race.ships[me], events: Ev[] = [];
    // Quiet: another ship, until a race's first move; it changes nothing but the look.
    if (intent.name === "ship") {
      if (!mayChangeShip(s)) return { reject: "You choose your ship before the first move" };
      if (!Number.isInteger(p.design) || !SHIPS[p.design as number]) return { reject: "There is no such ship" };
      s.pilots[me].design = p.design as number;
      return { state: s, events };
    }
    if (intent.name === "go") {
      if (s.phase !== "move" || s.race.queue[0] !== me) return { reject: "It is not your ship's turn" };
      // Without a modifier named (from the board): as it was chosen with the card, or, to a space only the modifier reaches, with it.
      const all = turnChoices(s), choice = p.mod === undefined ? all.find((c) => c.options.some((o) => o.to === p.to)) ?? all[0] : all.find((c) => (c.pick.mod ?? null) === p.mod);
      if (!choice) return { reject: "You can't do that now" };
      const o = choice.options.find((c) => c.to === p.to);
      // Staying put is only for a ship that is blocked and saves its modifier.
      if (!o && (p.to !== null || choice.options.length || choice.pick.mod)) return { reject: "Your ship can't go there" };
      fly(s, choice.pick, o ?? null, events);
      advance(s, ctx, events);
      return { state: s, events };
    }
    // Before the race (E-237): take a modifier, or keep the one dealt or give it back once.
    if (intent.name === "fit") {
      if (s.phase !== "fit" || s.fit[me]) return { reject: "Your modifier is settled" };
      if (s.settings.mods === "pick") {
        if (!MODS.includes(p.mod as Mod)) return { reject: "Pick one of the cards" };
        x.mod = p.mod as Mod;
      } else if (p.back === true) x.mod = otherMod(s, me, ctx.random);
      s.fit[me] = true;
      events.push({ name: "fit", data: { ship: me } });
      if (s.fit.every(Boolean)) newRound(s);
      return { state: s, events };
    }
    if (s.phase !== "pick") return { reject: s.phase === "move" ? "Wait until all ships have moved" : "The race is not on" };
    if (x.place !== 0) return { reject: "Your race is over" };
    switch (intent.name) {
      case "pick": {
        if (x.pick) return { reject: "You have chosen already" };
        if (!x.hand.includes(p.card as number)) return { reject: "You don't have that card" };
        if (!choices(t, s.race, me).includes(p.card as number)) return { reject: "The leader may not fly a 6" };
        const mod = p.mod as Mod | undefined;
        if (mod && (MOD_INFO[mod]?.when !== "pick" || !mayUse(t, s.race, me, mod))) return { reject: "You can't use that modifier now" };
        x.pick = { card: p.card as number, ...(mod ? { mod } : {}) };
        events.push({ name: "picked", data: { ship: me } });
        if (chosen(s)) open(s, ctx, events);
        return { state: s, events };
      }
      case "back":
        if (!x.pick || x.pick.card === 0) return { reject: "You have not chosen a card yet" };
        x.pick = null;
        return { state: s, events: [{ name: "back", data: { ship: me } }] };
      case "swap":
        if (x.pick) return { reject: "You have chosen already" };
        if (p.mod === "computer-reset") {
          if (!mayUse(t, s.race, me, p.mod)) return { reject: "You can't use that modifier now" };
          const gave = [...x.hand];
          useNow(s.race, me, p.mod, ctx.random);
          s.pilots[me].stats.mods++;
          return swapped(s, me, gave, p.mod);
        }
        // After being blocked (the house rule).
        if (!x.maySwap || p.mod !== undefined) return { reject: "You can't swap a card now" };
        if (!x.hand.includes(p.card as number)) return { reject: "You don't have that card" };
        swapCard(s.race, me, p.card as number, ctx.random);
        return swapped(s, me, [p.card as number]);
    }
    return { reject: "Unknown move" };
  },

  onTimer(old, id, ctx) {
    const s = structuredClone(old), events: Ev[] = [];
    if (id === "go" && s.phase === "grid") { if (s.fit.every(Boolean)) newRound(s); else s.phase = "fit"; events.push({ name: "start" }); }
    if (id === "next" && s.phase === "result") { s.raceNo++; newRace(s, ctx, events); }
    return { state: s, events };
  },

  onSeatChanged(old, seat) {
    const s = structuredClone(old), p = s.pilots.find((x) => x.seat === seat.seat);
    if (p) p.name = seat.name;
    return { state: s };
  },

  view: (state, seat) => seatView(state, seat),
  boardView: (state) => publicView(state),

  isOver(s) {
    if (s.phase !== "over") return null;
    // (Every ship out with nothing: nobody wins.)
    const best = Math.max(...s.pilots.map((p) => p.points)), winners = best > 0 ? s.pilots.filter((p) => p.points === best).map((p) => p.name) : [], many = s.settings.races > 1;
    const table = s.pilots.map((p, i) => ({ p, place: s.race.ships[i].place })).sort((a, b) => b.p.points - a.p.points);
    return {
      text: !winners.length ? `Nobody wins: every ship dropped out${many ? "" : ` after ${count(s.race.round - 1, "round")}`}.` : many ? `${list(winners)} ${winners.length > 1 ? "win" : "wins"} with ${count(best, "point")} after ${count(s.settings.races, "race")}.` : `${list(winners)} ${winners.length > 1 ? "win" : "wins"} the race after ${count(s.race.round - 1, "round")}.`,
      highlights: { winners, points: best, races: s.settings.races, map: s.map },
      table: { columns: ["Player", "Points", many ? "Wins" : "Place", "Blocked", "Passed"], rows: table.map(({ p, place }) => [p.name, p.points, many ? p.stats.wins : place > 0 ? place : "out", p.stats.blocked, p.stats.passed]) },
      awards: awards(s),
    };
  },

  ai(view, _seat, ctx, opts) {
    const v = view as SeatView;
    if (!v.myTurn || !("race" in v)) return null;
    const t = trackOf(v.map), random = () => ctx.random(), style = (opts as { level?: string })?.level === "easy" ? STYLES.casual : STYLES.steady, race = structuredClone(v.race);
    if (v.fitting) return { name: "fit", payload: v.fitMode === "pick" ? { mod: MODS[Math.floor(random() * MODS.length)] } : { back: v.mod === "brake" && random() < 0.5 } };
    if (v.picking) {
      const card = swapFirst(t, race, v.me), swap = useFirst(t, race, v.me);
      if (card !== null) return { name: "swap", payload: { card } };
      if (swap) return { name: "swap", payload: { mod: swap } };
      const p = choosePick(t, race, v.me, style, random);
      return { name: "pick", payload: { card: p.card, ...(p.mod ? { mod: p.mod } : {}) } };
    }
    race.ships[v.me].pick = v.pick!;
    const { pick, option } = chooseTurn(t, race, v.me, style);
    return { name: "go", payload: { to: option ? option.to : null, ...(pick.mod && pick.mod !== v.pick!.mod ? { mod: pick.mod } : pick.mod ? { mod: pick.mod } : {}) } };
  },
  aiFallback(view) {
    const v = view as SeatView;
    if (!v.myTurn || !("race" in v)) return null;
    if (v.fitting) return { name: "fit", payload: v.fitMode === "pick" ? { mod: "sidestep" } : { back: false } };
    if (v.picking) return { name: "pick", payload: { card: Math.max(...v.playable) } };
    const c = v.turn.find((x) => x.targets.length) ?? v.turn[0];
    return { name: "go", payload: { to: c.targets[0] ?? null, ...(c.mod ? { mod: c.mod } : {}) } };
  },

  describe(step: StepInfo<State>) {
    if (step.kind === "timer") return { text: step.timer === "go" ? "The race begins" : "The next race" };
    if (step.kind !== "intent" || !step.accepted || !step.intent) return null;
    const p = (step.intent.payload ?? {}) as { card?: number; mod?: Mod };
    const mod = p.mod ? ` with ${MOD_INFO[p.mod].name}` : "";
    switch (step.intent.name) {
      case "pick": return { text: `chooses a ${p.card}${mod}` };
      case "back": return { text: "takes the card back" };
      case "swap": return p.mod === "computer-reset" ? { text: "throws the lowest movement card away, puts the others back and draws new ones" } : { text: `puts a ${p.card} back and draws another movement card` };
      case "fit": return { text: p.mod ? `takes ${MOD_INFO[p.mod].name}` : (p as { back?: boolean }).back ? "gives the modifier back and gets another" : "keeps the modifier" };
      case "ship": return { text: `takes the ship ${SHIPS[(p as { design?: number }).design ?? 0]?.name}` };
      case "go": return { text: `moves the ship${mod}` };
    }
    return null;
  },
});
