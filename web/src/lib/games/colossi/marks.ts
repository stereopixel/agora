/**
 * What the table marks (docs/ui-standard.md, tenet 13): one edge round the hand while any card will
 * do, then an edge round each thing the picked card can do. Pure.
 */
import type { Action, Means, Pay } from '#lib/engine/colossi.js';

export type Deed = 'build' | 'raise' | 'sell';

export interface Way {
	pay: Pay;
	/** Paid for, free by a chain, or a gift of your *master builders*. */
	means: Means;
}

export interface Marks {
	/** Any card of the hand: one edge round them all. */
	hand: boolean;
	deeds: ReadonlySet<Deed>;
	/** Your monument's two sides. */
	sides: boolean;
}

/** Every way `card` can be used for `deed`, the ones worth choosing first (`Offer`). */
export function waysFor(legal: readonly Action[], card: number | null, deed: Deed): Way[] {
	return legal.flatMap((a): Way[] => {
		if (a.type !== deed || a.card !== card) return [];
		if (a.type === 'build') return [{ pay: a.pay, means: a.means }];
		return [{ pay: a.type === 'raise' ? a.pay : { left: 0, right: 0 }, means: 'paid' }];
	});
}

export function marksFor(legal: readonly Action[], card: number | null): Marks {
	const deeds = (['build', 'raise', 'sell'] as const).filter(
		(d) => card !== null && waysFor(legal, card, d).length
	);
	return {
		hand: card === null && legal.some((a) => a.type === 'sell'),
		deeds: new Set(deeds),
		sides: legal.some((a) => a.type === 'side')
	};
}
