/** Tiles any faction may get: an available dominance card, and the cards kept in front of you. Pure. */
import type { ActionItem } from '#lib/design/ActionBar.svelte';
import { cardOf, isWanderer } from '../data.js';
import { ofType } from '../plan.js';
import type { Kit } from './kit.js';

export function cardTiles(k: Kit): ActionItem[] {
	const { pub, legal, me } = k;
	const out: ActionItem[] = [];
	if (pub.available.length)
		out.push(
			k.mode_(
				'dominance',
				'Take dominance',
				'card of its suit',
				ofType(legal, 'takeDominance').length > 0,
				'Needs a card of its suit',
				'trophy'
			)
		);
	const kept = new Set(
		(pub.players[me]?.area ?? []).flatMap((c) => {
			const d = c.face !== null ? cardOf(c.face) : undefined;
			return d?.kind.type === 'persistent' ? [d.kind.effect] : [];
		})
	);
	const enemy =
		(pub.players.findIndex((_, s) => s !== me) + pub.players.length) % pub.players.length;
	if (kept.has('rabbitExchange')) {
		const offers = ofType(legal, 'exchange');
		out.push(
			k.direct(
				'exchange',
				'Exchange',
				'start of Dawn',
				offers.find((x) => x.target === enemy) ?? offers[0],
				'Not now',
				'spark',
				'any'
			)
		);
	}
	if (kept.has('grandClaim'))
		out.push(
			k.direct(
				'grandClaim',
				'Grand Claim',
				'in Dawn',
				ofType(legal, 'grandClaim')[0],
				'Not now',
				'spark',
				'any'
			)
		);
	if (kept.has('highwayRobbery'))
		out.push(k.direct('rob', 'Rob', 'in Dawn', ofType(legal, 'rob')[0], 'Not now', 'spark', 'any'));
	if (kept.has('warBurrow'))
		out.push(
			k.mode_(
				'warBurrow',
				'War Burrow',
				'start of Day',
				ofType(legal, 'warBurrow').length > 0,
				'Not now',
				'spark',
				'any'
			)
		);
	if (kept.has('titheReeve'))
		out.push(
			k.mode_(
				'tithe',
				'Tithe',
				'a warrior · draw',
				ofType(legal, 'tithe').length > 0,
				'Not now',
				'spark'
			)
		);
	if (kept.has('eavesdroppers'))
		out.push(
			k.direct(
				'eavesdrop',
				'Eavesdrop',
				'see a hand',
				ofType(legal, 'eavesdrop')[0],
				'Not now',
				'spark'
			)
		);
	if (kept.has('bootmaker'))
		out.push(
			k.mode_(
				'bootmaker',
				'Bootmaker',
				'start of Dusk',
				ofType(legal, isWanderer(k.faction) ? 'bootwalk' : 'bootmaker').length > 0,
				'Not now',
				'spark',
				'any'
			)
		);
	return out;
}
