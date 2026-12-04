import { describe, expect, test } from 'bun:test';
import { byTurn } from './log.js';

const events = [
	{ type: 'drew', seat: 0 },
	{ type: 'turn', seat: 0 },
	{ type: 'scored', seat: 0 },
	{ type: 'turn', seat: 1 },
	{ type: 'drew', seat: 1 },
	{ type: 'scored', seat: 1 }
];

describe('the log by turns', () => {
	test('newest turn first, newest line first, headed by whose turn it was', () => {
		const t = byTurn(events);
		expect(t.map((x) => x.seat)).toEqual([1, 0, null]);
		expect(t[0].events.map((e) => e.type)).toEqual(['scored', 'drew']);
		expect(t[2].events).toHaveLength(1);
	});

	test('a turn with nothing in it yet still shows', () => {
		expect(byTurn([{ type: 'turn', seat: 2 }])).toEqual([{ key: 0, seat: 2, events: [] }]);
		expect(byTurn([])).toEqual([]);
	});

	test('a group keeps its key as events arrive', () => {
		expect(byTurn(events.slice(0, 5))[0].key).toBe(byTurn(events)[0].key);
	});
});
