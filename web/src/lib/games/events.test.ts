import { expect, test } from 'bun:test';
import { since } from './events.js';

test('since: what happened after the last one seen, oldest first', () => {
	const pub = { seq: 5, events: ['c', 'd', 'e'] };
	expect(since(pub, 5)).toEqual([]);
	expect(since(pub, 3)).toEqual(['d', 'e']);
	// further back than the view keeps: all it has
	expect(since(pub, 0)).toEqual(['c', 'd', 'e']);
	// a game that went back has nothing new
	expect(since(pub, 9)).toEqual([]);
});
