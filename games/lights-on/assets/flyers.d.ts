// Types of flyers.js, for the tests.
export type Flyer = "ufo" | "comet" | "pearls" | "sputnik";
export const CHANCES: [Flyer, number][];
export const CALLED: Flyer[];
export function nextFlyer(random: number): Flyer | "meteor";
