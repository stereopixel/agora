/**
 * A seat's mat at a Taproom table, from the public view: where its Monastery marker stands (the
 * points are only counted at the end), the Thalers and Beer it keeps, its Counter Guests and how
 * much of its tavern is flipped. Every number comes from the view.
 */
import type { Glyph, Mat, MatStat } from '#lib/design/table/mat.js';
import type { PublicView } from '#lib/engine/taproom.js';
import { RULES } from './data.js';
import { paint } from './paint.js';

const GLYPHS = {
	thaler: {
		viewBox: '0 0 24 24',
		d: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v10M9 10c0-1 1.3-1.7 3-1.7s3 .7 3 1.7-1.3 1.5-3 1.8-3 .8-3 1.8 1.3 1.7 3 1.7 3-.7 3-1.7'
	},
	beer: {
		viewBox: '0 0 24 24',
		d: 'M6 7h9v13H6zM15 10h3a2 2 0 0 1 0 6h-3M6 7a3 3 0 0 1 4-2 3 3 0 0 1 5 2'
	},
	guest: {
		viewBox: '0 0 24 24',
		d: 'M12 4a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM5 20c0-4 3-7 7-7s7 3 7 7'
	},
	tile: { viewBox: '0 0 24 24', d: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z' }
} satisfies Record<string, Glyph>;

export function matFor(pub: PublicView, seat: number): Mat {
	const p = pub.players[seat];
	// While a seat serves, its pools are what it has to spend; otherwise what it keeps.
	const live = pub.phase === 'serve' && pub.serving === seat;
	const thalers = live ? p.thalers : p.storedThalers;
	const beer = live ? p.beer : p.storedBeer;
	const flipped = p.upgraded.filter(Boolean).length;
	const stats: MatStat[] = [
		{
			id: 'thalers',
			label: live ? 'Thalers to spend' : 'Thalers kept',
			value: thalers,
			pic: paint.chip('thaler'),
			glyph: GLYPHS.thaler,
			explain: 'Pay for Tavern cards and for flipping a tile. A Safe lets you keep more overnight.'
		},
		{
			id: 'beer',
			label: live ? 'Beer to spend' : 'Beer kept',
			value: beer,
			pic: paint.chip('beer'),
			glyph: GLYPHS.beer,
			explain: 'Recruits Guests and Nobles. Beer Storage lets you keep more overnight.'
		},
		{
			id: 'counter',
			label: 'Counter Guests',
			value: p.counterGuests,
			pic: paint.counterGuest(),
			glyph: GLYPHS.guest,
			explain: 'Spend one to restart your draw or to move one space on the Monastery Track.'
		},
		{
			id: 'tiles',
			label: 'Tiles flipped',
			value: flipped,
			max: p.upgraded.length,
			pic: paint.tile('bartender', true) ?? undefined,
			glyph: GLYPHS.tile,
			explain: 'Each flipped tile does more, and brings a Noble.'
		}
	];
	return {
		seat,
		score: p.score ?? p.monastery,
		scoreLabel: p.score === null ? 'on the track' : 'points',
		scoreNote:
			p.score === null
				? `Points are counted after evening ${RULES.turns}: every card in your deck and discard. The number is your Monastery Track space.`
				: undefined,
		piles: [
			{
				id: 'cards',
				count: p.deck + p.discard,
				label: 'cards in deck',
				pic: paint.cardBack(),
				tone: 'back'
			}
		],
		stats,
		badges: []
	};
}
