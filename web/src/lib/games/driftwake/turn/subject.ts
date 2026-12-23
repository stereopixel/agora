/**
 * Tapping something on the table picks it up as the subject; the bar then offers every move there
 * is with it ("Swap it out", "Share it", "Take it alone"). Nothing is a mode, and nothing is sent
 * by the first tap. Pure.
 */
import type { Action, PublicView } from '#lib/engine/driftwake.js';
import { contract, crewOf, faceName, shipPartDef } from '../data.js';
import { needs, odds } from '../draftWords.js';
import { ofType } from '../plan.js';

export type Subject =
	| { kind: 'contract'; slot: number }
	| { kind: 'part'; slot: number }
	| { kind: 'crew'; card: number };

export interface Answer {
	label: string;
	/** For a phone's bar. */
	short: string;
	action: Action;
	quiet?: boolean;
}

export const same = (a: Subject | null, b: Subject | null) =>
	JSON.stringify(a) === JSON.stringify(b);

const free = (pub: PublicView) => pub.phase === 'stayAtBase';

/** The moves with `s`, the main one last. */
export function answersFor(pub: PublicView, legal: Action[], s: Subject): Answer[] {
	const out: Answer[] = [];
	if (s.kind === 'contract') {
		const at = <T extends { slot: number }>(l: T[]) => l.find((a) => a.slot === s.slot);
		const swap = at(ofType(legal, 'swapContract'));
		const share = at(ofType(legal, 'negotiate'));
		const solo = at(ofType(legal, 'solo'));
		if (swap)
			out.push({
				label: free(pub) ? 'Swap it out (free)' : 'Swap it out (1 Credit)',
				short: 'Swap',
				action: swap,
				quiet: true
			});
		if (share) out.push({ label: 'Share it', short: 'Share', action: share, quiet: true });
		if (solo) out.push({ label: 'Take it alone', short: 'Alone', action: solo });
	} else if (s.kind === 'part') {
		const id = pub.armory[s.slot];
		const at = <T extends { slot: number }>(l: T[]) => l.find((a) => a.slot === s.slot);
		const swap = at(ofType(legal, 'swapShipPart'));
		const clear = at(ofType(legal, 'clear'));
		const buy = at(ofType(legal, 'buyShipPart'));
		if (swap)
			out.push({ label: 'Swap it out (1 Credit)', short: 'Swap', action: swap, quiet: true });
		if (clear) out.push({ label: 'Clear it (free)', short: 'Clear', action: clear, quiet: true });
		if (buy && id !== null) {
			const word = `Buy for ${shipPartDef(id).cost}`;
			out.push({ label: word, short: word, action: buy });
		}
	} else {
		const swap = ofType(legal, 'swapCrew').find((a) => a.card === s.card);
		const buy = ofType(legal, 'buyCrew').find((a) => a.card === s.card);
		if (swap)
			out.push({ label: 'Swap it out (1 Credit)', short: 'Swap', action: swap, quiet: true });
		const face = pub.crewRow.find((c) => c.card === s.card)?.face;
		if (buy && face !== undefined) {
			const word = `Hire for ${crewOf(face)?.cost ?? 0}`;
			out.push({ label: word, short: word, action: buy });
		}
	}
	// the only move there is with it is the one to press
	if (out.length === 1) out[0].quiet = false;
	return out;
}

/** What the bar says of it. */
export function wordsFor(pub: PublicView, me: number, s: Subject): { title: string; sub: string } {
	const p = pub.players[me];
	if (s.kind === 'contract') {
		const id = pub.board[s.slot];
		if (id === null) return { title: '', sub: '' };
		return { title: contract(id).name, sub: `${needs(id)} ${odds(contract(id).dice)}` };
	}
	const id = s.kind === 'part' ? pub.armory[s.slot] : null;
	const face = s.kind === 'crew' ? pub.crewRow.find((c) => c.card === s.card)?.face : undefined;
	const cost = id !== null ? shipPartDef(id).cost : face !== undefined ? crewOf(face)!.cost : 0;
	const title =
		id !== null ? shipPartDef(id).name : face !== undefined ? faceName(face) : 'It is gone';
	if (cost > p.credits) return { title, sub: `It costs ${cost}. You have ${p.credits}.` };
	if (id !== null && p.shipParts.length >= 4)
		return { title, sub: 'Your 4 sockets are full: you will choose one to remove.' };
	return {
		title,
		sub: s.kind === 'part' ? 'It goes into an empty socket.' : 'The card joins your discard pile.'
	};
}
