/**
 * A seat's figures at a Taproom table, from the public view: points so far (every card won or lost
 * is public, T11.2), the Thalers and Beer it has (to spend while it serves, else kept overnight)
 * and its Counter Guests.
 */
import type { SeatStat } from '#lib/design/table/YourCard.svelte';
import type { Mat } from '#lib/design/table/mat.js';
import { pic } from '#lib/design/symbols.js';
import type { PublicView, Worth } from '#lib/engine/taproom.js';
import { TS } from './symbols.js';

export const pointsOf = (w: Worth) => w.nobles + w.guests + w.staff;

/** What a seat has to spend, or keeps. */
export function pools(pub: PublicView, seat: number) {
	const p = pub.players[seat];
	const live = pub.phase === 'serve' && pub.serving === seat;
	return {
		live,
		thalers: live ? p.thalers : p.storedThalers,
		beer: live ? p.beer : p.storedBeer
	};
}

export const worthText = (w: Worth) => `Nobles ${w.nobles}, guests ${w.guests}, staff ${w.staff}`;

export function matFor(pub: PublicView, seat: number): Mat {
	const p = pub.players[seat];
	const has = pools(pub, seat);
	const stat = (id: 'thaler' | 'beer' | 'counter', label: string, value: number) => ({
		id,
		label,
		value,
		pic: pic(TS, id),
		glyph: TS.of[id].glyph
	});
	return {
		seat,
		score: p.score ?? pointsOf(p.worth),
		scoreLabel: p.score === null ? 'points so far' : 'points',
		scoreNote: worthText(p.worth),
		piles: [],
		stats: [
			stat('thaler', has.live ? 'Thalers to spend' : 'Thalers kept', has.thalers),
			stat('beer', has.live ? 'Beer to spend' : 'Beer kept', has.beer),
			stat('counter', 'Counter Guests', p.counterGuests)
		],
		badges: []
	};
}

/** Your own figures; what you keep overnight is said where each is spent. */
export function myStats(pub: PublicView, seat: number): SeatStat[] {
	const has = pools(pub, seat);
	const stat = (id: 'thaler' | 'beer' | 'counter', value: number, tip: string): SeatStat => ({
		id,
		value,
		label: TS.of[id].name[value === 1 ? 0 : 1],
		pic: pic(TS, id),
		glyph: TS.of[id].glyph,
		tip
	});
	return [
		stat('thaler', has.thalers, 'Buys Tavern cards and improves tiles.'),
		stat('beer', has.beer, 'Wins over guests and Nobles.'),
		stat(
			'counter',
			pub.players[seat].counterGuests,
			'Spend one to draw your guests again, or to move 1 space along the Monastery.'
		)
	];
}
