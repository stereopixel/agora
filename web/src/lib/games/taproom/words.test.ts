import { describe, expect, test } from 'bun:test';
import type { PublicView } from '#lib/engine/taproom.js';
import { myTurnText, oppStatus, promptHint, promptSteps, type Ctx } from './words.js';

const pub = (over: Partial<PublicView>): PublicView =>
	({
		phase: 'plan',
		turn: 3,
		players: [{ denied: 0 }, { denied: 0 }],
		picked: [false, true],
		ready: [true, false],
		chosen: [false, false],
		serving: 1,
		...over
	}) as unknown as PublicView;

const ctx = (p: PublicView, over: Partial<Ctx> = {}): Ctx => ({
	pub: p,
	me: 0,
	busy: false,
	mode: null,
	staged: false,
	holding: false,
	picked: false,
	myMove: true,
	name: (s) => `P${s}`,
	...over
});

describe('words', () => {
	test('your headline follows the phase and what you hold', () => {
		expect(myTurnText(ctx(pub({})))).toBe('Plan your dice');
		expect(myTurnText(ctx(pub({}), { holding: true }))).toBe('Where does it go?');
		expect(myTurnText(ctx(pub({ phase: 'draft' }), { picked: true }))).toBe('Take this die');
		expect(myTurnText(ctx(pub({ phase: 'bonus', turn: 8 })))).toBe('Flip any tile for free');
		expect(myTurnText(ctx(pub({ phase: 'serve' }), { staged: true }))).toBe('Confirm your move');
	});
	test('Service Denied is called out', () => {
		const p = pub({ phase: 'serve' });
		p.players[0].denied = 1;
		expect(myTurnText(ctx(p))).toContain('Service Denied');
	});
	test('hints name the mode in hand', () => {
		const p = pub({ phase: 'serve' });
		expect(promptHint(ctx(p, { mode: 'buy' }))).toContain('Tavern card');
		expect(promptHint(ctx(p, { busy: true }))).toBe('');
	});
	test('steps mark where the evening is', () => {
		const s = promptSteps(pub({ phase: 'plan' }));
		expect(s.map((x) => x.label)).toEqual(['Bonus', 'Draw', 'Dice', 'Plan', 'Serve']);
		expect(s.find((x) => x.now)?.label).toBe('Plan');
		expect(s.filter((x) => x.done).length).toBe(3);
		expect(promptSteps(pub({ phase: 'over' }))).toEqual([]);
	});
	test('other seats say what they are doing', () => {
		expect(oppStatus(pub({}), 0, [])).toBe('Ready');
		expect(oppStatus(pub({}), 1, [])).toBe('Planning');
		expect(oppStatus(pub({ phase: 'draft' }), 1, [])).toBe('Picked');
		expect(oppStatus(pub({ phase: 'serve' }), 1, [])).toBe('Serving');
	});
});
