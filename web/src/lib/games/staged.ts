/**
 * Moves a player is still deciding on, kept apart from the signed log so a misclick costs
 * nothing. Pure list operations; `staged.svelte.ts` wraps them in state for the tables.
 *
 * Two ways a table uses them:
 * - **Plan, then send**: steps pile up (shops to build, deeds to keep, cards to pass) and one
 *   button turns them into a single action. Sealed choices always work this way: nothing is
 *   sent, so nothing shows, until the player says done.
 * - **Tap, then confirm**: a public turn move is staged alone (`cap` 1, a new tap replaces it)
 *   and drawn as a ghost until confirmed (`prefs.confirmMoves`).
 */

export type Same<T> = (a: T, b: T) => boolean;

/** `list` with `x` added at the end; when full, a cap of 1 replaces, larger caps refuse. */
export function add<T>(list: readonly T[], x: T, cap = Infinity): T[] {
	if (list.length < cap) return [...list, x];
	return cap === 1 ? [x] : [...list];
}

/** `x` removed if it's staged, otherwise added (see `add`). */
export function toggle<T>(
	list: readonly T[],
	x: T,
	same: Same<T> = Object.is,
	cap = Infinity
): T[] {
	return list.some((y) => same(x, y)) ? list.filter((y) => !same(x, y)) : add(list, x, cap);
}

/** Everything but the newest step. */
export function undo<T>(list: readonly T[]): T[] {
	return list.slice(0, -1);
}
