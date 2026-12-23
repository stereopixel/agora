/**
 * Where you can act on the board, one rule for both taps and marks (docs/ui-standard.md, "Where
 * you can act is marked"): a lot is `mark`ed when tapping it is the move the table expects now
 * (its dashes march), `tap`pable when it only offers a shortcut (a ring on hover and focus), else
 * nothing. Pure, so the two can't drift.
 */
import type { LotState, Phase } from '#lib/engine/quayside.js';

export type Act = 'mark' | 'tap' | null;

export interface Can {
	phase: Phase | null;
	me: number;
	lots: readonly LotState[];
	/** A move is on its way: nothing is tappable. */
	busy: boolean;
	keeping: { can: boolean; lots: readonly number[] };
	building: {
		can: boolean;
		/** Your empty lots. */
		empty: readonly number[];
		planned: { has(lot: number): boolean };
		/** A tile picked first: only the lots it can go on are marked. */
		tradePick: number | null;
		targets: readonly number[];
	};
	/** The offer you are making, if any: which side the form lists, and who it's to. */
	offer: {
		side: 'give' | 'take';
		to: number | null;
		give: readonly number[];
		take: readonly number[];
	} | null;
}

export function lotAct(lot: number, c: Can): Act {
	if (c.busy || !c.phase) return null;
	const owner = c.lots[lot]?.owner ?? null;
	switch (c.phase) {
		case 'keeping':
			return c.keeping.can && c.keeping.lots.includes(lot) ? 'mark' : null;
		case 'building': {
			const b = c.building;
			if (!b.can || !b.empty.includes(lot)) return null;
			if (b.planned.has(lot)) return 'tap';
			return b.tradePick === null || b.targets.includes(lot) ? 'mark' : 'tap';
		}
		case 'trading': {
			if (owner === null) return null;
			const o = c.offer;
			if (!o) return 'tap';
			if (o.side === 'give') return owner === c.me && !o.give.includes(lot) ? 'mark' : 'tap';
			if (owner === c.me) return 'tap';
			return (o.to === null || o.to === owner) && !o.take.includes(lot) ? 'mark' : 'tap';
		}
		default:
			return null;
	}
}
