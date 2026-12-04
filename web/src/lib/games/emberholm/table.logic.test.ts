import { expect, test } from 'bun:test';
import { ZERO, type Counts } from '#lib/engine/emberholm.js';
import { aGood, missingOf, plural, shortReason, urgency, type Moment } from './table.logic.js';

const cost = (r: number, n: number): Counts => ZERO.map((_, i) => (i === r ? n : 0)) as Counts;

test('missingOf counts what a cost still lacks', () => {
	expect(missingOf(cost(0, 2), cost(0, 1))).toEqual(cost(0, 1));
	expect(missingOf(cost(0, 1), cost(0, 3))).toEqual(ZERO);
});

test('shortReason names one missing kind, counts several, else keeps the reason', () => {
	expect(shortReason(cost(0, 2), 'x', ZERO)).toMatch(/^Need /);
	const two = cost(0, 1).map((n, i) => (i === 1 ? 1 : n)) as Counts;
	expect(shortReason(two, 'x', ZERO)).toBe('Need 2 more');
	expect(shortReason(cost(0, 1), 'Nowhere to build one', cost(0, 1))).toBe('No spot free');
	expect(shortReason(cost(0, 1), 'Roll first', cost(0, 1))).toBe('Roll first');
});

test('wording helpers', () => {
	expect(plural(1, 'Shield')).toBe('1 Shield');
	expect(plural(2, 'Shield')).toBe('2 Shields');
	expect(aGood(4)).toMatch(/^an /);
});

const moment = (m: Partial<Moment> = {}): Moment => ({
	tone: 'turn',
	phase: 'main',
	myTurn: true,
	confirming: false,
	canClaim: false,
	busy: false,
	...m
});

test('urgency: your open turn is calm, anything waiting on one answer is urgent', () => {
	expect(urgency(moment())).toBe('open');
	for (const phase of ['opening', 'roll', 'discard', 'robber', 'roads', 'answer', 'pick'])
		expect(urgency(moment({ phase }))).toBe('urgent');
	expect(urgency(moment({ confirming: true }))).toBe('urgent');
	expect(urgency(moment({ canClaim: true }))).toBe('urgent');
	// An offer to you on someone else's turn.
	expect(urgency(moment({ myTurn: false }))).toBe('urgent');
});

test('urgency: nothing flashes while you wait, work or your move is being sent', () => {
	expect(urgency(moment({ tone: 'wait' }))).toBeUndefined();
	expect(urgency(moment({ tone: 'work', phase: 'roll' }))).toBeUndefined();
	expect(urgency(moment({ phase: 'roll', busy: true }))).toBeUndefined();
});
