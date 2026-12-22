// Lights On's AI players (E-210). They read only their seat's view, like a person: the public board and what everybody
// did this round, their own role, favourite, hand and what their telescope showed them. The crew lays what brings the
// lights nearest and remembers who made things worse; stargazers do the most harm they can, from the first move: playing it
// safe loses (E-215). `easy` sees less: it slips now and then, suspects nobody, and its stargazers are bold only towards dawn.
import { CELLS, CORNERS, DISTRICTS, district, isLine, maskOf, NEXT, power, sides, turnsOf, type Line } from "../assets/grid.js";
import type { SeatView } from "../engine/game.ts";
import type { Kind } from "../engine/core.ts";

export const LEVEL_NAMES = ["easy", "normal"] as const;
export interface AiOptions { level?: string }
export interface Intent { name: string; payload: Record<string, unknown> }

/** What the crew would rather keep: the first goes last when a card is thrown away. */
const WORTH: Record<Kind, number> = { cross: 6, tee: 5, straight: 4, corner: 4, fix: 3, cut: 2, blow: 2, look: 1, dead: 0 };

/** Empty squares each unlit district still needs, from the live lines' open ends. */
function distances(mask: number[], live: Uint8Array): Record<number, number> {
  const steps = new Uint8Array(CELLS), q: number[] = [];
  for (let c = 0; c < CELLS; c++) {
    if (!live[c] || !mask[c]) continue;
    for (const [j, mine] of NEXT[c]) if (mask[c] & mine && !mask[j] && !district(j) && !steps[j]) (steps[j] = 1), q.push(j);
  }
  for (let h = 0; h < q.length; h++) for (const [j] of NEXT[q[h]]) if (!mask[j] && !district(j) && !steps[j]) (steps[j] = steps[q[h]] + 1), q.push(j);
  const out: Record<number, number> = {};
  for (const d of DISTRICTS) if (!live[d.cell]) out[d.cell] = Math.min(99, ...NEXT[d.cell].map(([j]) => steps[j] || 99));
  return out;
}

/** The faulty district as far as this player can tell, or -1. */
export function guessFaulty(v: SeatView): number {
  if (v.faulty !== null) return v.faulty;
  const seen = Object.entries(v.known).find(([, bad]) => bad);
  if (seen) return Number(seen[0]);
  const good = new Set([...v.proven, ...Object.keys(v.known).map(Number), v.fav]);
  const rest = CORNERS.filter((c) => !good.has(c));
  return rest.length === 1 ? rest[0] : -1;
}

export function decide(v: SeatView, random: () => number, options: AiOptions = {}): Intent | null {
  if (!v.myTurn) return null;
  const easy = options.level === "easy", star = v.role === "stars", faulty = guessFaulty(v);
  const grid = v.grid as (Line | null)[], mask = maskOf(grid);
  /** How well the city stands for this player: every district's lights, less the farther it is from power. */
  const score = (m: number[], live = power(m).live) => {
    const need = distances(m, live);
    let sum = 0;
    for (const d of DISTRICTS) {
      const w = (d.cell === faulty ? 0 : d.lights) + (!star && d.cell === v.fav ? 1 : 0);
      sum += w * (live[d.cell] ? 1 : 0.8 ** (need[d.cell] + 0.6));
    }
    return sum;
  };
  const now = score(mask);
  /** The score with one square changed. */
  const changed = (cell: number, m: number) => {
    const was = mask[cell];
    mask[cell] = m;
    const s = score(mask) - now;
    mask[cell] = was;
    return s;
  };

  const moves: { value: number; intent: Intent }[] = [];
  const mine = (m: Intent) => m.name === "play" && m.payload.to === v.me; // its own fuse
  const add = (value: number, name: string, payload: Record<string, unknown>) => moves.push({ value: easy ? value + (random() - 0.5) * 0.7 : value, intent: { name, payload } });
  const suspect = easy ? {} : suspicion(v, score);
  const dawn = 1 - v.left / v.total;
  const tried = new Set<Kind>();
  for (const c of v.hand) {
    if (tried.has(c.kind)) continue;
    tried.add(c.kind);
    if (isLine(c.kind)) {
      if (v.blown || !c.fits) continue;
      for (const rot of turnsOf(c.kind)) for (const cell of c.fits[rot]) add(changed(cell, sides(c.kind, rot)), "lay", { card: c.id, cell, rot });
    } else if (c.kind === "cut") {
      for (const cell of c.cells) add(changed(cell, 0) - (star ? 0 : 0.15), "play", { card: c.id, cell });
    } else if (c.kind === "fix") {
      if (c.seats.includes(v.me)) add(star ? -2 : 2, "play", { card: c.id, to: v.me });
      else if (!star) for (const to of c.seats) if ((suspect[to] ?? 0) < 0.25) add(0.5, "play", { card: c.id, to });
    } else if (c.kind === "blow") {
      if (star && c.seats.length) add(-0.2 - dawn * 0.6, "play", { card: c.id, to: c.seats[Math.floor(random() * c.seats.length)] });
      else {
        const to = [...c.seats].sort((a, b) => (suspect[b] ?? 0) - (suspect[a] ?? 0))[0];
        if (to !== undefined && (suspect[to] ?? 0) > 0.25) add(0.7, "play", { card: c.id, to });
      }
    } else if (faulty < 0) {
      const look = c.cells.filter((x) => !(x in v.known) && x !== v.fav);
      if (look.length) add(star ? 0 : 0.18, "play", { card: c.id, cell: look[Math.floor(random() * look.length)] });
    }
  }

  let best: Intent | null = null;
  if (star) {
    const bold = easy ? 0.1 + dawn * 1.4 : Infinity;
    best = moves.filter((m) => m.value < 0 && (m.value > -bold || mine(m.intent))).sort((a, b) => a.value - b.value)[0]?.intent ?? null;
  } else {
    const top = moves.sort((a, b) => b.value - a.value)[0];
    if (top && top.value >= 0.02) best = top.intent;
  }
  return best ?? toss(v, star);
}

/** Throw a card away: the crew its least useful one, a stargazer its most useful one. */
function toss(v: SeatView, star: boolean): Intent {
  const c = [...v.hand].sort((a, b) => (WORTH[a.kind] - WORTH[b.kind]) * (star ? -1 : 1) || a.id - b.id)[0];
  return { name: "toss", payload: { card: c.id } };
}

/** Who made things worse for this player this round, from what everybody saw: above 0 is suspicious. */
function suspicion(v: SeatView, score: (m: number[]) => number): Record<number, number> {
  const out: Record<number, number> = {}, m = maskOf(v.grid.map(() => null));
  const bump = (seat: number, by: number) => (out[seat] = Math.max(-0.5, (out[seat] ?? 0) + by));
  let was = score(m);
  for (const p of v.past) {
    if (p.a === "blow" && p.to === v.me) bump(p.seat, 0.3);
    if (p.a !== "lay" && p.a !== "cut") continue;
    m[p.cell!] = p.a === "lay" ? sides(p.kind!, p.rot!) : 0;
    const s = score(m), d = s - was;
    was = s;
    bump(p.seat, d < 0 ? Math.min(0.6, -d) : -Math.min(0.12, d * 0.5));
  }
  return out;
}

/** A quick legal move when an AI player is out of time. */
export function quick(v: SeatView): Intent | null {
  return v.myTurn ? toss(v, false) : null;
}
