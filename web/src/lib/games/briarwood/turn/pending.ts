/** The move Confirm would send, and the words around it. Pure. */
import { isWanderer } from '../data.js';
import type {
	Action,
	CardView,
	EdictAdd,
	Faction,
	Played,
	PublicView,
	Stage
} from '#lib/engine/briarwood.js';
import { playedFrom } from './hand.js';

export interface Pending {
	myTurn: boolean;
	draft: Action | null;
	/** The satchel's picks as a move, while items are being picked. */
	items: { action: Action | null } | null;
	keeping: boolean;
	discardNeed: number;
	trimNeed: number;
	picks: number[];
	hand: CardView[];
	pile: CardView[];
	/** The Edict cards planned, while adding to it; `ready` when the engine would take them. */
	edict: { cards: EdictAdd[]; ready: boolean } | null;
	timber: Action | null;
}

const cards = (from: CardView[], picks: number[]) =>
	picks.map((c) => playedFrom(from, c)).filter((p): p is Played => !!p);

export const keepAction = (picks: number[]): Action => ({ type: 'keepThree', back: picks });
export const discardAction = (hand: CardView[], picks: number[]): Action => ({
	type: 'discard',
	cards: cards(hand, picks)
});
export const trimAction = (pile: CardView[], picks: number[]): Action => ({
	type: 'trim',
	cards: cards(pile, picks)
});

/** A drafted move, or picks that are complete. */
export function pendingAction(c: Pending): Action | null {
	if (!c.myTurn) return null;
	if (c.draft) return c.draft;
	if (c.items) return c.items.action;
	if (c.keeping) return c.picks.length === 2 ? keepAction(c.picks) : null;
	if (c.discardNeed)
		return c.picks.length === c.discardNeed ? discardAction(c.hand, c.picks) : null;
	if (c.trimNeed) return c.picks.length === c.trimNeed ? trimAction(c.pile, c.picks) : null;
	if (c.edict) return c.edict.ready ? { type: 'edict', cards: c.edict.cards } : null;
	return c.timber;
}

/** What moving on means in the expansions' own steps. */
function expansionNext(
	stage: Stage | null,
	faction: Faction | null,
	pub: PublicView | null
): string | null {
	if (faction === 'cult') {
		if (stage?.type === 'dawn') return 'On to Day';
		if (stage?.type === 'dusk') return 'Done crafting';
	}
	if (faction === 'corvid') {
		if (stage?.type === 'dawn')
			return stage.step === 1 ? 'Done crafting' : stage.step === 2 ? 'No more flips' : 'On to Day';
		if (stage?.type === 'dusk') return 'Draw cards instead';
	}
	if (faction === 'company' && stage?.type === 'dusk') return 'Keep these prices';
	if (faction === 'duchy' && stage?.type === 'day' && pub?.duchy) {
		if (pub.duchy.step === 0)
			return pub.duchy.swayed.length ? 'On to Parliament' : 'On to the Sway';
		return pub.duchy.step === 1 ? 'On to the Sway' : 'End Day';
	}
	return null;
}

/** "Next" moves the turn on; its words depend on where the turn is. */
export function nextLabel(
	stage: Stage | null,
	faction: Faction | null,
	pub: PublicView | null = null
): string {
	const own = expansionNext(stage, faction, pub);
	if (own) return own;
	switch (stage?.type) {
		case 'dawnStart':
		case 'dayStart':
		case 'duskStart':
			return 'Skip';
		case 'dawnFree':
			return 'On to Day';
		case 'day':
			return 'End Day';
		case 'dawn':
			if (isWanderer(faction)) return 'Stay put';
			return stage.step === 0 ? 'No more uprisings' : 'No more unrest';
		case 'dusk':
			return isWanderer(faction) ? 'End turn' : 'End raids';
		default:
			return 'Go on';
	}
}
