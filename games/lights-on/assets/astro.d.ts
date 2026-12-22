// Types of astro.js, for the tests.
export interface Body { ra: number; dec: number; dist: number; lit?: number }
export interface Thing { x: number; y: number; alt: number; kind: "moon" | "planet" | "deep" | "star"; name: string; what: string; far: string; fact: string; size: number; tint: string; known?: boolean; mag?: number; lit?: number; sun?: number }
export interface Figure { name: string; lines: [number, number, number, number][]; x: number; y: number }
export const PLANETS: string[];
export const MIRROR: boolean;
export function daysOf(ms: number): number;
export function bodies(ms: number): Record<string, Body>;
export function horizontal(ra: number, dec: number, ms: number, lat: number, lon: number): { alt: number; az: number };
export function chart(alt: number, az: number, w: number, h: number): { x: number; y: number };
export function skyOf(sky: { at: number; lat: number; lon: number }, w: number, h: number): { things: Thing[]; figures: Figure[] };
export function placeOfZone(zone: string): { lat: number; lon: number } | null;
