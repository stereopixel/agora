/** What the move in hand marks on the board and in your hand. Pure. */
import type { Action } from '#lib/engine/driftwake.js';
import type { Draft } from '../table.types.js';

/** The Dispatch slot the move in hand is about. */
export function pickedSlot(draft: Draft | null): number | null {
	const a = draft?.action;
	return a?.type === 'solo' || a?.type === 'negotiate' || a?.type === 'swapContract'
		? a.slot
		: null;
}

/** The ship part in the Armory it is about. */
export function pickedArmory(draft: Draft | null): number | null {
	const a = draft?.action;
	return a?.type === 'buyShipPart' || a?.type === 'swapShipPart' || a?.type === 'clear'
		? a.slot
		: null;
}

/** The crew card for hire it is about. */
export function pickedCrew(draft: Draft | null): number | null {
	const a = draft?.action;
	return a?.type === 'buyCrew' || a?.type === 'swapCrew' ? a.card : null;
}

/** The hired hand it takes on. */
export function pickedMerc(draft: Draft | null): number | null {
	return draft?.action.type === 'hire' ? draft.action.card : null;
}

/** The card of your hand it plays. */
export function pickedCard(draft: Draft | null): number | null {
	return draft?.action.type === 'play' ? draft.action.card.card : null;
}
