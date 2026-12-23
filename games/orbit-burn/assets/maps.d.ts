import type { TrackMap } from "../engine/track.ts";
export const MAP_W: number;
export const MAP_H: number;
export const MAPS: TrackMap[];
export function countOf(s: { n: number; outer?: number; lanes: number }, lane: number): number;
export function shape(id: string): { id: string; w: number; spaces: { d: string; x: number; y: number; angle: number; kind: string }[]; beds: string[]; walls: string[]; flags: string[]; station: { bed: string; arrows: string[]; sign: { x: number; y: number } } };
export function trackSVG(id: string): string;
export function mapOf(id: string): TrackMap;
export function trackImage(url: string): string;
