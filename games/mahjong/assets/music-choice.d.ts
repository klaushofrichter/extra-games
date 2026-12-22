// Types of music-choice.js, for the rules.
export const STYLES: { id: string; name: string; text: string }[];
export const RANDOM: "random";
export const MUSIC_CHOICES: string[];
export const CHOICE_NAMES: Record<string, string>;
export const MAX_VOLUME: number;
export const DEFAULT_MUSIC: { style: string; volume: number };
export const RANDOM_EVERY: number;
export function hash(text: string): number;
export function pickStyle(choice: string, deal: number, period?: number): string;
