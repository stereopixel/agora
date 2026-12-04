/**
 * Picking a number of each good (cards to give, discard or take): the one rule every picker
 * shares, so taking a pick back always works the same way. Pure.
 */
import type { Counts } from '#lib/engine/emberholm.js';

const sum = (c: Counts) => c.reduce((a, b) => a + b, 0);

/**
 * `value` with good `g` changed by `delta`, kept within 0..`max[g]`; a step that would take the
 * total past `cap` does nothing (it never wraps a good back to zero).
 */
export function stepPick(
	value: Counts,
	g: number,
	delta: number,
	max: Counts,
	cap = Infinity
): Counts {
	const next = [...value];
	next[g] = Math.max(0, Math.min(max[g] ?? 0, (next[g] ?? 0) + delta));
	return sum(next) > cap ? value : next;
}

/**
 * A tap on a tile you pick from in place (your hand on a 7): one more, and back to none once all
 * of that good are picked. Past the cap it does nothing.
 */
export function cyclePick(value: Counts, g: number, max: Counts, cap = Infinity): Counts {
	if (canAdd(value, g, max, cap)) return stepPick(value, g, 1, max, cap);
	if ((value[g] ?? 0) === 0) return value;
	const next = [...value];
	next[g] = 0;
	return next;
}

/** Whether one more of `g` can be picked. */
export function canAdd(value: Counts, g: number, max: Counts, cap = Infinity): boolean {
	return (value[g] ?? 0) < (max[g] ?? 0) && sum(value) < cap;
}

/** The goods picked as a list, one entry per card (`[0, 2, 0]` → `[1, 1]`). */
export function pickList(value: Counts): number[] {
	return value.flatMap((n, g) => Array<number>(n).fill(g));
}
