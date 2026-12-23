// The tracks: a map is a loop of sections, each with lanes of spaces. This file turns one into a graph the rules can
// walk: which spaces come next from each space, where the station is and how far it is to the finish line.
// Lane 0 is the inside lane. The finish line is the end of the last section, which is the starting grid.
export interface Section {
  /** Share of the loop when drawn. */
  len: number;
  lanes: number;
  /** Spaces of the inside lane, and how many more the outside lane has. */
  n: number;
  outer?: number;
  kind?: "narrow" | "start";
  /** Walls: between lane b-1 and lane b, from and to as parts of the section. */
  walls?: [b: number, from: number, to: number][];
  /** The station's side lane: it leaves the inside lane after space `from` and comes back on space `to`. */
  station?: { from: number; to: number; spaces: number };
}
export interface TrackMap { id: string; name: string; ships: number; sections: Section[] }

export interface Space {
  section: number;
  lane: number; // -1 in the station
  /** Middle of the space, as a part of the loop. */
  at: number;
  next: number[];
  /** The space straight ahead in the same lane, or -1. */
  ahead: number;
  /** The spaces beside it (Sidestep). */
  beside: number[];
  station: boolean;
  narrow: boolean;
  /** Going on from here crosses the finish line. */
  last: boolean;
  /** Fewest moves until the finish line is crossed, without the station. */
  toLine: number;
}
export interface Track {
  id: string; name: string; ships: number;
  spaces: Space[];
  /** Starting places, pole position first. */
  grid: number[];
  /** Shortest lap, and how much longer it gets through the station. */
  lap: number;
  detour: number;
  /** Where the station's way in and way out are, as parts of the loop. */
  entry: number;
  exit: number;
  /** Fewest moves to the first space of the station (Infinity from behind it within the lap). */
  toStation: number[];
}

export function buildTrack(map: TrackMap): Track {
  const spaces: Space[] = [], total = map.sections.reduce((a, s) => a + s.len, 0);
  const ids: number[][][] = [];
  let pos = 0;
  map.sections.forEach((s, si) => {
    ids.push([]);
    for (let lane = 0; lane < s.lanes; lane++) {
      const c = countOf(s, lane);
      ids[si].push([]);
      for (let j = 0; j < c; j++) {
        ids[si][lane].push(spaces.length);
        spaces.push({ section: si, lane, at: (pos + (s.len * (j + 0.5)) / c) / total, next: [], ahead: -1, beside: [], station: false, narrow: s.lanes === 1, last: si === map.sections.length - 1 && j === c - 1, toLine: 0 });
      }
    }
    pos += s.len;
  });
  const walled = (s: Section, a: number, b: number, at: number) => (s.walls ?? []).some(([w, u, v]) => w === Math.max(a, b) && at >= u && at <= v);
  map.sections.forEach((s, si) => {
    const after = map.sections[(si + 1) % map.sections.length], into = ids[(si + 1) % map.sections.length];
    for (let lane = 0; lane < s.lanes; lane++) {
      const row = ids[si][lane], c = row.length;
      row.forEach((id, j) => {
        const sp = spaces[id];
        if (j < c - 1) {
          sp.ahead = row[j + 1];
          sp.next.push(row[j + 1]);
          for (const other of [lane - 1, lane + 1]) {
            if (other < 0 || other >= s.lanes) continue;
            const end = (j + 1) / c, to = ids[si][other][Math.round(end * ids[si][other].length)];
            if (to !== undefined && !walled(s, lane, other, end)) sp.next.push(to);
          }
        } else {
          // The next section: the lanes that lie in front, or the nearest one.
          const x = lane - (s.lanes - 1) / 2, gap = (l: number) => Math.abs(x - (l - (after.lanes - 1) / 2));
          const all = into.map((_, l) => l), near = Math.min(...all.map(gap)), to = all.filter((l) => gap(l) <= Math.max(1, near));
          sp.next.push(...to.map((l) => into[l][0]));
          sp.ahead = into[all.find((l) => gap(l) === near)!][0];
        }
        for (const other of [lane - 1, lane + 1]) {
          if (other < 0 || other >= s.lanes) continue;
          const mid = (j + 0.5) / c, o = ids[si][other];
          if (!walled(s, lane, other, mid)) sp.beside.push(o[Math.min(o.length - 1, Math.floor(mid * o.length))]);
        }
      });
    }
  });
  let entry = 0, exit = 0, first = -1;
  map.sections.forEach((s, si) => {
    if (!s.station) return;
    const { from, to, spaces: n } = s.station, a = spaces[ids[si][0][from]], b = ids[si][0][to];
    entry = a.at; exit = spaces[b].at; first = spaces.length;
    for (let j = 0; j < n; j++) spaces.push({ section: si, lane: -1, at: entry + ((exit - entry) * (j + 1)) / (n + 1), next: [j < n - 1 ? first + j + 1 : b], ahead: j < n - 1 ? first + j + 1 : b, beside: [], station: true, narrow: true, last: false, toLine: 0 });
    a.next.push(first);
  });
  // Distances, backwards from the line and from the station.
  const back: number[][] = spaces.map(() => []);
  spaces.forEach((s, i) => { if (!s.last) for (const n of s.next) back[n].push(i); });
  const reach = (from: number[], base: number) => {
    const d = spaces.map(() => Infinity);
    from.forEach((i) => (d[i] = base));
    const queue = [...from];
    for (let i = 0; i < queue.length; i++) for (const p of back[queue[i]]) if (d[p] === Infinity) { d[p] = d[queue[i]] + 1; queue.push(p); }
    return d;
  };
  reach(spaces.flatMap((s, i) => (s.last ? [i] : [])), 1).forEach((d, i) => (spaces[i].toLine = d));
  const toStation = reach([first], 0);
  const lap = Math.min(...ids[0].map((row) => spaces[row[0]].toLine)), inLap = Math.min(...ids[0].map((row) => toStation[row[0]])) + spaces[first].toLine;
  const grid: number[] = [], start = ids[ids.length - 1];
  for (let row = 0; row < 2; row++) for (const lane of start) grid.push(lane[lane.length - 1 - row]);
  return { id: map.id, name: map.name, ships: map.ships, spaces, grid, lap, detour: inLap - lap, entry, exit, toStation };
}
export const countOf = (s: Section, lane: number) => s.n + Math.floor(((s.outer ?? 0) * lane) / Math.max(1, s.lanes - 1));

export const MAPS: TrackMap[] = [
  { id: "broken-moon", name: "Broken Moon", ships: 4, sections: [
    { len: 3.2, lanes: 2, n: 3, outer: 1 }, { len: 4, lanes: 2, n: 4, outer: 2 }, { len: 2, lanes: 1, n: 2, kind: "narrow" },
    { len: 3.6, lanes: 3, n: 4, outer: 1, walls: [[1, 0.3, 0.8]] }, { len: 2, lanes: 1, n: 2, kind: "narrow" },
    { len: 5.4, lanes: 2, n: 5, outer: 2, station: { from: 1, to: 4, spaces: 3 } }, { len: 3.2, lanes: 4, n: 3, kind: "start" }] },
  { id: "iron-ring", name: "Iron Ring", ships: 6, sections: [
    { len: 4, lanes: 2, n: 4, outer: 1 }, { len: 4, lanes: 3, n: 4, outer: 2, walls: [[2, 0.2, 0.75]] }, { len: 2, lanes: 1, n: 2, kind: "narrow" },
    { len: 4, lanes: 3, n: 4, outer: 1 }, { len: 2, lanes: 1, n: 2, kind: "narrow" }, { len: 3, lanes: 2, n: 3, outer: 1 },
    { len: 6, lanes: 3, n: 6, outer: 3, station: { from: 2, to: 5, spaces: 3 } }, { len: 3.4, lanes: 4, n: 3, kind: "start" }] },
  { id: "grave-of-titans", name: "Grave of Titans", ships: 8, sections: [
    { len: 4, lanes: 4, n: 4, outer: 1 }, { len: 4, lanes: 3, n: 4, outer: 1 }, { len: 2, lanes: 1, n: 2, kind: "narrow" },
    { len: 5, lanes: 3, n: 5, outer: 2, walls: [[1, 0.25, 0.7]] }, { len: 4, lanes: 4, n: 4, outer: 1 }, { len: 2, lanes: 1, n: 2, kind: "narrow" },
    { len: 5, lanes: 3, n: 5, outer: 2 }, { len: 5, lanes: 3, n: 5, outer: 2, station: { from: 0, to: 4, spaces: 4 } }, { len: 3.6, lanes: 4, n: 3, kind: "start" }] },
];
