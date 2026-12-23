import { describe, expect, test } from 'bun:test';
import views from '#lib/design/briarwood-views.json';
import type { Action, PrivateView, PublicView } from '#lib/engine/briarwood.js';
import { cardOf } from '../data.js';
import { ofType } from '../plan.js';
import { handEnabled, handModeOf, tapHand, type HandContext } from './hand.js';
import { discardAction, nextLabel, pendingAction, type Pending } from './pending.js';
import { readAction } from './reading.js';
import { itemAction, itemModeOf, itemNeed, toggleItem } from './satchel.js';
import { shareFor, timberDraft } from './share.js';
import { companions, pawnGhost } from './walk.js';

const all = views as unknown as Record<
	string,
	{ me: number; public: PublicView; private: PrivateView; legal: Action[] }
>;

const hand = (key: string, over: Partial<HandContext> = {}): HandContext => {
	const v = all[key];
	return {
		pub: v.public,
		legal: v.legal,
		handMode: 'read',
		myPrompt: v.public.prompts.find((p) => p.seat === v.me) ?? null,
		hand: v.private.hand,
		pile: v.private.supporters,
		picks: [],
		draft: null,
		spending: null,
		spendCost: 0,
		discardNeed: 0,
		trimNeed: 0,
		edictPlan: [],
		mill: null,
		...over
	};
};

const idle: Pending = {
	myTurn: true,
	draft: null,
	items: null,
	keeping: false,
	discardNeed: 0,
	trimNeed: 0,
	picks: [],
	hand: [],
	pile: [],
	edict: null,
	timber: null
};

describe('your hand', () => {
	test('a question comes before the mode you are in', () => {
		const base = {
			myTurn: true,
			discardNeed: 0,
			spending: null,
			myPrompt: null,
			keeping: false,
			edicting: false,
			mode: 'rally' as const,
			mill: null
		};
		expect(handModeOf(base)).toBe('rally');
		expect(handModeOf({ ...base, discardNeed: 2 })).toBe('discard');
		expect(handModeOf({ ...base, myTurn: false })).toBe('read');
		expect(handModeOf({ ...base, mode: 'overtime' })).toBe('read');
		expect(handModeOf({ ...base, mode: 'overtime', mill: 0 })).toBe('overtime');
	});

	test('a discard takes only as many cards as asked, and a second tap drops one', () => {
		const c = hand('discard', { handMode: 'discard', discardNeed: 1 });
		const [a, b] = c.hand;
		expect(tapHand(c, a).picks).toEqual([a.card]);
		expect(tapHand({ ...c, picks: [a.card] }, b)).toEqual({});
		expect(tapHand({ ...c, picks: [a.card] }, a).picks).toEqual([]);
	});

	test('the Edict: a second tap puts a card back, picked or already planned', () => {
		const c = hand('edict', { handMode: 'edict' });
		const card = c.hand.find((x) => handEnabled(c, x))!;
		const held = tapHand(c, card).edictCard!;
		expect(held.card).toBe(card.card);
		expect(tapHand({ ...c, edictCard: held }, card)).toEqual({ edictCard: null });
		const planned = { ...c, edictPlan: [{ ...held, column: 'move' as const }] };
		expect(handEnabled(planned, card)).toBe(true);
		expect(tapHand(planned, card)).toEqual({ edictPlan: [] });
	});

	test('the Edict: only one Bird a turn, so the others stop being offered', () => {
		const c = hand('edict', { handMode: 'edict' });
		const birds = c.hand.filter((x) => x.face !== null && cardOf(x.face)?.suit === 'bird');
		expect(birds.length).toBeGreaterThan(1);
		const [a, b] = birds;
		const plan = [{ card: a.card, face: a.face!, column: 'move' as const }];
		expect(handEnabled({ ...c, edictPlan: plan }, b)).toBe(false);
	});

	test('a card a move is made with is let go by the same tap', () => {
		const v = all.marquise;
		const a = ofType(v.legal, 'hawk')[0];
		const c = hand('marquise', { handMode: 'hawk' });
		const card = c.hand.find((x) => x.card === a.card.card)!;
		expect(tapHand(c, card).draft).toEqual(a);
		expect(tapHand({ ...c, draft: a }, card)).toEqual({ draft: null });
	});

	test('with nothing asked, a tap opens the card', () => {
		const c = hand('marquise');
		expect(handEnabled(c, c.hand[0])).toBe(true);
		expect(tapHand(c, c.hand[0])).toEqual({ reading: c.hand[0] });
	});

	test('an opened card offers the craft the engine offers', () => {
		const v = all.marquise;
		const craft = ofType(v.legal, 'craft')[0];
		if (craft) expect(readAction(v.legal, craft.card)).toBe(craft);
		expect(readAction(v.legal, -1)).toBeNull();
	});
});

describe('the move waiting for Confirm', () => {
	test('is the draft, or the picks once there are enough', () => {
		const v = all.discard;
		const picks = v.private.hand.slice(0, 2).map((c) => c.card);
		const c = { ...idle, discardNeed: 2, hand: v.private.hand };
		expect(pendingAction({ ...c, picks: picks.slice(0, 1) })).toBeNull();
		expect(pendingAction({ ...c, picks })).toEqual(discardAction(v.private.hand, picks));
		const draft: Action = { type: 'next' };
		expect(pendingAction({ ...c, draft })).toBe(draft);
		expect(pendingAction({ ...c, draft, myTurn: false })).toBeNull();
	});

	test('the words follow the turn', () => {
		expect(nextLabel({ type: 'day' } as never, 'marquise')).toBe('End Day');
		expect(nextLabel({ type: 'dusk' } as never, 'vagabond')).toBe('End turn');
	});
});

describe('the Vagabond', () => {
	test('items are asked for by the step, and a single pick moves', () => {
		const v = all.refresh;
		const stage = v.public.turn!.stage;
		expect(itemModeOf({ myPrompt: null, stage, mode: null })).toBe('refresh');
		const need = itemNeed('refresh', v.legal, 0);
		expect(need).toBeGreaterThan(0);
		expect(toggleItem([1], 2, 1)).toEqual([2]);
		expect(toggleItem([1, 2], 3, 2)).toEqual([1, 2]);
		expect(itemAction('refresh', [], need, v.public.vagabond!.items, 0)).toBeNull();
	});

	test('a walk shows where the pawn would stand', () => {
		const v = all.vagabond;
		const walk = ofType(v.legal, 'travel')[0];
		expect(pawnGhost(walk)).toEqual({ glade: walk.to });
		expect(companions(v.legal, null)).toEqual([]);
	});
});

describe('sharing out', () => {
	test('short timber is shared among the mills, only when there is a choice', () => {
		const v = all.timber;
		const draft = timberDraft(v.legal, null)!;
		expect(draft.type).toBe('timber');
		const c = { pub: v.public, faction: v.public.players[v.me].faction, hand: v.private.hand };
		const share = shareFor(
			c,
			null,
			draft,
			() => {},
			() => {}
		);
		expect(share?.label).toBe('Mills that get timber');
		expect(
			shareFor(
				c,
				{ type: 'next' },
				draft,
				() => {},
				() => {}
			)
		).toBeNull();
	});
});
