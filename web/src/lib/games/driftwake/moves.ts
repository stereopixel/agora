/** The legal moves behind a tap on a contract, a ship part or a crew card. Pure. */
import type { Action } from '#lib/engine/driftwake.js';
import { ofType } from './plan.js';
import type { TapMode } from './table.types.js';

export function slotMoves(legal: Action[], phase: string, slot: number) {
	return [
		...ofType(legal, 'solo')
			.filter((a) => a.slot === slot)
			.map((a) => ({ label: 'Take it alone', action: a as Action })),
		...ofType(legal, 'negotiate')
			.filter((a) => a.slot === slot)
			.map((a) => ({ label: 'Negotiate terms', action: a as Action })),
		...ofType(legal, 'swapContract')
			.filter((a) => a.slot === slot)
			.map((a) => ({
				label: phase === 'stayAtBase' ? 'Replace it (free)' : 'Swap it for 1 Credits',
				action: a as Action
			}))
	];
}

export function armoryMoves(legal: Action[], mode: TapMode | null, slot: number): Action[] {
	return ofType(
		legal,
		mode === 'swapArmory' ? 'swapShipPart' : mode === 'clear' ? 'clear' : 'buyShipPart'
	)
		.filter((a) => a.slot === slot)
		.map((a) => a as Action);
}

export function crewMoves(legal: Action[], mode: TapMode | null, card: number) {
	if (mode === 'clear') return [];
	return mode === 'swapArmory'
		? ofType(legal, 'swapCrew').filter((a) => a.card === card)
		: ofType(legal, 'buyCrew').filter((a) => a.card === card);
}

/** The moves of a contract that the current tap mode asks for (all of them with none on). */
export function modeMoves(legal: Action[], phase: string, mode: TapMode | null, slot: number) {
	const all = slotMoves(legal, phase, slot);
	const type =
		mode === 'solo' || mode === 'negotiate' ? mode : mode === 'swap' ? 'swapContract' : null;
	return type ? all.filter((c) => c.action.type === type) : all;
}

/** The moves a tapped contract offers: the mode's, or all of them if it has none there. */
export function contractChoices(
	legal: Action[],
	phase: string,
	mode: TapMode | null,
	slot: number
) {
	const want = modeMoves(legal, phase, mode, slot);
	return want.length ? want : slotMoves(legal, phase, slot);
}
