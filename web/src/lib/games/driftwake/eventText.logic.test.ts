import { describe, expect, test } from 'bun:test';
import { RULES } from './data.js';
import { eventText, lastLine } from './eventText.logic.js';

const name = (s: number) => ['You', 'Ada', 'Basil'][s];

describe('the log in words', () => {
	test('a module used, cards drawn and the floor are told', () => {
		const m = RULES.modules[0];
		expect(eventText({ type: 'used', seat: 1, module: m.ability }, 0, name)).toBe(
			`Ada used ${m.name}`
		);
		expect(eventText({ type: 'drew', seat: 0, count: 1 }, 0, name)).toBe('You drew 1 card');
		expect(eventText({ type: 'drew', seat: 2, count: 3 }, 0, name)).toBe('Basil drew 3 cards');
		expect(eventText({ type: 'floor', seat: 0 }, 0, name)).toBe('You have the floor');
		expect(eventText({ type: 'floor', seat: 1 }, 0, name)).toBe('Ada has the floor');
		expect(eventText({ type: 'firstCaptain', seat: 1, dice: [[2], [0]] }, 0, name)).toBe(
			'Ada rolled the least peril and starts'
		);
	});

	test('a module bought says what was spent', () => {
		const m = RULES.modules[0];
		expect(eventText({ type: 'bought', seat: 0, module: 0, crew: null }, 0, name)).toBe(
			`You bought ${m.name} for ${m.cost} Scrip`
		);
	});

	test('pay names only what was paid', () => {
		expect(eventText({ type: 'paid', seat: 1, renown: 0, scrip: 2 }, 0, name)).toBe(
			'Ada got 2 Scrip'
		);
		expect(eventText({ type: 'paid', seat: 0, renown: 1, scrip: 3 }, 0, name)).toBe(
			'You got 1 Renown, 3 Scrip'
		);
	});

	test('the last thing a seat did, without their name', () => {
		const events = [
			{ type: 'played', seat: 1, face: 0, kind: 'reactor' },
			{ type: 'drew', seat: 2, count: 2 },
			{ type: 'done', job: 0, success: true }
		] as const;
		expect(lastLine([...events], 1)).toMatch(/^Played /);
		// everyone draws as a turn ends: that is no news on a mat
		expect(lastLine([...events], 2)).toBeNull();
		expect(lastLine([...events], 0)).toBeNull();
	});
});
