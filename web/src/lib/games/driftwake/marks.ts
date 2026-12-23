/**
 * What the table marks with the moving dashes, one rule (docs/ui-standard.md, tenet 13): the cards
 * in hand and ship parts you can use, the hands you can hire, and what you can pay for in the
 * Armory. Picking a contract marks no single one: all eight are open, so one edge runs round
 * them all (`board/Contracts`). Pure.
 */
import type { Action, SeatView } from '#lib/engine/driftwake.js';
import { abilities, ofType } from './plan.js';

export interface Marks {
	/** Cards in hand, by card. */
	hand: ReadonlySet<number>;
	/** Your installed ship parts, by id. */
	parts: ReadonlySet<number>;
	/** Hired hands, by card. */
	hire: ReadonlySet<number>;
	/** Armory slots. */
	slots: ReadonlySet<number>;
	/** Crew for sale, by card. */
	crew: ReadonlySet<number>;
}

export function marksFor(
	players: readonly SeatView[],
	me: number,
	legal: readonly Action[]
): Marks {
	const all = [...legal];
	return {
		hand: new Set(ofType(all, 'play').map((a) => a.card.card)),
		parts: new Set(abilities(all, players[me]?.shipParts ?? []).map((a) => a.shipPart)),
		hire: new Set(ofType(all, 'hire').map((a) => a.card)),
		slots: new Set(ofType(all, 'buyShipPart').map((a) => a.slot)),
		crew: new Set(ofType(all, 'buyCrew').map((a) => a.card))
	};
}
