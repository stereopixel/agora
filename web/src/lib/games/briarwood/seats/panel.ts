/**
 * Briarwood's seat panels (M16 `SeatPanel`, `design/table/panel.ts`): buildings on a track and Dusk
 * draws are left to the tracks and the faction card, which show them with their meaning.
 */
import type { Mat } from '#lib/design/table/mat.js';
import { panelOf } from '#lib/design/table/panel.js';
import { ART } from '../px.js';

/** Shown by the tracks under the numbers, or on the faction card. */
export const ELSEWHERE: ReadonlySet<string> = new Set(['mill', 'workshop', 'lodge', 'draws']);

const statPic = (seat: number) => (id: string): string | undefined => {
	if (id === 'cards' || id === 'hand') return ART.href('card-bird');
	if (id === 'timber') return ART.href('timber');
	if (id === 'roosts') return ART.href('roost', seat);
	if (id === 'unrest') return ART.href('unrest', seat);
	if (id === 'gardens') return ART.href('garden', seat);
	if (id === 'posts') return ART.href('trade', seat);
	if (id === 'plots') return ART.href('plot', seat);
	return undefined;
};

export const seatPanel = (mat: Mat) => panelOf(mat, ELSEWHERE, statPic(mat.seat));
