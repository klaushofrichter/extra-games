// Copper Pipes' sound levels (E-105): Klaus: "It should not be too loud anyway. But the relative level is most
// important, burst should be highest." Every sound's gain is in board.js (GAINS); each file's own true peak and its
// loudest moment (EBU R128 momentary loudness, max M) were measured with ffmpeg (`ebur128=peak=true`) on 13 Dec 2026.
// The test checks the order those give: the burst loudest by peak and by loudness, everything else at least 4 dB
// below it, and the burst's peak about -12 dBFS after the platform's own gain of 0.5. A changed sound file fails the
// hash check: measure it again and update the table.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const dir = new URL("../games/copper-pipes/assets/sounds/", import.meta.url);
/** Per file: sha-256 (first 16 hex), true peak (dBFS), loudest momentary loudness (LUFS). */
const FILES: Record<string, { sha: string; peak: number; loud: number }> = {
  burst: { sha: "c87fcfc24ea0608c", peak: -5.3, loud: -16.8 },
  end: { sha: "172308b8c3311fb3", peak: -4.7, loud: -15.2 },
  flow: { sha: "93b8007b8d98158e", peak: -6.4, loud: -16.1 },
  place: { sha: "8c5a2f0be81ec651", peak: -2.2, loud: -19.8 },
  rotate: { sha: "e29aeb8292c298da", peak: -1.8, loud: -28.2 },
  seal: { sha: "f4c31a2a39da2f74", peak: -2.0, loud: -18.9 },
  vent: { sha: "902594587a457016", peak: -10.4, loud: -17.8 },
  // A lower small bell synthesised for E-116 (620 Hz with inharmonic partials at 1.19, 2.01, 2.74 and 4.07 times, 1.0 s),
  // measured 15 Dec 2026.
  ping: { sha: "07b3838c31bf3e85", peak: -3.1, loud: -15.4 },
};
/** Which file each use of a sound plays. */
const USES: Record<string, string> = {
  burst: "burst", gaugeBurst: "burst", seal: "seal", end: "end", vent: "vent", steam: "flow", hiss: "flow", place: "place",
  turn: "rotate", chime: "seal", tick: "rotate", plateTap: "rotate", ping: "ping",
};
/** The platform's board kit sends every sound through a gain of 0.5 (board-kit.js, start()). */
const PLATFORM_DB = 20 * Math.log10(0.5);

function gains(): Record<string, number> {
  const src = readFileSync(new URL("../games/copper-pipes/board.js", import.meta.url), "utf8");
  const m = /export const GAINS = (\{[\s\S]*?\});/.exec(src);
  if (!m) throw new Error("no GAINS table in board.js");
  return Function(`return ${m[1]}`)();
}
const db = (g: number) => 20 * Math.log10(g);

describe("Copper Pipes' sound levels (E-105)", () => {
  it("the files are the ones measured", () => {
    for (const [name, f] of Object.entries(FILES)) expect(createHash("sha256").update(readFileSync(new URL(`${name}.mp3`, dir))).digest("hex").slice(0, 16), name).toBe(f.sha);
  });

  it("every sound of the game has a gain in one table, and every use is a known file", () => {
    const g = gains();
    expect(Object.keys(g).sort()).toEqual(Object.keys(USES).sort());
    for (const v of Object.values(g)) expect(v).toBeGreaterThan(0);
    const src = readFileSync(new URL("../games/copper-pipes/board.js", import.meta.url), "utf8");
    // Every cue in board.js takes its volume from the table.
    for (const m of src.matchAll(/cue\(info, "(\w+)"(.*)\)/g)) expect(m[2], m[0]).toMatch(/GAINS\./);
  });

  it("the burst is the loudest, by peak and by loudness; the seal and the end's jingle about 4 to 6 dB below; the rest lower still; nothing harsh", () => {
    const g = gains();
    const peak = (u: string) => FILES[USES[u]].peak + db(g[u]);
    const loud = (u: string) => FILES[USES[u]].loud + db(g[u]);
    const top = Math.max(peak("burst"), peak("gaugeBurst"));
    const topLoud = Math.max(loud("burst"), loud("gaugeBurst"));
    for (const u of Object.keys(USES)) {
      if (u === "burst" || u === "gaugeBurst") continue;
      expect(top - peak(u), `${u}: peak below the burst's`).toBeGreaterThanOrEqual(4);
      expect(topLoud - loud(u), `${u}: loudness below the burst's`).toBeGreaterThanOrEqual(4);
    }
    for (const u of ["seal", "end"]) expect(top - peak(u), `${u}: about 4 to 6 dB below the burst`).toBeLessThanOrEqual(6.5);
    // The burst's peak through the platform's gain: about -12 dBFS.
    expect(top + PLATFORM_DB).toBeGreaterThan(-13.5);
    expect(top + PLATFORM_DB).toBeLessThan(-10.5);
  });
});
