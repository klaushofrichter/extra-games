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
