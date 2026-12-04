import { describe, expect, test } from 'bun:test';
import type { Phase } from '#lib/engine/quayside.js';
import { actionsFor, type ActionState } from './actions.js';
import { urgency, type Moment } from './table.logic.js';

const base: ActionState = {
	phase: 'trading',
	canKeep: false,
	keeping: 0,
	keep: 3,
	canBuild: false,
	planned: 0,
	picking: false,
	offering: false,
	amDone: false
};
const of = (o: Partial<ActionState>) =>
	Object.fromEntries(actionsFor({ ...base, ...o }).map((a) => [a.id, a]));

describe('Quayside actions', () => {
	test('all three are listed in every phase, in order', () => {
		for (const phase of [
			'dealing',
			'keeping',
			'trading',
			'building',
			'drawing',
			'finished'
		] as Phase[])
			expect(actionsFor({ ...base, phase }).map((a) => a.id)).toEqual(['keep', 'trade', 'build']);
	});

	test('keeping: ready only with every deed chosen', () => {
		const a = of({ phase: 'keeping', canKeep: true, keeping: 2 }).keep;
		expect(a.why).toBe('Choose 3 deeds first');
		expect(a.note).toBe('2/3');
		expect(of({ phase: 'keeping', canKeep: true, keeping: 3 }).keep.why).toBeNull();
		expect(of({ phase: 'dealing' }).keep.why).toBe('The deeds are being dealt');
		expect(of({ phase: 'trading' }).keep.why).toBe('You already chose your deeds');
	});

	test('trading: open while trading until you are done', () => {
		expect(of({}).trade.why).toBeNull();
		expect(of({ offering: true }).trade.on).toBe(true);
		expect(of({ amDone: true }).trade.why).toBe('You said you are done trading');
		expect(of({ phase: 'keeping' }).trade.why).toContain('once everyone has chosen');
		expect(of({ phase: 'building' }).trade.why).toBe('Trading is over for this year');
	});

	test('building: needs a plan to send, says so once sent, and is not on before trading ends', () => {
		const plan = of({ phase: 'building', canBuild: true }).build;
		expect(plan.why).toBe('Pick a tile, then one of your empty lots');
		expect(of({ phase: 'building', canBuild: true, planned: 2 }).build.why).toBeNull();
		expect(of({ phase: 'building', canBuild: true, planned: 2 }).build.note).toBe('2 planned');
		expect(of({ phase: 'building', canBuild: true, picking: true }).build.on).toBe(true);
		expect(of({ phase: 'building' }).build.why).toBe('Your shops are sent');
		expect(of({ phase: 'trading' }).build.why).toBe('Building opens after trading');
	});

	test('only the live move is unblocked', () => {
		const live = (o: Partial<ActionState>) =>
			actionsFor({ ...base, ...o })
				.filter((a) => !a.why)
				.map((a) => a.id);
		expect(live({ phase: 'keeping', canKeep: true, keeping: 3 })).toEqual(['keep']);
		expect(live({})).toEqual(['trade']);
		expect(live({ phase: 'building', canBuild: true, planned: 1 })).toEqual(['build']);
	});
});

describe('urgency', () => {
	const m = (x: Partial<Moment> = {}): Moment => ({
		tone: 'turn',
		phase: 'trading',
		offerWaiting: false,
		lastOne: false,
		busy: false,
		...x
	});

	test('trading and building at your own pace is calm', () => {
		expect(urgency(m())).toBe('open');
		expect(urgency(m({ phase: 'building' }))).toBe('open');
	});

	test('deeds to keep, an offer to answer, or everyone waiting on you alone is urgent', () => {
		expect(urgency(m({ phase: 'keeping' }))).toBe('urgent');
		expect(urgency(m({ offerWaiting: true }))).toBe('urgent');
		expect(urgency(m({ phase: 'building', lastOne: true }))).toBe('urgent');
	});

	test('nothing flashes while you wait or your move is being sent', () => {
		expect(urgency(m({ tone: 'wait' }))).toBeUndefined();
		expect(urgency(m({ phase: 'keeping', busy: true }))).toBeUndefined();
	});
});
