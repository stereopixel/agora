/**
 * Your mat at a Hearts table: your points (fewest wins), what this hand has cost you so far and
 * the cards in hand. The others sit around the trick, where the play goes, so their plates stay
 * on the table itself.
 */
import type { Mat } from '#lib/design/table/mat.js';
import type { PublicView } from '#lib/engine/hearts.js';

export function matFor(pub: PublicView, seat: number): Mat {
	const hand = pub.handPoints[seat];
	return {
		seat,
		score: pub.scores[seat],
		scoreLabel: 'points',
		piles: [],
		stats: [
			{
				id: 'hand',
				label: `${hand} ${hand === 1 ? 'point' : 'points'} taken this hand`,
				value: `+${hand} this hand`,
				icon: 'cards'
			}
		],
		badges: []
	};
}
