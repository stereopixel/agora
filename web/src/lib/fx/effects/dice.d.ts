import type { FxModule } from '../vendor/pixelfx/core/index.js';

export const meta: FxModule['meta'];
export const create: NonNullable<FxModule['create']>;
/** What each face shows: [top (the roll), bottom, front, back, right, left]. */
export function faceValues(value: number, faces: 'd6' | 'root'): number[];
/** The die at time t: where it is, how it is turned, whether it has landed. */
export function pose(
	t: number,
	spin: [number, number, number]
): { x: number; y: number; ax: number; az: number; ay: number; squash: number; landed: boolean };
/** When the die strikes the table, seconds from the throw. */
export const TOUCHES: readonly number[];
