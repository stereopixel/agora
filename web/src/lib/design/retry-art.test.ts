import { describe, expect, test } from 'bun:test';
import { baseOf, nextTry } from './retry-art.js';

describe('retry URLs', () => {
	test('a try adds r, keeping the rest', () => {
		expect(nextTry('/art-sets/marchwall/lowpoly/abc/tiles/t.webp', 1)).toBe(
			'/art-sets/marchwall/lowpoly/abc/tiles/t.webp?r=1'
		);
		expect(nextTry('/art/marchwall/storybook/t.webp?v=12', 2)).toBe(
			'/art/marchwall/storybook/t.webp?v=12&r=2'
		);
	});
	test('the next try replaces the last', () => {
		expect(nextTry('/a/t.webp?v=1&r=1', 2)).toBe('/a/t.webp?v=1&r=2');
		expect(nextTry('https://cdn.example/a/t.webp?r=3#x', 4)).toBe(
			'https://cdn.example/a/t.webp?r=4#x'
		);
	});
	test('the base is what the component asked for', () => {
		expect(baseOf('/a/t.webp?v=1&r=2')).toBe('/a/t.webp?v=1');
		expect(baseOf('/a/t.webp?r=2')).toBe('/a/t.webp');
		expect(baseOf('/a/t.webp')).toBe('/a/t.webp');
	});
});
