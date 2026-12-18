// Nebula Express's AI characters and levels (E-121, E-122): characters are weights on the one evaluator in agent.ts,
// levels say what it computes. The starting values come from the design; E-122 records what simulations moved.

export interface Weights {
  fare: number;
  long: number;
  count: number;
  own: number;
  trait: number;
  credit: number;
  tollPaid: number;
  laneFuture: number;
  hub: number;
  reach: number;
  event: number;
  /** discount per round a passenger still needs (flying soon is worth more) */
  tempo: number;
  recruit: number;
  module: number;
  moduleLike: number;
  modules: string[];
}
export const base: Weights = { fare: 1, long: 0, count: 0, own: 1, trait: 1, credit: 1, tollPaid: 1, laneFuture: 1, hub: 1, reach: 1, event: 1, tempo: 0.75, recruit: 1, module: 1, moduleLike: 1.15, modules: [] };

export const CHARACTERS: Record<string, Weights> = {
  tycoon: { ...base, fare: 1.35, long: 0.0, count: 0, own: 1.0, trait: 0.8, credit: 0.9, tollPaid: 1.0, laneFuture: 1.2, hub: 1.1, reach: 1.0, event: 1.0, tempo: 0.75, modules: ["lounge"] },
  guide: { ...base, fare: 1.0, long: 0.1, count: 0.3, own: 1.0, trait: 1.2, credit: 0.9, tollPaid: 1.0, laneFuture: 1.15, hub: 1.1, reach: 1.0, event: 1.4, tempo: 0.75, modules: ["lounge"] },
  baron: { ...base, fare: 0.95, long: 0.1, count: 0, own: 1.1, trait: 0.9, credit: 1.2, tollPaid: 1.4, laneFuture: 1.0, hub: 1.3, reach: 0.9, event: 0.9, tempo: 0.75, modules: ["pass", "drone"] },
  explorer: { ...base, fare: 1.0, long: 0.3, count: 0, own: 1.0, trait: 1.0, credit: 1.0, tollPaid: 0.9, laneFuture: 1.15, hub: 1.0, reach: 1.5, event: 1.3, tempo: 0.75, modules: ["warp", "shield"] },
  shuttle: { ...base, fare: 1.0, long: 0.0, count: 0.4, own: 1.0, trait: 0.9, credit: 1.0, tollPaid: 1.2, laneFuture: 1.25, hub: 1.0, reach: 0.9, event: 1.0, tempo: 0.7, recruit: 1.1, modules: ["cabin", "sails"] },
};
export const CHARACTER_LABELS: Record<string, string> = { tycoon: "Tycoon", guide: "Tour guide", baron: "Toll baron", explorer: "Explorer", shuttle: "Shuttle" };

export interface Level {
  /** "ready": only passengers ready now count (Easy); "plan": the whole potential */
  planning: "ready" | "plan";
  /** "first": takes the first route offered; "best": the best for its character */
  routes: "first" | "best";
  hub: boolean;
  clash: boolean;
  forecast: boolean;
  rivals: boolean;
  pairs: number;
  noise: number;
  slip: number;
  /** Hard: how many of the best orders it follows one round ahead (0: none), and what the next round counts */
  ahead: number;
  gamma: number;
  /** rounds looked ahead (1 or 2) and, beyond the first, how many orders each round follows */
  depth: number;
  wide: number;
  /** Hard (E-132): next round counts less when fewer than `crowd` free lanes are left per company (0: never) */
  crowd: number;
  /** Easy: how far its character's weights are drawn back to the neutral ones (a careless player has less style) */
  blend: number;
}
export const LEVELS: Record<string, Level> = {
  easy: { planning: "ready", routes: "first", hub: false, clash: false, forecast: false, rivals: false, pairs: 4, noise: 0.25, slip: 0.2, ahead: 0, gamma: 0, depth: 0, wide: 0, crowd: 0, blend: 0.5 },
  normal: { planning: "plan", routes: "best", hub: true, clash: false, forecast: false, rivals: false, pairs: 8, noise: 0, slip: 0, ahead: 0, gamma: 0, depth: 0, wide: 0, crowd: 0, blend: 0 },
  hard: { planning: "plan", routes: "best", hub: true, clash: true, forecast: true, rivals: true, pairs: 10, noise: 0, slip: 0, ahead: 6, gamma: 0.6, depth: 2, wide: 5, crowd: 2, blend: 0 },
};
