/** Turning what a seat's hand just did into the pills its mat shows (`Delta`). */
import type { DeltaPart, DeltaPulse } from './Delta.svelte';

/** What a game says about one part of a change: its colour, glyph or card, and words. */
export type PartLook = Omit<DeltaPart, 'n'>;

/** A seat's change, as the queue holds it: by how much, in what, and when to show it. */
export interface Gain<P extends { n: number }> {
	id: number;
	delta: number;
	parts: P[];
	delay: number;
	hold: number;
}

/** The pulse for `gain`, each part dressed by the game's `look`. */
export function pulseOf<P extends { n: number }>(
	gain: Gain<P> | null | undefined,
	look: (part: P) => PartLook
): DeltaPulse | null {
	if (!gain) return null;
	return { ...gain, parts: gain.parts.map((p) => ({ n: p.n, ...look(p) })) };
}
