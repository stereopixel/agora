/** Your hand as stacks: the same card twice is one card with ×2. Pure. */
import type { Shown } from '#lib/engine/driftwake.js';

export interface Stack {
	face: number | null;
	cards: Shown[];
}

/** Action cards first, in the engine's order, then crew. */
export function stacks(hand: readonly Shown[]): Stack[] {
	const by = new Map<number | null, Shown[]>();
	for (const c of hand) by.set(c.face, [...(by.get(c.face) ?? []), c]);
	return [...by]
		.map(([face, cards]) => ({ face, cards }))
		.sort((a, b) => (a.face ?? 999) - (b.face ?? 999));
}
