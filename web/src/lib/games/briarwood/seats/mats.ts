/** What the players' cards show, cut down from the full mat (`mat.ts`). Pure. */
import type { Mat } from '#lib/design/table/mat.js';
import type { PublicView } from '#lib/engine/briarwood.js';
import { RULES } from '../data.js';
import { matFor } from '../mat.js';
import { glyphOf } from '../symbols.js';

/** A rival's tile: points and cards in hand; their faction's row says the rest. */
export function tileMat(pub: PublicView, seat: number): Mat {
	const m = matFor(pub, seat);
	const n = pub.players[seat].hand;
	return {
		...m,
		scoreLabel: m.scoreLabel ?? (m.goal ? `of ${m.goal}` : undefined),
		piles: [],
		badges: [],
		stats: [
			{
				id: 'hand',
				label: `Cards in hand (they discard down to ${RULES.handLimit} at Dusk)`,
				value: n,
				glyph: glyphOf('card')
			}
		]
	};
}
