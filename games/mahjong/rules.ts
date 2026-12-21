// Mahjong (E-163–E-166, docs/mahjong-plan.md): one game, two modes by the number of players. One player: Mahjong
// solitaire on the board (engine/solo.ts). Four players: the Hong Kong game, hands on the phones (engine/hk.ts). The
// rules are pure functions in engine/; this file is the SDK adapter: seats, intents, timers, views, the end and its
// awards. The AI players are in ai/.
import { count, defineGame, leastAward, list, mostAward, type GameAward, type GameContext, type StepInfo } from "@game-table/sdk";
import { decide, type AiOptions } from "./ai/agent.ts";
import {
  onArrange, onClaim, onRule, syncSlots, onClaimTimer, onDealTimer, onDiscard, onDraw, onHandTimer, onKong, onSelect, onTurnTimer, onWin, publicHk, seatHk, setupHk, deal,
  type HkSettings, type HkState, type Length,
} from "./engine/hk.ts";
import { HINT_MS, HINT_TIMER, LAYOUTS, newDeal, onDeal, onGiveUp, onHint, onHintTimer, onPeek, onPeekMode, onRemove, onReset, onStatus, onUndo, publicSolo, type SoloState } from "./engine/solo.ts";
import { kindName, RANDOM_BACKGROUNDS } from "./engine/tiles.ts";
import { MUSIC_TIMER, onMusic, onMusicTimer } from "./engine/music.ts";

export type State = HkState | SoloState;

const MUSIC_NAMES: Record<string, string> = { forest: "Forest", water: "Water", guzheng: "Zither", bells: "Bells", random: "Random" };

/** The background for a table whose choice is Random (E-182): drawn once, from the game's own random numbers. */
const drawBackground = (ctx: GameContext) => RANDOM_BACKGROUNDS[ctx.randomInt(0, RANDOM_BACKGROUNDS.length - 1)]!;

const num = (v: unknown, d: number) => (Number.isFinite(Number(v)) ? Number(v) : d);

export function hkSettings(settings: Record<string, unknown>): HkSettings {
  const length = (["hand", "east", "two", "full"] as const).includes(settings.length as Length) ? (settings.length as Length) : "east";
  return {
    minFaan: num(settings.minFaan, 1),
    limit: num(settings.limit, 10),
    payment: settings.payment === "discarder" ? "discarder" : "shared",
    claimMs: Math.max(3, Math.min(20, num(settings.claimSeconds, 5))) * 1000,
    turnMs: Math.max(0, num(settings.turnSeconds, 0)) * 1000,
    length,
    autoDraw: settings.autoDraw === true,
    showWaits: settings.showWaits !== false,
    seed: Math.max(1, Math.floor(num(settings.seed, 1))),
  };
}

const nameOf = (s: HkState, seat: number) => s.players[seat]?.name ?? `Seat ${seat}`;
const clock = (ms: number) => {
  const t = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
};

/** Places by score: ties share a place. */
export function ranking(s: HkState): { seat: number; place: number }[] {
  const seats = [...s.order].sort((a, b) => s.players[b]!.score - s.players[a]!.score);
  return seats.map((seat) => ({ seat, place: 1 + seats.filter((x) => s.players[x]!.score > s.players[seat]!.score).length }));
}

function hkAwards(s: HkState): GameAward[] {
  const st = (f: (x: HkState["players"][string]) => number) => s.order.map((seat) => ({ seat, score: f(s.players[seat]!) }));
  const winners = s.order.filter((x) => s.players[x]!.stats.won > 0);
  const out: (GameAward | null)[] = [
    mostAward({ id: "biggest-hand", icon: "🐉", title: "Biggest Hand", blurb: "Won the hand with the most faan." }, st((p) => p.stats.biggest + 1), (v) => count(v - 1, "faan", "faan")),
    mostAward({ id: "most-wins", icon: "🀄", title: "Most Hands Won", blurb: "Called Mahjong most often." }, st((p) => p.stats.won), (v) => count(v, "hand")),
    mostAward({ id: "self-made", icon: "🙌", title: "Self-made", blurb: "Won the most hands on a tile they drew themselves." }, st((p) => p.stats.selfDrawn), (v) => count(v, "hand")),
    winners.length || s.results.some((r) => r.from !== null)
      ? leastAward({ id: "iron-wall", icon: "🧱", title: "Iron Wall", blurb: "Discarded the fewest winning tiles." }, st((p) => p.stats.dealtIn), (v) => count(v, "time"))
      : null,
    mostAward({ id: "generous", icon: "🎁", title: "Generous", blurb: "Discarded the most winning tiles for others." }, st((p) => p.stats.dealtIn), (v) => count(v, "time")),
    mostAward({ id: "flower-garden", icon: "🌸", title: "Flower Garden", blurb: "Collected the most flowers and seasons." }, st((p) => p.stats.bonus), (v) => count(v, "tile")),
    mostAward({ id: "kong-collector", icon: "🧺", title: "Kong Collector", blurb: "Made the most kongs." }, st((p) => p.stats.kongs), (v) => count(v, "kong")),
    mostAward({ id: "thief", icon: "🦊", title: "Thief", blurb: "Robbed a kong to win." }, st((p) => p.stats.robbed), (v) => count(v, "kong")),
    mostAward({ id: "long-reign", icon: "👑", title: "Long Reign", blurb: "Kept the deal the longest by winning as dealer." }, st((p) => p.stats.bestStreak), (v) => count(v, "hand")),
    mostAward({ id: "one-suit", icon: "🎋", title: "One Suit", blurb: "Won with a hand of one suit." }, st((p) => p.stats.oneSuit), (v) => count(v, "hand")),
    mostAward({ id: "limit-hand", icon: "💎", title: "Limit Hand", blurb: "Won a hand at the limit." }, st((p) => p.stats.limits), (v) => count(v, "hand")),
    winners.length
      ? leastAward({ id: "quick-winner", icon: "⚡", title: "Quick Winner", blurb: "Won after drawing the fewest tiles." }, winners.map((seat) => ({ seat, score: s.players[seat]!.stats.quickest })), (v) => count(v, "tile"))
      : null,
    mostAward({ id: "patient", icon: "🐢", title: "Patient", blurb: "Won on the last tile of the wall." }, st((p) => p.stats.lastTile), (v) => count(v, "hand")),
    mostAward({ id: "jackpot", icon: "💰", title: "Jackpot", blurb: "Took the most points in one hand." }, st((p) => p.stats.points), (v) => `${v} points`),
  ];
  return out.filter((a): a is GameAward => !!a && a.seats.length > 0);
}

// The awards and the summary are about the deal that ended: a new deal starts its counts from 0 (E-199).
function soloAwards(s: SoloState): GameAward[] {
  const won = s.over === "won";
  const seats = [s.seat];
  const t = s.firstAt === null ? 0 : s.lastAt - s.firstAt;
  const cleared = s.on.filter((x) => !x).length;
  const peeks = s.peeks ?? 0;
  const all: (GameAward | false)[] = [
    won && { id: "solved", icon: "🏆", title: "Cleared", blurb: "Every tile off the board.", seats, value: `${LAYOUTS[s.layout]!.name} #${s.deal}` },
    won && s.hints === 0 && { id: "no-hint", icon: "🧠", title: "On Your Own", blurb: "Cleared without a hint.", seats },
    // A peek (E-188) costs No Second Thoughts and Purist, and earns Cheater.
    won && s.undos === 0 && s.resets === 0 && !peeks && { id: "no-undo", icon: "🎯", title: "No Second Thoughts", blurb: "Cleared without taking a pair back.", seats },
    won && s.hints === 0 && s.undos === 0 && s.resets === 0 && !peeks && { id: "purist", icon: "💎", title: "Purist", blurb: "No hints, no undo, no reset, no peeks.", seats },
    won && t <= 10 * 60000 && { id: "swift", icon: "⚡", title: "Swift Hands", blurb: "Cleared within ten minutes.", seats, value: clock(t) },
    won && t >= 30 * 60000 && { id: "tea-time", icon: "🍵", title: "Tea Time", blurb: "Took half an hour or more, and got there.", seats, value: clock(t) },
    won && s.layout === "turtle" && { id: "turtle", icon: "🐢", title: "Turtle Tamer", blurb: "Cleared the Turtle.", seats },
    won && s.undos >= 10 && { id: "second-thoughts", icon: "↩️", title: "Second Thoughts", blurb: "Took back ten pairs or more on the way.", seats, value: count(s.undos, "undo") },
    won && s.resets > 0 && { id: "fresh-start", icon: "🔁", title: "Fresh Start", blurb: "Reset the deal, and cleared it.", seats },
    won && s.hints >= 5 && { id: "good-advice", icon: "💡", title: "Good Advice", blurb: "Asked for five hints or more.", seats, value: count(s.hints, "hint") },
    peeks > 0 && { id: "cheater", icon: "🙈", title: "Cheater", blurb: `Peeked under a tile ${peeks === 1 ? "once" : `${peeks} times`}. We saw nothing.`, seats, value: count(peeks, "peek") },
    !won && cleared * 2 >= s.on.length && { id: "so-close", icon: "🥈", title: "Half Way", blurb: "Half the tiles or more were cleared.", seats, value: `${cleared} of ${s.on.length}` },
  ];
  return all.filter((a): a is GameAward => !!a);
}

function soloOver(s: SoloState) {
  const name = LAYOUTS[s.layout]!.name;
  const t = s.firstAt === null ? 0 : s.lastAt - s.firstAt;
  const left = s.on.filter(Boolean).length;
  const peeks = s.peeks ?? 0;
  const text =
    s.over === "won"
      ? peeks
        ? `${s.name} cleared ${name} #${s.deal} in ${clock(t)} with ${count(s.hints, "hint")}, ${count(s.undos, "undo")} and ${count(peeks, "peek")}.`
        : `${s.name} cleared ${name} #${s.deal} in ${clock(t)} with ${count(s.hints, "hint")} and ${count(s.undos, "undo")}.`
      : `${s.name} gave up ${name} #${s.deal} with ${count(left, "tile")} left${peeks ? ` after ${count(peeks, "peek")}` : ""}.`;
  return {
    text,
    highlights: { solved: s.over === "won", deal: s.deal, layout: s.layout, seconds: Math.round(t / 1000), hints: s.hints, undos: s.undos, peeks, left },
    table: { columns: ["Player", "Layout", "Deal", "Tiles cleared", "Hints", "Undos", "Time"], rows: [[s.name, name, s.deal, s.on.length - left, s.hints, s.undos, clock(t)]] },
    awards: soloAwards(s),
  };
}

function hkOver(s: HkState) {
  const rank = ranking(s);
  const best = s.players[rank[0]!.seat]!.score;
  const winners = rank.filter((r) => r.place === 1).map((r) => nameOf(s, r.seat));
  const hands = s.results.length;
  const pts = (n: number) => `${n.toLocaleString("en-US")} ${Math.abs(n) === 1 ? "point" : "points"}`;
  const text = `${list(winners)} ${winners.length > 1 ? "win" : "wins"} with ${pts(best)} after ${count(hands, "hand")}.`;
  return {
    text,
    highlights: { winners, hands, scores: Object.fromEntries(s.order.map((x) => [nameOf(s, x), s.players[x]!.score])), ranking: rank.map((r) => ({ name: nameOf(s, r.seat), place: r.place })) },
    table: {
      columns: ["Player", "Points", "Hands won", "Self-drawn", "Dealt in", "Biggest hand"],
      rows: rank.map(({ seat }) => {
        const p = s.players[seat]!;
        return [p.name, p.score, p.stats.won, p.stats.selfDrawn, p.stats.dealtIn, p.stats.biggest < 0 ? "–" : `${p.stats.biggest} faan`];
      }),
    },
    awards: hkAwards(s),
  };
}

/** After every step of the four-player game, the players' places follow their hands (E-178). */
function slotted<R>(r: R): R {
  const st = (r as { state?: State }).state;
  if (st && st.mode === "hk") syncSlots(st);
  return r;
}

function hkIntent(state: State, seat: number, intent: { name: string; payload?: unknown }, ctx: GameContext) {
    const p = (intent.payload ?? undefined) as Record<string, unknown> | undefined;
    if (state.mode === "solo") {
      if (seat !== state.seat) return { reject: "This is a game for one player" };
      switch (intent.name) {
        case "remove":
          return onRemove(state, p, ctx.now());
        case "undo":
          return onUndo(state, p);
        case "reset":
          return onReset(state, p);
        case "hint": {
          // The halo goes after HINT_MS (E-198); a move before that takes it at once.
          const r = onHint(state, p);
          if ("state" in r && r.state.hint) ctx.setTimer(HINT_TIMER, HINT_MS);
          return r;
        }
        case "giveUp":
          return onGiveUp(state);
        case "deal":
          return onDeal(state, p);
        case "status":
          return onStatus(state, p);
        case "peekMode":
          return onPeekMode(state, p);
        case "peek":
          return onPeek(state, p);
        case "music":
          return onMusic(state, p, ctx);
        case "rule":
          // The board's gear (E-191): the solo game's table choices that change during a game; today the music.
          if (p && typeof p.music === "object") return onMusic(state, p.music as Record<string, unknown>, ctx);
          return { reject: "That is not a choice in Mahjong solitaire" };
      }
      return { reject: "That is not a move in Mahjong solitaire" };
    }
    if (intent.name === "music") return { reject: "The music is for the game alone" };
    if (!state.players[seat]) return { reject: "You have no seat in this game" };
    if (state.phase === "over") return { reject: "The game is over" };
    switch (intent.name) {
      case "draw":
        return onDraw(state, seat, p, ctx);
      case "discard":
        return onDiscard(state, seat, p, ctx);
      case "kong":
        return onKong(state, seat, p, ctx);
      case "win":
        return onWin(state, seat, p, ctx);
      case "claim":
      case "pass":
        return onClaim(state, seat, intent.name, p, ctx);
      case "arrange":
        return onArrange(state, seat, p);
      case "select":
        return onSelect(state, seat, p);
      case "rule":
        return onRule(state, p);
    }
    return { reject: "That is not a move in Mahjong" };
}

export default defineGame<State>({
  setup(ctx: GameContext, settings) {
    const st = { ...(settings as Record<string, unknown>) };
    // No deal number (0, as in simulations): one drawn from the game's own random numbers.
    if (!(Number(st.seed) >= 1)) st.seed = ctx.randomInt(1, 999999);
    if (ctx.seats.length === 1) {
      const x = ctx.seats[0]!;
      const layout = LAYOUTS[String(st.layout)] ? String(st.layout) : "turtle";
      const s = newDeal({ seat: x.seat, name: x.name }, layout, hkSettings(st).seed);
      s.v = 0;
      s.background = drawBackground(ctx);
      return s;
    }
    const s = setupHk(ctx.seats.map((x) => ({ seat: x.seat, name: x.name, kind: x.kind, edge: x.edge ?? "south" })), hkSettings(st));
    deal(s, [], ctx);
    syncSlots(s);
    // (drawn after the first deal, so that deal stays what it was)
    s.background = drawBackground(ctx);
    return s;
  },

  onIntent(state, seat, intent, ctx) {
    return slotted(hkIntent(state, seat, intent, ctx));
  },

  onTimer(state, id, ctx) {
    if (state.mode === "solo") return id === MUSIC_TIMER ? onMusicTimer(state, ctx) : id === HINT_TIMER ? onHintTimer(state) : { state };
    if (id === "claim") return slotted(onClaimTimer(state, ctx));
    if (id === "turn") return slotted(onTurnTimer(state, ctx));
    if (id === "hand") return slotted(onHandTimer(state, ctx));
    // The deal's timer (E-194): the board's and the phones' clock for showing the deal; when it ends the AI players go on.
    if (id === "deal") return onDealTimer(state);
    return { state };
  },

  onSeatChanged(state, seat) {
    const n = structuredClone(state);
    if (n.mode === "solo") {
      if (seat.seat === n.seat) n.name = seat.name;
      return { state: n };
    }
    const p = n.players[seat.seat];
    if (p) (p.name = seat.name), (p.ai = seat.kind === "ai");
    return { state: n };
  },

  view(state, seat) {
    // Solo: the phone shows the background in use when the table's choice is Random (E-191).
    return state.mode === "solo" ? { ...publicSolo(state), background: state.background ?? null, myTurn: !state.over } : seatHk(state, seat);
  },

  boardView(state) {
    // The board shows the drawn background when the table's choice is Random (E-182).
    return { ...(state.mode === "solo" ? publicSolo(state) : publicHk(state)), background: state.background ?? null };
  },

  isOver(state) {
    if (state.mode === "solo") return state.over ? soloOver(state) : null;
    return state.phase === "over" ? hkOver(state) : null;
  },

  ai(view, seat, ctx, options) {
    // While the deal is shown (E-194) the AI players wait, as the people do; its timer brings them back.
    if ((view as { dealing?: boolean }).dealing) return null;
    return decide(view as never, seat, () => ctx.random(), (options ?? {}) as AiOptions);
  },

  aiFallback(view, seat, ctx) {
    if ((view as { dealing?: boolean }).dealing) return null;
    return decide(view as never, seat, () => ctx.random(), { level: "easy" });
  },

  describe(step: StepInfo<State>) {
    const say = (text: string) => ({ text });
    const ev = (n: string) => step.events?.find((e) => e.name === n)?.data as Record<string, number> | undefined;
    if (step.kind === "timer") {
      if (step.timer === "claim") {
        const c = ev("claim"), w = ev("win");
        if (w) return say(`The window closed: Mahjong for ${(step.names as Record<number, string>)?.[w.seat] ?? "a player"}`);
        if (c) return say(`The window closed: a ${(step.events?.find((e) => e.name === "claim")?.data as { type: string }).type} for ${(step.names as Record<number, string>)?.[c.seat] ?? "a player"}`);
        return say("The window closed: nobody claimed the tile");
      }
      if (step.timer === "turn") return say("The time ran out: the table played the turn");
      if (step.timer === "hand") return say("The next hand is dealt");
      if (step.timer === MUSIC_TIMER) return say("Random music moves on to another style");
      return null;
    }
    if (step.kind !== "intent" || !step.intent) return null;
    const p = (step.intent.payload ?? {}) as Record<string, unknown>;
    const tile = (id: unknown) => kindName(Number(id) < 136 ? Number(id) >> 2 : 34 + Number(id) - 136);
    switch (step.intent.name) {
      case "draw":
        return say("Draws a tile");
      case "discard":
        return say(`Discards ${tile(p.tile)}`);
      case "kong":
        return say(`Declares a kong of ${kindName(Number(p.kind))}`);
      case "win":
        return say("Mahjong! (self-drawn)");
      case "claim":
        return say(p.type === undefined || p.type === "any" ? "Pulls the discard toward their seat to claim it" : `Claims for ${p.type === "win" ? "Mahjong" : String(p.type)}`);
      case "pass":
        return say("Declines the discard");
      case "rule": {
        const m = p.music as Record<string, unknown> | undefined;
        if (m && typeof m === "object") return say(Number(m.volume) > 0 ? `Sets the music to ${MUSIC_NAMES[String(m.style)] ?? String(m.style)} at ${Number(m.volume)} of 5` : "Turns the music off");
        return say(`Sets the time to claim a discard to ${Number(p.claimSeconds)} seconds`);
      }
      case "arrange":
        return say("Arranges the hand");
      case "select":
        return say("Picks a tile");
      case "remove":
        return say("Takes a pair");
      case "undo":
        return say("Takes a pair back");
      case "reset":
        return say("Starts the deal again");
      case "hint":
        return say("Asks for a hint");
      case "giveUp":
        return say("Gives up");
      case "deal":
        return say(`Starts deal #${p.n}`);
      case "music":
        return say(Number(p.volume) > 0 ? `Sets the music to ${MUSIC_NAMES[String(p.style)] ?? String(p.style)} at ${Number(p.volume)} of 5` : "Turns the music off");
      case "status":
        return say(p.on === false ? "Hides the status on the board" : p.on === true ? "Shows the status on the board" : "Shows or hides the status on the board");
      case "peekMode":
        return say(p.on === false ? "Turns Peek off" : p.on === true ? "Turns Peek on" : "Turns Peek on or off");
      case "peek":
        return say("Peeks under a tile");
    }
    return null;
  },
});
