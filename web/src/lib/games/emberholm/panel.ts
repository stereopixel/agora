/**
 * Maps Emberholm (plus Ashfleet & Tidewild) mat stat/pile ids to their painted piece/card URLs
 * for `SeatPanel` via `panelOf(mat, undefined, piecePicFor(...))`.
 */
import type { Dev, PublicView } from '#lib/engine/emberholm.js';
import { artRoot } from '#lib/skins/art.js';
import { paint } from './paint.js';

/** Development card kind → painted card art filename. */
export const DEV_ART: Record<Dev, string> = {
	knight: 'knight',
	trailblazers: 'trailblazers',
	harvest: 'harvest',
	corner: 'market',
	relic: 'relic'
};

/** Each Tidewild goal's painted spot (`PaintedTide`), for its tally in the panels. */
const GOAL_PIECE = { weavers: 'loom', kin: 'kin', works: 'works-5', keeps: 'keep' } as const;

export function piecePicFor(
	art: string | undefined,
	pub: PublicView | null | undefined,
	seat: number
): (id: string) => string | undefined {
	const root = artRoot('emberholm', art);
	const goal = pub?.tidewild?.goal?.goal;
	return (id: string) => {
		if (id === 'settlement' || id === 'city' || id === 'road') return paint.piece(root, id, seat);
		if (id === 'cards') return paint.card(root, 'back-resource');
		if (id === 'devs') return paint.card(root, 'back');
		if (id === 'progress') return paint.card(root, 'back-trade');
		// Ashfleet: guard strength as a militia, the tracks as their die faces, Shields as a shield
		if (id === 'guards') return paint.piece(root, 'militia', seat);
		if (id === 'trade' || id === 'politics' || id === 'science')
			return paint.part(root, `event-${id}`);
		if (id === 'shields') return paint.part(root, 'shield');
		// Tidewild: ships as the seat's ship, a goal's tally as its spot
		if (id === 'ships') return paint.piece(root, 'ship', seat);
		if (id === 'goal' && goal) return paint.part(root, GOAL_PIECE[goal]);
		return undefined;
	};
}
