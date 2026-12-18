// Nebula Express (E-121, E-122): an original game of passenger liners in a cheerful galaxy, for 2 to 8 players. Every
// round each company chooses one order on its phone at the same time (Build lanes, Fly passengers, Recruit
// passengers, Refit the ship); when the last one locks in (or the time runs out) the board reveals them and carries
// them out in a dispatch order that moves a seat each round. The rules are in engine/ (pure functions on plain JSON);
// this file is the SDK adapter: seats, intents, timers, views, the end and the awards. The AI players are in ai/.
import { count, defineGame, leastAward, list, mostAward, type GameAward, type StepInfo } from "@game-table/sdk";
import { decide, quickOrder, type AiOptions } from "./ai/agent.ts";
import { graphOf, SPECIES } from "./engine/core.ts";
import { clustersServed, onEndingTimer, onLock, onPoint, onRoundTimer, onShow, onHide, onSelect, onStarterTimer, onUnlock, publicView, seatView, setup, startIfAllAi, type SeatView, type State } from "./engine/game.ts";

const nameOf = (s: State, seat: number) => s.companies[seat]?.name ?? `Seat ${seat}`;

function awards(s: State): GameAward[] {
  const seats = s.order;
  const st = (f: (x: State["companies"][number]) => number) => seats.map((seat) => ({ seat, score: f(s.companies[seat]) }));
  const g = graphOf(s.map);
  const busiest = s.traffic.reduce((b, n, i) => (n > s.traffic[b] ? i : b), 0);
  const busyOwner = s.owner[busiest];
  const out: (GameAward | null)[] = [
    mostAward({ id: "tycoon", icon: "💰", title: "Space Tycoon", blurb: "The most Smiles from fares." }, st((c) => c.stats.fares), (v) => `${v} Smiles`),
    mostAward({ id: "toll-baron", icon: "🪙", title: "Toll Baron", blurb: "Earned the most tolls." }, st((c) => c.stats.tollsIn), (v) => `${v}¢`),
    mostAward({ id: "frequent-flyer", icon: "🎫", title: "Frequent Flyer", blurb: "Paid the most tolls on others' lanes." }, st((c) => c.stats.tollsOut), (v) => `${v}¢`),
    mostAward({ id: "long-hauler", icon: "🛸", title: "Long Hauler", blurb: "The longest single trip." }, st((c) => c.stats.longest), (v) => `${v} jumps`),
    mostAward({ id: "grand-tour", icon: "🌌", title: "Grand Tour", blurb: "Served the most clusters." }, st((c) => clustersServed(s, c.seat)), (v) => count(v, "cluster")),
    mostAward({ id: "busy-builder", icon: "🛠️", title: "Busy Builder", blurb: "Claimed the most lanes." }, st((c) => c.stats.lanes), (v) => count(v, "lane")),
    mostAward({ id: "hyperlane-hero", icon: "⚡", title: "Hyperlane Hero", blurb: "Claimed the most hyperlanes." }, st((c) => c.stats.hyper), (v) => count(v, "hyperlane")),
    mostAward({ id: "tour-guide", icon: "📸", title: "Tour Guide", blurb: "The most Smiles from passengers' wishes." }, st((c) => c.stats.traits), (v) => `${v} Smiles`),
    mostAward({ id: "party-planner", icon: "🎉", title: "Party Planner", blurb: "The most passengers to or from a festival." }, st((c) => c.stats.festival), (v) => count(v, "passenger")),
    mostAward({ id: "full-house", icon: "🚀", title: "Full House", blurb: "The most passengers in one flight." }, st((c) => c.stats.fullHouse), (v) => count(v, "passenger")),
    mostAward({ id: "tip-jar", icon: "🫙", title: "Tip Jar", blurb: "Collected the most tips." }, st((c) => c.stats.tips), (v) => `${v}¢`),
    leastAward({ id: "gadgeteer", icon: "🔧", title: "Gadgeteer", blurb: "First to fit three modules." }, st((c) => c.stats.gadgetRound || 999), (v) => `round ${v}`),
    mostAward({ id: "claim-jumper", icon: "🏁", title: "Claim Jumper", blurb: "Won the most lanes others wanted too." }, st((c) => c.stats.clashWon), (v) => count(v, "clash", "clashes")),
    mostAward({ id: "unlucky-dispatch", icon: "🙈", title: "Unlucky Dispatch", blurb: "Lost the most lanes to an earlier company." }, st((c) => c.stats.clashLost), (v) => count(v, "lane")),
    mostAward({ id: "thrifty", icon: "🐷", title: "Thrifty", blurb: "Kept the most credits to the end." }, st((c) => c.credits), (v) => `${v}¢`),
    mostAward({ id: "delivered", icon: "👽", title: "Most Aliens Delivered", blurb: "Flew the most passengers." }, st((c) => c.delivered.length), (v) => count(v, "passenger")),
    mostAward({ id: "homebody", icon: "🏠", title: "Homebody", blurb: "The most trips from or to the home star." }, st((c) => c.stats.home), (v) => count(v, "trip")),
    busyOwner >= 0 && s.traffic[busiest] > 0
      ? { id: "busiest-lane", icon: "🚦", title: "Busiest Lane", blurb: `Owns the lane flown most often (${g.map.stars[g.lanes[busiest][0]].n}–${g.map.stars[g.lanes[busiest][1]].n}).`, seats: [busyOwner], value: count(s.traffic[busiest], "flight") }
      : null,
  ];
  return out.filter((a): a is GameAward => !!a && a.seats.length > 0);
}

export default defineGame<State>({
  setup(ctx, settings) {
    return setup(
      ctx.seats.map((x) => ({ seat: x.seat, name: x.name, kind: x.kind, edge: x.edge })),
      settings as Record<string, unknown>,
      ctx,
    );
  },

  onIntent(state, seat, intent, ctx) {
    const p = intent.payload as Record<string, unknown> | undefined;
    switch (intent.name) {
      case "lock":
        return onLock(state, seat, p, ctx);
      case "unlock":
        return onUnlock(state, seat, p);
      case "select":
        return onSelect(state, seat, p);
      case "point":
        return onPoint(state, seat, p, ctx.now());
      case "show":
        return onShow(state, seat, p, ctx.now());
      case "hide":
        return onHide(state, seat, ctx.now());
    }
    return { reject: "Unknown move" };
  },

  onTimer(state, id, ctx) {
    if (id === "round") return onRoundTimer(state, ctx);
    if (id === "over") return onEndingTimer(state);
    if (id === "start" || id === "go" || /^pick\d+$/.test(id)) return onStarterTimer(state, id, ctx);
    return { state };
  },

  // Another player took over the seat (games-service D-159): the company stays, the name changes. When the last person
  // at the table becomes an AI player while the table chooses who goes first, the game starts at once (E-128).
  onSeatChanged(state, seat, ctx) {
    const c = state.companies[seat.seat];
    if (!c) return { state };
    const n = structuredClone(state);
    n.companies[seat.seat].name = seat.name;
    n.companies[seat.seat].ai = seat.kind === "ai";
    return ctx ? startIfAllAi(n, ctx) : { state: n };
  },

  view(state, seat) {
    return seatView(state, seat);
  },

  boardView(state) {
    return publicView(state);
  },

  isOver(state) {
    if (state.phase !== "over") return null;
    const names = state.winners.map((x) => nameOf(state, x));
    const best = state.companies[state.winners[0]]?.smiles ?? 0;
    const why = state.ending === "lanes" ? " when the last lane was claimed" : state.ending === "passengers" ? " when no passenger was left" : "";
    const text = `${list(names)} ${names.length > 1 ? "win" : "wins"} with ${count(best, "Smile")} after ${count(state.round, "round")}${why}.`;
    return {
      text,
      highlights: { winners: names, smiles: best, rounds: state.round, ending: state.ending },
      table: {
        columns: ["Player", "Smiles", "Delivered", "Lanes", "¢ left", "Modules"],
        rows: state.order.map((x) => {
          const c = state.companies[x];
          return [c.name, c.smiles, c.delivered.length, state.owner.filter((o) => o === x).length, c.credits, c.modules.length];
        }),
      },
      awards: awards(state),
    };
  },

  ai(view, seat, ctx, options) {
    return decide(view as SeatView, seat, () => ctx.random(), options as AiOptions);
  },

  aiFallback(view, seat) {
    return quickOrder(view as SeatView, seat);
  },

  describe(step: StepInfo<State>) {
    const say = (text: string) => ({ text });
    if (step.kind === "timer") {
      if (step.timer === "round") return say("The time ran out: the orders are revealed");
      if (step.timer === "over") return say("The last round has been shown: the final score");
      if (step.timer === "start") return say(`${nameOf(step.after, step.after.firstBeacon)} goes first`);
      if (step.timer?.startsWith("pick")) return say(step.after.starter.pick === null ? "Back to a random pick" : `${nameOf(step.after, step.after.starter.pick)} picked to go first`);
      return null;
    }
    if (step.kind !== "intent" || !step.intent) return null;
    if (step.intent.name === "lock") return say("Locked in");
    if (step.intent.name === "unlock") return say("Changed the order");
    if (step.intent.name === "show") return say("Showed a passenger on the board");
    if (step.intent.name === "hide") return say("Took their passenger off the board");
    if (step.intent.name === "point") {
      const p = step.intent.payload as { to?: number; network?: boolean } | undefined;
      return say(p?.network ? "Showed their network" : p?.to !== undefined ? "Pointed at a trip" : "Pointed at a star");
    }
    return null;
  },
});

export { SPECIES };
