/**
 * Moves planned and sheets opened as a table opens, for the design pages: each is made by the same
 * picks and taps a player makes, so what they show is what a player would see.
 */
import type { Action } from '#lib/engine/driftwake.js';
import type { Look } from '../look/look.svelte.js';
import { ofType } from '../plan.js';
import type { Planner } from './planner.svelte.js';

export const REHEARSALS = [
	'confirm-contract',
	'confirm-buy',
	'chooser',
	'terms',
	'ship',
	'pile'
] as const;
export type Rehearsal = (typeof REHEARSALS)[number];

export function rehearse(
	r: Rehearsal,
	table: { plan: Planner; look: Look; legal: Action[]; me: number }
): void {
	const { plan, look, legal, me } = table;
	switch (r) {
		case 'confirm-contract': {
			const a = ofType(legal, 'solo')[0];
			return void (a && plan.press(a));
		}
		case 'confirm-buy': {
			const a = ofType(legal, 'buyShipPart')[0];
			return void (a && plan.tapArmory(a.slot));
		}
		case 'chooser': {
			const a = ofType(legal, 'solo')[0];
			return void (a && plan.tapContract(a.slot));
		}
		case 'terms':
			return plan.act({ do: 'compose' });
		case 'ship':
			return void look.openShip(me);
		case 'pile':
			return void look.openPile(me);
	}
}
