// Types of flyers.js, for the tests.
export type Flyer = "ufo" | "comet" | "pearls" | "sputnik" | "santa";
export const CHANCES: [Flyer, number][];
export const CALLED: Flyer[];
export function calledOn(now?: Date): Flyer[];
export function santaChance(now?: Date): number;
export function nextFlyer(random: number, now?: Date): Flyer | "meteor";
