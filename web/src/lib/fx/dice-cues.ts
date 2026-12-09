/**
 * What a roll sounds like: one clack each time a die strikes the table, on the frame it strikes
 * (`TOUCHES` in `effects/dice.js`), quieter with each bounce. A die thrown from the right is
 * heard on the right.
 */
import type { Cue } from '../audio/cue.js';
import { TOUCHES } from './effects/dice-timing.js';

/** Each strike's loudness: the first hit, then the bounces dying away. */
export const TOUCH_GAIN = [1, 0.55, 0.32, 0.18] as const;

/** Pan of a die thrown from the left (odd dice come from the right, mirrored). */
const SIDE = 0.3;

export function diceCues(count: number): Cue[] {
	const out: Cue[] = [];
	for (let i = 0; i < count; i++)
		TOUCHES.forEach((at, j) =>
			out.push({
				id: 'dice.clack',
				delay: at,
				gain: TOUCH_GAIN[j] ?? 0.1,
				pan: count > 1 ? (i % 2 ? SIDE : -SIDE) : 0,
				gap: 0
			})
		);
	return out;
}
