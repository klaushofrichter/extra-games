// Which AI styles the soak plays (E-059). An AI style that asks a service on the internet (Chess's Stockfish and
// Lichess cloud) is left out unless SOAK_ONLINE=1: hundreds of soak games would lean on free public services, and the
// soak's time would follow theirs (one run took 83 minutes, another was cut off after 58). Online styles are named in
// the option's label as "online", or by their values here.
const ONLINE: Record<string, string[]> = { chess: ["Stockfish (stockfish.online)", "Lichess cloud"] };

export function soakStyles<T extends string | number | undefined>(gameId: string, values: T[], online = process.env.SOAK_ONLINE === "1"): T[] {
  if (online) return values;
  const skip = new Set(ONLINE[gameId] ?? []);
  const kept = values.filter((v) => !skip.has(String(v)));
  return kept.length ? kept : values;
}

// AI styles that think long by design (Skat's strong player, E-057: about 20 s a game with two of them). The soak
// plays them in a few games only, as it does Chess's club levels, with a larger time budget per game.
const SLOW: Record<string, string[]> = { skat: ["strong"] };
// Styles that think longer still (Skat's expert, E-064: about a minute a 12-hand game with one of them; Leeward's, E-317: up to 1.5 s a move): one game per
// player count, beside every other style, with a budget of `budget` times the normal one per game.
const SLOWEST: Record<string, { styles: string[]; budget: number }> = { skat: { styles: ["expert"], budget: 15 }, leeward: { styles: ["expert"], budget: 15 } };

/** The soak's runs for a game's enum AI option: all fast styles for every game, the slow ones for a few, the slowest for one. */
export function soakRuns<T extends string | number | undefined>(gameId: string, values: T[], perConfig: number): { styles: T[]; games: number; slow: boolean; budget?: number }[] {
  const styles = soakStyles(gameId, values);
  const slowest = new Set(SLOWEST[gameId]?.styles ?? []);
  const slow = new Set([...(SLOW[gameId] ?? []), ...slowest]);
  const fast = styles.filter((v) => !slow.has(String(v)));
  if (fast.length === styles.length) return [{ styles, games: perConfig, slow: false }];
  const middle = styles.filter((v) => !slowest.has(String(v)));
  return [
    ...(fast.length ? [{ styles: fast, games: perConfig, slow: false }] : []),
    ...(middle.length > fast.length ? [{ styles: middle, games: Math.max(1, Math.ceil(perConfig / 50)), slow: true }] : []),
    ...(middle.length < styles.length ? [{ styles, games: 1, slow: true, budget: SLOWEST[gameId]!.budget }] : []),
  ];
}
