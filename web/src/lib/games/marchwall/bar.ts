/**
 * What the prompt bar says: one headline for what is going on and a hint for how to do it, naming
 * what a choice would gain. Pure.
 */
import type { PublicView } from '#lib/engine/marchwall.js';
import { pieceName } from './geometry.js';
import { blockedLine, featureLine, type Choice, type Verdict } from './table.logic.js';

export interface BarInput {
	pub: PublicView;
	move: 'place' | 'deploy' | null;
	drafted: boolean;
	verdict: Verdict | null;
	/** The spot picked or looked at, if any. */
	choice: Choice | null;
	choices: Choice[];
	me: number;
	who: (seat: number) => string;
}

export interface Words {
	headline: string;
	hint: string;
}

export function barWords(i: BarInput): Words {
	if (i.pub.phase === 'finished') return { headline: 'Game over', hint: '' };
	if (i.move === 'place') {
		if (!i.drafted) {
			return {
				headline: 'Place your tile',
				hint: 'Tap a glowing space. Tap your tile to turn it; every edge must match.'
			};
		}
		return i.verdict
			? { headline: i.verdict.headline, hint: i.verdict.hint }
			: { headline: 'Place it here?', hint: 'Tap the space again to turn the tile.' };
	}
	if (i.move === 'deploy') {
		if (!i.choice) {
			return {
				headline: 'Send a follower?',
				hint: i.choices.some((c) => c.open)
					? `Tap a ring on the new tile. ${i.pub.supply[i.me]} left in your supply.`
					: 'Nothing on this tile is free.'
			};
		}
		return i.choice.open
			? { headline: `Send a ${pieceName(i.choice.piece)}?`, hint: featureLine(i.choice.feature) }
			: {
					headline: 'Already taken',
					hint: blockedLine(i.choice.feature, i.pub.supply[i.me], i.me, i.who)
				};
	}
	const mover = i.who(i.pub.turn);
	if (i.pub.phase === 'deploying') {
		return { headline: `${mover} to send`, hint: 'They may send a follower to the new tile.' };
	}
	if (i.pub.phase === 'placing') {
		return { headline: `${mover} to place`, hint: 'Their tile is shown beside this.' };
	}
	return { headline: 'Drawing a tile', hint: '' };
}
