import { describe, expect, test } from 'bun:test';
import { fold, hits, holds, needle } from './search.js';

describe('rulebook search', () => {
	test('folding keeps the length and straightens quotes', () => {
		const s = 'Don’t “Ambush” HERE';
		expect(fold(s)).toBe('don\'t "ambush" here');
		expect(fold(s).length).toBe(s.length);
	});

	test('the needle squeezes spaces and is empty for blank queries', () => {
		expect(needle('  Two   Players ')).toBe('two players');
		expect(needle('   ')).toBe('');
	});

	test('a section holds a query across line breaks and case', () => {
		expect(holds('The first to\n\t30 points wins', needle('to 30 POINTS'))).toBe(true);
		expect(holds('Nothing here', needle('points'))).toBe(false);
		expect(holds('Anything', '')).toBe(true);
	});

	test('hits are every start, not overlapping', () => {
		expect(hits('Road, road and ROAD', 'road')).toEqual([0, 6, 15]);
		expect(hits('aaaa', 'aa')).toEqual([0, 2]);
		expect(hits('x', '')).toEqual([]);
	});
});
