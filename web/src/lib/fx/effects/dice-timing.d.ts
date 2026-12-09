/** Seconds from the throw: the die settles at LAND. */
export const LAND: number;
/** The first strike. */
export const FALL: number;
/** Each bounce: [leaves the table, strikes it again, height]. */
export const HOPS: readonly (readonly [number, number, number])[];
/** When the die strikes the table, seconds from the throw. */
export const TOUCHES: readonly number[];
