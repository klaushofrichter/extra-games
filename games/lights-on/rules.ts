// Lights On (E-209, E-210): a game of power lines and a secret for 2 to 8 players. The rules are in engine/ (pure
// functions on plain JSON), what fits and what has power in assets/grid.js (shared with the board and the phones), the
// AI players in ai/. This file is the SDK adapter: intents, the pause between rounds, views, the end and the awards.
import { count, defineGame, leastAward, list, mostAward, type GameAward, type StepInfo } from "@game-table/sdk";
import { decide, quick, type AiOptions } from "./ai/agent.ts";
import { district } from "./assets/grid.js";
import { RULES, type State, type Stats } from "./engine/core.ts";
import { onAim, onBack, onFace, onFling, onLay, onNext, onNight, onPick, onPlay, onSeat, onStarter, onStop, onToss, onWatch, onWatchEnd, publicView, seatView, setup, type SeatView } from "./engine/game.ts";

const nameOf = (s: State, seat: unknown) => s.players[String(seat)]?.name ?? "somebody";
const place = (cell: unknown) => district(cell as number)?.name ?? "a street";

function awards(s: State): GameAward[] {
  const by = (f: (x: Stats) => number) => s.order.map((seat) => ({ seat, score: f(s.players[seat].stats) }));
  return [
    mostAward({ id: "lamplighter", icon: "💡", title: "Lamplighter", blurb: "Switched on the most lights." }, by((x) => x.lights), (v) => count(v, "light")),
    mostAward({ id: "line-layer", icon: "🧵", title: "Line Layer", blurb: "Laid the most lines." }, by((x) => x.laid), (v) => count(v, "line")),
    mostAward({ id: "wake-up", icon: "⚡", title: "Wake-up Call", blurb: "Brought the most squares back to life with one line." }, by((x) => (x.surge > 1 ? x.surge : 0)), (v) => count(v, "square")),
    mostAward({ id: "good-neighbour", icon: "🤝", title: "Good Neighbour", blurb: "Repaired the most fuses of others." }, by((x) => x.helped), (v) => count(v, "fuse")),
    mostAward({ id: "electrician", icon: "🔧", title: "Electrician", blurb: "Put in the most new fuses." }, by((x) => x.fixed), (v) => count(v, "fuse")),
    mostAward({ id: "short-circuit", icon: "💥", title: "Short Circuit", blurb: "Blew the most fuses." }, by((x) => x.blown), (v) => count(v, "fuse")),
    mostAward({ id: "lightning-rod", icon: "🌩️", title: "Lightning Rod", blurb: "Had their fuse blown most often." }, by((x) => x.hit), (v) => count(v, "time")),
    mostAward({ id: "sharp-cutter", icon: "✂️", title: "Sharp Cutter", blurb: "Cut the most lines." }, by((x) => x.cut), (v) => count(v, "line")),
    mostAward({ id: "blackout", icon: "🌑", title: "Blackout", blurb: "Put the most squares in the dark." }, by((x) => x.dark), (v) => count(v, "square")),
    mostAward({ id: "dead-end", icon: "🚧", title: "Dead-end Street", blurb: "Laid the most dead ends." }, by((x) => x.dead), (v) => count(v, "dead end")),
    mostAward({ id: "watchful", icon: "🔭", title: "Watchful Eye", blurb: "Looked through the telescope most often." }, by((x) => x.looks), (v) => count(v, "look")),
    mostAward({ id: "clean-desk", icon: "🗑️", title: "Clean Toolbox", blurb: "Threw the most cards away." }, by((x) => x.tossed), (v) => count(v, "card")),
    leastAward({ id: "keeper", icon: "🧰", title: "Nothing Wasted", blurb: "Threw the fewest cards away." }, by((x) => x.tossed), (v) => count(v, "card")),
    mostAward({ id: "local-hero", icon: "🏘️", title: "Local Hero", blurb: "Favourite district as wished most often." }, by((x) => x.fav), (v) => count(v, "round")),
    mostAward({ id: "stargazer", icon: "🌌", title: "Stargazer", blurb: "Won the most rounds in the dark." }, by((x) => x.starWins), (v) => count(v, "round")),
  ].filter((a): a is GameAward => !!a && a.seats.length > 0);
}

export default defineGame<State>({
  setup(ctx, settings) {
    return setup(ctx.seats, settings as Record<string, unknown>, ctx);
  },

  onIntent(state, seat, intent, ctx) {
    const p = intent.payload as Record<string, unknown> | undefined;
    switch (intent.name) {
      // Quiet: a card on its way over the board.
      case "fling": return onFling(state, seat, p);
      case "aim": return onAim(state, seat, p);
      case "back": return onBack(state, seat);
      // Quiet: the night sky, from the board.
      case "night": return onNight(state, p);
      case "watch": return onWatch(state, ctx);
      case "stop": return onStop(state, ctx);
      case "pick": return onPick(state, p);
      case "face": return onFace(state, seat, p, ctx);
      // Moves.
      case "lay": return onLay(state, seat, p, ctx);
      case "play": return onPlay(state, seat, p, ctx);
      case "toss": return onToss(state, seat, p, ctx);
    }
    return { reject: "Unknown move" };
  },

  onTimer(state, id, ctx) {
    return id === "next" ? onNext(state, ctx) : id === "watch" ? onWatchEnd(state, ctx) : onStarter(state, id, ctx);
  },

  onSeatChanged(state, seat, ctx) {
    return onSeat(state, seat, ctx);
  },

  view(state, seat) {
    return seatView(state, seat);
  },

  boardView(state) {
    return publicView(state);
  },

  isOver(state) {
    if (state.phase !== "over" || !state.result) return null;
    const players = state.order.map((x) => state.players[x]);
    const best = Math.max(...players.map((p) => p.points));
    const winners = best > 0 ? players.filter((p) => p.points === best).map((p) => p.name) : [];
    const last = state.result;
    const city = last.crew ? "The city is lit" : "Dawn came over a dark city";
    return {
      text: winners.length ? `${city}. ${list(winners)} ${winners.length > 1 ? "win" : "wins"} with ${count(best, "point")}.` : `${city}, and nobody has a point.`,
      highlights: { winners, points: best, crew: last.crew, lights: last.lights, rounds: state.rounds },
      table: {
        // Over several rounds how often each role came, and how often the favourite was as wished (E-214); without the
        // lines and lights, so that the table fits a phone (the awards tell the most of each).
        columns: ["Player", "Points", ...(state.rounds > 1 ? ["Crew", "Stargazer", "Favourites"] : ["Role", "Favourite", "Lines", "Lights"])],
        rows: players.map((p) => [p.name, p.points, ...(state.rounds > 1 ? [p.stats.crew ?? 0, p.stats.stars ?? 0, p.stats.fav] : [p.role === "stars" ? "Stargazer" : "Crew", place(p.fav), p.stats.laid, p.stats.lights])]),
      },
      awards: awards(state),
    };
  },

  ai(view, _seat, ctx, options) {
    return decide(view as SeatView, () => ctx.random(), options as AiOptions);
  },

  aiFallback(view) {
    return quick(view as SeatView);
  },

  describe(step: StepInfo<State>) {
    if (step.kind === "timer") {
      if (step.timer === "next") return { text: "The next round begins" };
      if (step.timer === "watch") return { text: "Starview ends" };
      const draw = step.after.starter?.draw;
      if (draw && !step.before.starter?.draw) return { text: `${nameOf(step.after, draw.seat)} begins (${draw.random ? "drawn by chance" : "chosen on the board"})` };
      return null;
    }
    if (step.kind !== "intent" || !step.intent || !step.accepted) return null;
    const p = (step.intent.payload ?? {}) as Record<string, unknown>;
    const end = step.after.result && step.after.phase !== "playing" && step.before.phase === "playing" ? (step.after.result.crew ? "; the city is lit" : "; dawn comes") : "";
    const was = step.after.past.at(-1);
    switch (step.intent.name) {
      case "fling": return { text: "brings a card onto the board" };
      case "aim": return { text: "moves the card" };
      case "back": return { text: "takes the card back" };
      case "night": return { text: "sets the sky for this game" };
      case "watch": return { text: "watches the sky" };
      case "stop": return { text: "stops the countdown to the next round" };
      case "pick": return { text: step.after.starter.pick === null ? "leaves it to chance who begins" : `chooses ${nameOf(step.after, step.after.starter.pick)} to begin` };
      case "face": return { text: "takes another portrait" };
      case "toss": return { text: `throws a card away${end}` };
      case "lay": return { text: `lays a ${was?.kind === "dead" ? "dead end" : was?.kind === "tee" ? "T-junction" : was?.kind === "cross" ? "crossing" : was?.kind}${end}` };
      case "play":
        if (was?.a === "blow") return { text: `blows ${nameOf(step.after, p.to)}'s fuse${end}` };
        if (was?.a === "fix") return { text: `puts a new fuse in for ${nameOf(step.after, p.to)}${end}` };
        return { text: `${was?.a === "cut" ? "cuts a line" : `looks at ${place(p.cell)} through the telescope`}${end}` };
    }
    return null;
  },
});

export { RULES };
