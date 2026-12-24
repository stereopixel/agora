/**
 * Each player's mat at a Quayside table. Money is secret from the others at this table (R9.1:
 * the UI shows only your own), so their mats show what everyone can work out instead: what they
 * would earn this year. Their tiles are face up and drawn on the mat itself. The one stat is
 * lots: shops show on the board and tiles in hand, so counting them again is noise.
 */
import type { Mat } from '#lib/design/table/mat.js';
import { noun } from '#lib/design/symbols.js';
import { marksShort, type PublicView } from '#lib/engine/quayside.js';
import { heldMoney } from './payout.js';
import { QS, qsPic } from './symbols.js';

/**
 * Seat `seat`'s mat; `me` decides whether its money shows, without what a story has still to pay
 * (`held`).
 */
export function matFor(
	pub: PublicView,
	seat: number,
	me: number,
	held: ReadonlyMap<string, unknown> = new Map()
): Mat {
	const lots = pub.lots.filter((l) => l.owner === seat).length;
	const income = pub.income[seat];
	const mine = seat === me;
	const dealt = pub.phase === 'keeping' && !pub.kept[seat] ? pub.deal : 0;
	return {
		seat,
		score: mine ? marksShort(heldMoney(pub.money[seat], held)) : `+${marksShort(income)}`,
		scoreLabel: mine ? `+${marksShort(income)} a year` : 'a year',
		piles:
			dealt && !mine
				? [{ id: 'deeds', count: dealt, label: 'deeds to choose from', tone: 'alt' }]
				: [],
		stats: [
			{
				id: 'lots',
				label: noun(QS, 'lot', lots),
				value: lots,
				glyph: QS.of.lot.glyph,
				pic: qsPic('lot', seat)
			}
		],
		badges: []
	};
}
