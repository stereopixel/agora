import { describe, expect, test } from 'bun:test';
import type { Action, Event, PublicView } from '#lib/engine/driftwake.js';
import { newsOf } from './news.js';
import { oppStatus, promptButtons, promptHint, seatVariants } from './prompt.logic.js';

const pub = (over: object = {}) =>
	({ run: null, missionLeader: 0, phase: 'planning', ...over }) as unknown as PublicView;

describe('what another seat’s badge says', () => {
	test('several awaited at once are deciding, not each on their turn', () => {
		expect(oppStatus(pub(), 1, [1, 2, 3])).toBe('Deciding');
		expect(oppStatus(pub(), 1, [1])).toBeNull();
		expect(oppStatus(pub(), 0, [1, 2])).toBe('Mission Leader');
	});

	test('the floor outranks the rest', () => {
		const p = pub({ phase: 'execute', run: { stage: 'play', floor: 2 } });
		expect(oppStatus(p, 2, [2, 1])).toBe('has the floor');
	});
});

describe('updates a Driftwake player may keep', () => {
	const ctx = { who: (s: number) => ['You', 'Ada'][s], text: () => 'Powder Haul done' };

	test('what was paid and lost, under what caused it', () => {
		const item = newsOf([{ type: 'paid', seat: 1, prestige: 2, credits: -1 }] as Event[], ctx)!;
		expect(item.title).toBe('Powder Haul done');
		expect(item.lines.map((l) => [l.who, l.parts.map((p) => [p.n, p.label])])).toEqual([
			[
				'Ada',
				[
					[2, 'Prestige'],
					[-1, 'Credits']
				]
			]
		]);
	});

	test('nothing new, or nothing paid, is no news', () => {
		expect(newsOf([], ctx)).toBeNull();
		expect(newsOf([{ type: 'turn', seat: 1 }] as Event[], ctx)).toBeNull();
	});
});

describe('the prompt’s buttons', () => {
	test('the main move comes first, the quiet ones after it', () => {
		const legal: Action[] = [{ type: 'giveUp' }, { type: 'accept' } as unknown as Action];
		expect(promptButtons(legal, 0).map((b) => [b.label, !!b.quiet])).toEqual([
			['Agree', false],
			['Give up', true]
		]);
	});

	test('only your own order launches from the button; others wait behind "Who goes first"', () => {
		const legal = [
			{ type: 'launch', proposal: 1, order: [0, 1] },
			{ type: 'launch', proposal: 1, order: [1, 0] }
		] as unknown as Action[];
		expect(promptButtons(legal, 0).map((b) => b.label)).toEqual(['Launch']);
		expect(seatVariants(legal, 0, (s) => `P${s}`)?.choices.map((c) => c.label)).toEqual(['P1']);
	});
});

describe('several proposals', () => {
	const share = (seat: number, credits: number) => ({
		seat,
		prestige: 0,
		credits,
		bonus: 0,
		dice: 0
	});
	const terms = {
		name: (s: number) => ['You', 'Ada'][s],
		proposals: [
			{ id: 1, from: 1, shares: [share(0, 2)], accepted: [] },
			{ id: 2, from: 1, shares: [share(0, 3)], accepted: [] },
			{ id: 3, from: 1, shares: [share(0, 3)], accepted: [] }
		]
	};
	const accept = (...ids: number[]) => ids.map((id) => ({ type: 'accept', id }) as const);

	test('one needs no telling apart', () => {
		expect(promptButtons(accept(1), 0, terms).map((b) => b.label)).toEqual(['Agree']);
	});

	test('more say whose and what you get, numbered when even that matches', () => {
		expect(promptButtons(accept(1, 2, 3), 0, terms).map((b) => b.label)).toEqual([
			'Agree · Ada: 2 Credits',
			'Agree · Ada: 3 Credits',
			'Agree · Ada: 3 Credits #2'
		]);
	});

	test('staying at base is left to its own tile', () => {
		expect(promptButtons([{ type: 'stayAtBase' }], 0)).toEqual([]);
	});
});

describe('the prompt’s hint', () => {
	const ctx = {
		me: 0,
		busy: false,
		draft: false,
		asked: null,
		myMove: true,
		mode: null,
		name: (s: number) => `P${s}`
	};

	test('says nothing while the table is busy', () => {
		expect(promptHint({ ...ctx, busy: true, pub: pub() })).toBe('');
	});

	test('names who has the floor when it is not yours', () => {
		const p = pub({ phase: 'execute', run: { stage: 'play', floor: 2, work: [] } });
		expect(promptHint({ ...ctx, myMove: false, pub: p })).toBe('P2 has the floor.');
	});

	test('counts your Actions on the floor', () => {
		const p = pub({
			phase: 'execute',
			run: { stage: 'play', floor: 0, work: [{ seat: 0, actions: 1 }] }
		});
		expect(promptHint({ ...ctx, pub: p })).toStartWith('1 Action left.');
	});
});
