/** A seat's figures at a Hedgerow table, from the public view. Pure. */
import type { Mat, MatStat } from '#lib/design/table/mat.js';
import type { SeatStat } from '#lib/design/table/YourCard.svelte';
import type { PublicView } from '#lib/engine/hedgerow.js';

import { HS, painted, signName, type Sign } from './symbols.js';

const NOTE = 'Birds, eggs, stored food, tucked cards and surveys so far. Studies count at the end.';

/** The seat number the Twitcher sits at: after the only player. */
export const HIM = 1;

const stat = (id: Sign, value: number, tip: string, root?: string): MatStat => {
	const pic = painted(id, root);
	return {
		id,
		value,
		label: signName(id, value),
		explain: tip,
		...(pic ? { pic } : { glyph: HS.of[id].glyph })
	};
};

export function matFor(pub: PublicView, seat: number, root?: string, soFar?: number): Mat {
	const p = pub.players[seat];
	const eggs = p.rows.flat().reduce((n, b) => n + b.eggs, 0);
	return {
		seat,
		score: soFar ?? pub.finals[seat]?.total ?? p.points,
		scoreLabel: 'points',
		scoreNote: pub.finals.length ? 'Final points' : NOTE,
		piles: [],
		stats: [
			stat('turn', p.left, 'Turns left this round', root),
			stat('card', p.hand, 'Birds in hand', root),
			stat('egg', eggs, 'Eggs on their birds', root)
		],
		badges: []
	};
}

export const myStats = (pub: PublicView, seat: number): SeatStat[] => {
	const p = pub.players[seat];
	return [
		{
			id: 'turn',
			value: p.left,
			label: `${p.left === 1 ? 'turn' : 'turns'} left`,
			tip: `Round ${pub.round} of 4`,
			glyph: HS.of.turn.glyph
		}
	];
};

/** The Twitcher's: what he has taken. */
export function hisMat(pub: PublicView, root?: string, soFar?: number): Mat {
	const t = pub.twitcher!;
	return {
		seat: HIM,
		score: soFar ?? t.points,
		scoreLabel: 'points',
		scoreNote: 'His surveys, spotted birds, eggs and unseen cards',
		piles: [],
		stats: [
			stat('egg', t.eggs, 'Eggs: a point each', root),
			stat('card', t.unseen, 'Birds he took unseen', root),
			stat('point', t.spotted.length, 'Birds he spotted, at their own points', root)
		],
		badges: []
	};
}
