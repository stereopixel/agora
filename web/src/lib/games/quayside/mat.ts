/**
 * Each player's mat at a Quayside table. Money is secret from the others at this table (R9.1:
 * the UI shows only your own), so their mats show what everyone can work out instead: what they
 * would earn this year. Their tiles are face up and drawn on the mat itself.
 */
import type { Glyph, Mat } from '#lib/design/table/mat.js';
import { marksShort, type PublicView } from '#lib/engine/quayside.js';
import { ART } from './px.js';

/** A lot: a square in the seat's colour. */
export const LOT: Glyph = { d: 'M4 4h16v16H4z', viewBox: '0 0 24 24', fill: true };
/** A shop: a shopfront in the seat's colour. */
export const SHOP: Glyph = {
	d: 'M3 10 5 4h14l2 6zM5 10v10h14V10M10 20v-5h4v5',
	viewBox: '0 0 24 24'
};

/** Seat `seat`'s mat; `me` decides whether its money shows. */
export function matFor(pub: PublicView, seat: number, me: number): Mat {
	const lots = pub.lots.filter((l) => l.owner === seat).length;
	const income = pub.income[seat];
	const mine = seat === me;
	const dealt = pub.phase === 'keeping' && !pub.kept[seat] ? pub.deal : 0;
	return {
		seat,
		score: mine ? marksShort(pub.money[seat]) : `+${marksShort(income)}`,
		scoreLabel: mine ? `+${marksShort(income)} a year` : 'a year',
		piles: dealt ? [{ id: 'deeds', count: dealt, label: 'deeds to choose from', tone: 'alt' }] : [],
		stats: [
			{
				id: 'lots',
				label: `${lots} ${lots === 1 ? 'lot' : 'lots'}`,
				value: lots,
				glyph: LOT,
				pic: ART.href('stake', seat)
			},
			{
				id: 'shops',
				label: `${pub.shops[seat]} ${pub.shops[seat] === 1 ? 'shop' : 'shops'}`,
				value: pub.shops[seat],
				glyph: SHOP,
				pic: ART.href('tile-bakery', seat)
			},
			{
				id: 'tiles',
				label: `${pub.tiles[seat].length} tiles in hand`,
				value: pub.tiles[seat].length,
				icon: 'cards'
			}
		],
		badges: []
	};
}
