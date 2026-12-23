// The shapes of Orbit Burn's tracks as JSON, for scripts/orbit-burn-track.py, which paints them. A test compares the
// fingerprint of this text with the one the pictures were painted from (assets/tracks/made.json).
//   node scripts/orbit-burn-track-data.ts
import { MAPS, shape } from "../games/orbit-burn/assets/maps.js";

export const trackData = () => JSON.stringify(Object.fromEntries(MAPS.flatMap((m) => [m.id, `${m.id}-ccw`]).map((id) => { const s = shape(id); return [id, { w: s.w, spaces: s.spaces.map((x) => [x.kind, x.d]), walls: s.walls, flags: s.flags, arrows: s.station.arrows }]; })));
if (process.argv[1]?.endsWith("orbit-burn-track-data.ts")) process.stdout.write(trackData());
