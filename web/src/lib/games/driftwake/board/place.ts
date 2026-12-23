/** What the board shows: one scene at a time, the one the turn is about unless you look elsewhere. Pure. */
import type { PublicView } from '#lib/engine/driftwake.js';
import { currentContract } from '../plan.js';

export type Place = 'contracts' | 'mission' | 'armory';

export function placeFor(pub: PublicView): Place {
	if (currentContract(pub) !== null) return 'mission';
	switch (pub.phase) {
		case 'rewards':
		case 'refit':
		case 'buying':
		case 'objectives':
			return 'armory';
		default:
			return 'contracts';
	}
}

export interface Tab {
	id: Place;
	label: string;
	n?: number;
	/** Nothing to show there now. */
	off?: boolean;
}

export function tabs(pub: PublicView): Tab[] {
	return [
		{ id: 'contracts', label: 'Contracts', n: pub.board.filter((x) => x !== null).length },
		{
			id: 'mission',
			label: pub.negotiating !== null && !pub.run ? 'Terms' : 'Mission',
			off: currentContract(pub) === null
		},
		{
			id: 'armory',
			label: 'Armory',
			n: pub.armory.filter((x) => x !== null).length + pub.crewRow.length
		}
	];
}
