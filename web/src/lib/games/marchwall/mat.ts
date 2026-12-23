/** A player's card: their points, and the followers they still have at home. Pure. */
import type { Mat } from '#lib/design/table/mat.js';
import type { SeatStat } from '#lib/design/table/YourCard.svelte';
import type { PublicView } from '#lib/engine/marchwall.js';
import { MS } from './symbols.js';
import { FOLLOWERS } from './told.js';

const label = (n: number) => `${n} of ${FOLLOWERS} followers at home`;

export function matFor(pub: PublicView, seat: number, pic: (seat: number) => string): Mat {
	const home = pub.supply[seat];
	return {
		seat,
		score: pub.scores[seat],
		scoreLabel: 'points',
		stats: [{ id: 'followers', label: label(home), value: home, max: FOLLOWERS, pic: pic(seat) }],
		piles: [],
		badges: []
	} as Mat;
}

export function myStats(pub: PublicView, seat: number, pic: string): SeatStat[] {
	const home = pub.supply[seat];
	return [
		{
			id: 'followers',
			value: home,
			label: 'followers home',
			pic,
			glyph: MS.of.follower.glyph,
			warn: home === 0,
			tip: 'A follower comes home when the road, town or priory it is on is finished. One in a field stays to the end.'
		}
	];
}
