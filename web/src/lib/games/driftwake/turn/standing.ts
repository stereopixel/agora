/** Whether a move in hand is still about what it was drafted on. Pure. */
import type { Action, PublicView } from '#lib/engine/driftwake.js';

/** What a move is about: the thing in its slot, which another's move may change under it. */
export function standing(pub: PublicView, a: Action): string {
	const about =
		'slot' in a
			? a.type === 'solo' || a.type === 'negotiate' || a.type === 'swapContract'
				? pub.board[a.slot]
				: pub.armory[a.slot]
			: a.type === 'remove'
				? pub.players.map((p) => p.shipParts)
				: a.type === 'bonusKeep'
					? pub.bonus
					: null;
	return JSON.stringify([about, pub.phase, pub.negotiating, pub.run?.contract ?? null]);
}

/** Whether a drafted move may stay in hand after the table moved on. */
export function stillStands(was: string, pub: PublicView, legal: Action[], a: Action): boolean {
	if (standing(pub, a) !== was) return false;
	// terms are composed freely: the legal list only says that proposing is allowed
	if (a.type === 'propose') return legal.some((x) => x.type === 'propose');
	const same = JSON.stringify(a);
	return legal.some((x) => JSON.stringify(x) === same);
}
