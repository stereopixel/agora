/**
 * What the prompt bar says: one headline for what is going on and a hint for how to do it, naming
 * what a choice would gain. Pure.
 */
import type { Piece, PublicView } from '#lib/engine/marchwall.js';
import { pieceName } from './geometry.js';
import { blockedLine, featureLine, sendLabel, type Choice, type Verdict } from './table.logic.js';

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
				hint: 'Click a glowing space, or right-click to place there at once. Click your tile to turn it.'
			};
		}
		return i.verdict
			? { headline: i.verdict.headline, hint: i.verdict.hint }
			: {
					headline: 'Place it here?',
					hint: 'Click the space again to turn it. Right-click to confirm.'
				};
	}
	if (i.move === 'deploy') {
		if (!i.choice) {
			return {
				headline: 'Send a follower with it?',
				hint: i.choices.some((c) => c.open)
					? `Click a ring, or right-click one to send at once. Right-click elsewhere for none. ${i.pub.supply[i.me]} left.`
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
	if (i.pub.phase === 'placing') {
		return { headline: `${mover} to place`, hint: 'Their tile is shown beside this.' };
	}
	return { headline: 'Drawing a tile', hint: '' };
}

export interface TurnButtonsInput {
	move: 'place' | 'deploy' | null;
	/** Confirm plays the turn now, not on to the follower. */
	sends: boolean;
	drafted: boolean;
	/** What the drafted placement pays you at once. */
	gain: number;
	/** The follower spot picked, when it is open to you. */
	picked: Choice | null;
	me: number;
}

export interface TurnButtons {
	/** The step it takes back, named by what it undoes; null when there is nothing to undo. */
	back: string | null;
	/** The step it takes, and the follower it plays with (null: none). */
	confirm: { label: string; piece: Piece | null } | null;
}

/** The two buttons of the turn: back out of the newest step, or take the next one. */
export function turnButtons(i: TurnButtonsInput): TurnButtons {
	if (i.move === 'place') {
		if (!i.drafted) return { back: null, confirm: null };
		const label = !i.sends ? 'Next: follower' : i.gain ? `Place tile · +${i.gain}` : 'Place tile';
		return { back: 'Cancel', confirm: { label, piece: null } };
	}
	if (i.move === 'deploy') {
		return i.picked
			? {
					back: 'Pick another',
					confirm: { label: sendLabel(i.picked, i.me), piece: i.picked.piece }
				}
			: { back: 'Move tile', confirm: { label: 'No follower', piece: null } };
	}
	return { back: null, confirm: null };
}
