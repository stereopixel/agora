/**
 * When the thrown die is in the air and when it strikes the table (seconds from the throw). Its own
 * module so a sound can follow the die without loading the die's drawing code.
 */
export const LAND = 0.78;
export const FALL = 0.36; // first touch
export const HOPS = [
	[0.36, 0.6, 15],
	[0.6, 0.72, 5],
	[0.72, LAND, 1.5]
];
/** When the die strikes the table, seconds from the throw: its sound clacks on each (`dice-cues.ts`). */
export const TOUCHES = [FALL, HOPS[0][1], HOPS[1][1], LAND];
