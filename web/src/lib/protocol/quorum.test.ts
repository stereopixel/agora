import { describe, expect, test } from 'bun:test';
import type { PlayerInfo } from './messages.js';
import { hasQuorum, peopleOf } from './quorum.js';

const subsets = (xs: number[]) =>
	Array.from({ length: 1 << xs.length }, (_, bits) => xs.filter((_, i) => bits & (1 << i)));

describe('who has to be there', () => {
	test('of any split of a table, exactly one half may go on', () => {
		for (let n = 1; n <= 8; n++) {
			const people = Array.from({ length: n }, (_, s) => s);
			for (const side of subsets(people)) {
				const other = people.filter((s) => !side.includes(s));
				expect(hasQuorum(people, side)).toBe(!hasQuorum(people, other));
			}
		}
	});

	test('any two groups that may go on share someone', () => {
		for (const people of [
			[0, 2, 3, 5, 6],
			[1, 2, 4, 7],
			[3, 5],
			[0, 1, 2]
		]) {
			const ok = subsets(people).filter((s) => hasQuorum(people, s));
			for (const a of ok) for (const b of ok) expect(a.some((s) => b.includes(s))).toBe(true);
		}
	});

	test('an even split goes to the lowest seat; one person alone is enough', () => {
		expect(hasQuorum([0, 1], [0])).toBe(true);
		expect(hasQuorum([0, 1], [1])).toBe(false);
		expect(hasQuorum([1, 2, 4, 5], [1, 5])).toBe(true);
		expect(hasQuorum([1, 2, 4, 5], [2, 4])).toBe(false);
		expect(hasQuorum([3], [3])).toBe(true);
		// Seats that aren't people (bots) add nothing.
		expect(hasQuorum([0, 1, 2], [0, 4, 5, 6])).toBe(false);
	});

	test('bots and seats left to one are not people', () => {
		const p = (seat: number, bot = false): PlayerInfo => ({
			seat,
			name: '',
			online: true,
			bot,
			token: ''
		});
		const players = [p(0), p(1), null, p(3, true), p(4), p(5)];
		expect(peopleOf(players, null)).toEqual([0, 1, 4, 5]);
		expect(peopleOf(players, { handedOver: [1], kicked: [4] })).toEqual([0, 5]);
	});
});
