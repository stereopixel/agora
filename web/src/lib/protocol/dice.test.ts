import { describe, expect, test } from 'bun:test';
import { diceFor } from './dice.js';

describe('practice seeds', () => {
	test('a seeded practice room gets the same bytes for the same use', () => {
		const a = diceFor({ practice: true, seed: '7' });
		const b = diceFor({ practice: true, seed: '7' });
		expect(a('room', 16)).toEqual(b('room', 16));
		expect(a('room', 16)).not.toEqual(a('host', 16));
		expect(a('room', 16)).not.toEqual(diceFor({ practice: true, seed: '8' })('room', 16));
	});

	test('a real table ignores the seed', () => {
		const a = diceFor({ seed: '7' });
		expect(a('room', 16)).not.toEqual(a('room', 16));
	});
});
