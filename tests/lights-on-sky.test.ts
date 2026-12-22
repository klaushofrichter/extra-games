// Lights On's night sky (E-212): planets, the Moon and directions against values computed once with PyEphem (J2000, no
// refraction), the chart's orientation, the data, and Starview in the rules.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { bodies, chart, horizontal, MIRROR, placeOfZone, PLANETS, skyOf } from "../games/lights-on/assets/astro.js";
import { PLACES } from "../games/lights-on/assets/places.js";
import { decide } from "../games/lights-on/ai/agent.ts";
import { type State } from "../games/lights-on/engine/core.ts";
import { loadGame, playOut, replaysExactly } from "./harness.ts";
import { begun as start } from "./lights-on-kit.ts";

const REF: [string, Record<string, number[]>, number][] = [["1999-08-11T11:00", {"Mercury": [121.91, 18.15], "Venus": [151.71, 4.31], "Mars": [223.89, -18.47], "Jupiter": [32.88, 11.8], "Saturn": [45.12, 14.58], "Uranus": [317.35, -17.11], "Neptune": [304.76, -19.32], "Moon": [140.87, 15.82], "Sun": [140.8, 15.33]}, 0.0], ["2012-06-06T01:30", {"Mercury": [86.68, 25.18], "Venus": [74.31, 22.81], "Mars": [168.1, 6.16], "Jupiter": [56.47, 19.07], "Saturn": [202.16, -6.43], "Uranus": [7.45, 2.45], "Neptune": [335.13, -10.96], "Moon": [278.31, -20.34], "Sun": [74.35, 22.66]}, 0.96], ["2020-12-21T18:00", {"Mercury": [271.06, -25.01], "Venus": [245.68, -20.48], "Mars": [20.96, 9.5], "Jupiter": [302.5, -20.57], "Saturn": [302.48, -20.48], "Uranus": [34.49, 13.31], "Neptune": [349.41, -5.73], "Moon": [359.72, -5.83], "Sun": [270.06, -23.44]}, 0.48], ["2026-12-22T20:00", {"Mercury": [264.54, -24.3], "Venus": [222.82, -13.07], "Mars": [160.79, 11.32], "Jupiter": [149.03, 13.53], "Saturn": [8.04, 0.75], "Uranus": [60.17, 20.46], "Neptune": [1.71, -0.77], "Moon": [71.03, 27.08], "Sun": [270.66, -23.43]}, 0.98], ["2033-03-30T06:00", {"Mercury": [343.95, -8.77], "Venus": [352.05, 4.51], "Mars": [266.15, -23.31], "Jupiter": [328.97, -13.36], "Saturn": [90.54, 22.73], "Uranus": [87.16, 23.63], "Neptune": [16.07, 5.16], "Moon": [1.51, 2.48], "Sun": [8.63, 3.72]}, 0.0], ["2045-07-15T03:00", {"Mercury": [131.33, 14.5], "Venus": [145.81, 15.43], "Mars": [94.0, 24.0], "Jupiter": [343.25, -8.42], "Saturn": [243.39, -19.29], "Uranus": [147.01, 14.03], "Neptune": [44.18, 14.99], "Moon": [124.86, 21.43], "Sun": [114.22, 21.57]}, 0.01]];
/** Height and direction at Greenwich. */
const SEEN: [string, Record<string, number[]>][] = [["2026-12-22T20:00", {"Sirius": [-1.3, 115.7], "Vega": [18.0, 310.5], "Polaris": [52.1, 0.3], "Capella": [58.3, 80.5], "Arcturus": [-19.4, 357.2], "Moon": [50.7, 113.5], "Saturn": [35.8, 208.8], "Jupiter": [-5.9, 59.7]}], ["2026-06-21T02:00", {"Sirius": [-52.5, 28.6], "Vega": [71.2, 235.3], "Polaris": [51.3, 1.0], "Capella": [13.3, 27.1], "Arcturus": [17.8, 278.4], "Moon": [-21.9, 304.1], "Saturn": [12.3, 100.5], "Jupiter": [-17.5, 359.1]}]];
const STAR: Record<string, [number, number]> = { Sirius: [101.29, -16.72], Vega: [279.23, 38.78], Polaris: [37.95, 89.26], Capella: [79.17, 46.0], Arcturus: [213.92, 19.18] };
const rad = Math.PI / 180;
const apart = (a: number, b: number, c: number, d: number) => Math.acos(Math.min(1, Math.sin(b * rad) * Math.sin(d * rad) + Math.cos(b * rad) * Math.cos(d * rad) * Math.cos((a - c) * rad))) / rad;
const ms = (t: string) => Date.parse(`${t}:00Z`);
const GREENWICH = { lat: 51.4779, lon: 0 };

describe("the sky's places", () => {
  it("puts planets, Moon and Sun within half a degree of the ephemeris, the Moon's phase within 3 %", () => {
    for (const [t, want, lit] of REF) {
      const b = bodies(ms(t));
      // The Moon is seen from the Earth's middle here and there.
      for (const [name, [ra, dec]] of Object.entries(want)) expect(apart(b[name].ra, b[name].dec, ra, dec), `${name} ${t}`).toBeLessThan(0.5);
      expect(Math.abs(b.Moon.lit! - lit)).toBeLessThan(0.03);
    }
  });
  it("knows how high and in which direction they stand", () => {
    for (const [t, want] of SEEN)
      for (const [name, [alt, az]] of Object.entries(want)) {
        const p = STAR[name] ? { ra: STAR[name][0], dec: STAR[name][1] } : bodies(ms(t))[name], h = horizontal(p.ra, p.dec, ms(t), GREENWICH.lat, GREENWICH.lon);
        expect(apart(h.az, h.alt, az, alt), `${name} ${t}: ${h.alt} ${h.az}`).toBeLessThan(name === "Moon" ? 1.3 : 0.4); // the Moon is near: a place on the ground shifts it by up to a degree
      }
  });
});

describe("the chart", () => {
  it("has north up and east at the left, as one sees the sky lying on one's back", () => {
    expect(MIRROR).toBe(false);
    const c = (alt: number, az: number) => chart(alt, az, 1320, 840), r = (p: { x: number; y: number }) => [Math.round(p.x), Math.round(p.y)];
    expect(r(c(90, 0))).toEqual([660, 420]);
    expect(r(c(0, 0))).toEqual([660, 0]);
    expect(r(c(0, 90))).toEqual([0, 420]);
    expect(r(c(0, 180))).toEqual([660, 840]);
    expect(r(c(0, 270))).toEqual([1320, 420]);
    for (let az = 0; az < 360; az += 7) {
      let last = -1;
      for (let alt = 90; alt >= 0; alt -= 3) {
        const p = c(alt, az), d = Math.hypot(p.x - 660, p.y - 420);
        expect(d).toBeGreaterThan(last);
        last = d;
        expect(p.x >= -0.01 && p.x <= 1320.01 && p.y >= -0.01 && p.y <= 840.01).toBe(true);
      }
    }
  });
  it("shows a limited number of things, every planet that is up, and never the Sun", () => {
    for (const [t] of REF) for (const [lat, lon] of [[51.5, 0], [-33.9, 151.2], [0, 0], [90, 0], [-90, 0]]) {
      const at = ms(t), s = skyOf({ at, lat, lon }, 1320, 840), b = bodies(at);
      expect(s.things.length).toBeGreaterThan(90);
      expect(s.things.length).toBeLessThan(330);
      const up = PLANETS.filter((p) => horizontal(b[p].ra, b[p].dec, at, lat, lon).alt > 0);
      expect(s.things.filter((x) => x.kind === "planet").map((x) => x.name)).toEqual(up);
      expect(s.things.some((x) => x.name === "Sun")).toBe(false);
      expect(s.figures.length).toBeGreaterThan(8);
      for (const x of s.things) expect(Number.isFinite(x.x + x.y) && !!x.name && !!x.tint, x.name).toBe(true);
    }
  });
});

describe("the places", () => {
  it("finds a time zone's place, older names too, and nothing for a zone without one", () => {
    expect(placeOfZone("Europe/London")).toEqual({ lat: 52, lon: 0 });
    expect(placeOfZone("Asia/Calcutta")).toEqual(placeOfZone("Asia/Kolkata"));
    expect(placeOfZone("America/Argentina/Buenos_Aires")!.lat).toBe(-35);
    for (const z of ["UTC", "Etc/GMT+3", "", "Mars/Base", undefined as any]) expect(placeOfZone(z)).toBeNull();
  });
  it("offers the same cities in the settings as the game knows", () => {
    const m = JSON.parse(readFileSync(new URL("../games/lights-on/manifest.json", import.meta.url), "utf8")), s = m.settings.find((x: any) => x.key === "skyPlace");
    expect(s.values).toEqual(["zone", "manual", ...Object.keys(PLACES)]);
    expect(Object.keys(s.labels)).toEqual(s.values);
  });
});

describe("Starview in the rules", async () => {
  const game = await loadGame("lights-on");
  const S = (rt: any) => rt.state as State;
  it("takes the moment and the time zone's place from the board, once", () => {
    const { rt } = start(game, 2), at = Date.UTC(2026, 11, 22, 20, 0, 30);
    expect(rt.boardView()).toMatchObject({ sky: { at: null, lat: 51.5, lon: 0, watch: false } });
    for (const bad of [{}, { at: "x" }, { at: -1e15 }, { at: Infinity }]) expect(rt.submit(0, { name: "night", payload: bad }, "board" as any).ok).toBe(false);
    expect(rt.submit(0, { name: "night", payload: { at, lat: 35.68, lon: 139.7 } }, "board" as any).ok).toBe(true);
    expect(S(rt).sky).toMatchObject({ at: Date.UTC(2026, 11, 22, 20, 1), lat: 35.7, lon: 139.7 });
    expect(rt.submit(0, { name: "night", payload: { at } }, "board" as any).ok).toBe(false);
  });
  it("uses the setting's city or latitude and longitude, whatever the board's time zone", () => {
    for (const [settings, want] of [[{ skyPlace: "sydney" }, { lat: -33.9, lon: 151.2 }], [{ skyPlace: "manual", skyLat: -12.34, skyLon: 170 }, { lat: -12.3, lon: 170 }]] as const) {
      const { rt } = start(game, 2, settings);
      rt.submit(0, { name: "night", payload: { at: Date.UTC(2030, 0, 1), lat: 1, lon: 1 } }, "board" as any);
      expect(S(rt).sky).toMatchObject(want);
    }
  });
  it("holds the game: no move, no card on its way, no AI move; it ends by itself and with the round's play going on", () => {
    const { rt, clock } = start(game, 3), turn = S(rt).turn, card = S(rt).players[turn].hand[0];
    expect(rt.submit(turn, { name: "fling", payload: { card } }, "human").ok).toBe(true);
    expect(rt.submit(0, { name: "watch", payload: {} }, "board" as any).ok).toBe(true);
    expect(S(rt)).toMatchObject({ held: null, sky: { watch: true } });
    for (const name of ["fling", "toss", "lay", "play"]) expect(rt.submit(turn, { name, payload: { card } }, "human")).toMatchObject({ ok: false, reason: expect.stringContaining("Starview") });
    const v = rt.view(turn) as any;
    expect(v.myTurn).toBe(false);
    expect(decide(v, () => 0.5)).toBeNull();
    expect(rt.submit(1, { name: "watch", payload: {} }, "board" as any).ok).toBe(true); // a touch keeps it up
    clock.advance();
    expect(S(rt).sky.watch).toBe(false);
    expect(decide(rt.view(turn) as any, () => 0.5)).toBeTruthy();
    expect(rt.submit(turn, { name: "toss", payload: { card } }, "human").ok).toBe(true);
    expect(rt.log.filter((r: any) => r.t === "intent" && ["night", "watch"].includes(r.intent.name)).every((r: any) => r.quiet)).toBe(true);
    playOut(rt, clock, (x) => decide(x, () => 0.5));
    expect(rt.submit(0, { name: "watch", payload: {} }, "board" as any).ok).toBe(false);
    expect(replaysExactly(game, rt)).toBe(true);
  });
});
