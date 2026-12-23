/**
 * Briarwood's seat panels (`YourCard`, `design/table/panel.ts`): buildings on a track and Dusk
 * draws are left to the tracks and the faction card, which show them with their meaning.
 */
import type { Mat } from '#lib/design/table/mat.js';
import { panelOf } from '#lib/design/table/panel.js';
import { bwPic, type BwSymbol } from '../symbols.js';

/** Shown by the tracks under the numbers, or on the faction card. */
export const ELSEWHERE: ReadonlySet<string> = new Set([
	'mill',
	'workshop',
	'lodge',
	'draws',
	// each on its own board, with what it means
	'unrest',
	'dens',
	'acolytes',
	'gardens',
	'lost',
	'funds',
	'payments',
	'posts',
	'swayed',
	'citadels',
	'markets',
	'tunnels',
	'plots'
]);

/** The painting of a mat's stat, where the art set has it. */
const PIC: Record<string, BwSymbol> = {
	cards: 'card',
	hand: 'card',
	timber: 'timber',
	roosts: 'eyrie',
	unrest: 'unrest',
	gardens: 'garden',
	posts: 'trade',
	plots: 'plot'
};

export function seatPanel(mat: Mat) {
	const panel = panelOf(mat, ELSEWHERE, (id) => PIC[id] && bwPic(PIC[id], mat.seat));
	const one = (label: string) => (label === 'swayed' ? label : label.replace(/s$/, ''));
	return {
		...panel,
		stats: panel.stats.map((s) => (s.value === 1 ? { ...s, label: one(s.label) } : s))
	};
}
