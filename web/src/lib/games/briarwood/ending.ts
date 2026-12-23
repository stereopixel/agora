/** How a finished game was won, for the results card (RULES.md R3). Pure. */
import type { PublicView } from '#lib/engine/briarwood.js';
import { RULES, SUIT_NAME, cardOf } from './data.js';

export function winRule(pub: PublicView): string {
	const w = pub.winner;
	const face = w === null ? null : (pub.players[w]?.dominance ?? null);
	const card = face === null ? undefined : cardOf(face);
	if (card)
		return card.suit === 'bird'
			? 'Won by dominance: ruled two opposite corners at the start of Dawn'
			: `Won by dominance: ruled three ${SUIT_NAME[card.suit]} glades at the start of Dawn`;
	return `First to ${pub.winPoints ?? RULES.winPoints} points`;
}
