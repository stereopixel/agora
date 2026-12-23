/** What the bar says about the turn: what to do, how, and the button that does it. Pure. */
import type { PublicView } from '#lib/engine/marchwall.js';
import { pieceName } from './geometry.js';
import { featureLine, gainOf, type Choice, type Verdict } from './table.logic.js';

export interface TurnState {
	pub: PublicView;
	me: number;
	myMove: boolean;
	drafted: boolean;
	/** Ways the tile fits the space it is on. */
	fits: number;
	verdict: Verdict | null;
	choice: Choice | null;
	choices: readonly Choice[];
}

export interface Words {
	headline: string;
	hint: string;
}

export function turnWords(s: TurnState): Words {
	if (!s.drafted)
		return {
			headline: 'Place your tile',
			hint: 'Tap a marked space. A flag means your tile can finish something there.'
		};
	if (s.choice)
		return {
			headline: `Send a ${pieceName(s.choice.piece)} with it?`,
			hint: featureLine(s.choice.feature)
		};
	const follow = s.choices.some((c) => c.open)
		? 'Send a follower too, or keep it home.'
		: s.pub.supply[s.me]
			? 'Nothing on this tile is free to claim.'
			: 'All your followers are out.';
	return {
		headline: s.verdict?.headline ?? 'Place it here?',
		hint: [s.verdict?.hint, follow].filter(Boolean).join(' ')
	};
}

/** The one button that plays the turn, naming all it does. */
export function confirmLabel(s: Pick<TurnState, 'choice' | 'verdict'>, short = false): string {
	const gain = gainOf(s.verdict, s.choice);
	const act = s.choice
		? short
			? 'Place and send'
			: `Place and send a ${pieceName(s.choice.piece)}`
		: 'Place tile';
	return gain ? `${act} · +${gain}` : act;
}
