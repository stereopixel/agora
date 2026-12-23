/**
 * Moves planned and sheets opened as a table opens, for the design pages: each is made by the same
 * taps a player makes, so what they show is what a player would see.
 */
import type { Action } from '#lib/engine/driftwake.js';
import type { Look } from '../look/look.svelte.js';
import { ofType } from '../plan.js';
import type { Planner } from './planner.svelte.js';

export const REHEARSALS = [
	'pick-contract',
	'pick-part',
	'confirm',
	'terms',
	'ship',
	'pile'
] as const;
export type Rehearsal = (typeof REHEARSALS)[number];

export function rehearse(
	r: Rehearsal,
	{ plan, look, legal, me }: { plan: Planner; look: Look; legal: Action[]; me: number }
): void {
	switch (r) {
		case 'pick-contract': {
			const a = ofType(legal, 'solo')[0];
			return void (a && plan.tap({ kind: 'contract', slot: a.slot }));
		}
		case 'pick-part': {
			const a = ofType(legal, 'buyShipPart')[0];
			return void (a && plan.tap({ kind: 'part', slot: a.slot }));
		}
		case 'confirm': {
			const a = ofType(legal, 'stayAtBase')[0];
			return void (a && plan.press(a));
		}
		case 'terms':
			plan.terms.add(me === 0 ? 1 : 0, 'credits', 1);
			return plan.terms.add(me === 0 ? 1 : 0, 'dice', 1);
		case 'ship':
			return void look.openShip(me);
		case 'pile':
			return void look.openPile(me);
	}
}
