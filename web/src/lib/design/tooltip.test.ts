import { describe, expect, test } from 'bun:test';
import { placeBubble } from './tooltip.js';

const win = { w: 390, h: 800 };
const size = { w: 200, h: 60 };

describe('where a tooltip goes', () => {
	test('above what it explains, centred', () => {
		expect(placeBubble({ left: 150, top: 300, width: 40, height: 40 }, size, win)).toEqual({
			left: 70,
			top: 232
		});
	});

	test('below when there is no room above', () => {
		expect(placeBubble({ left: 150, top: 10, width: 40, height: 40 }, size, win).top).toBe(58);
	});

	test('kept inside the window', () => {
		expect(placeBubble({ left: 0, top: 300, width: 20, height: 20 }, size, win).left).toBe(8);
		expect(placeBubble({ left: 380, top: 300, width: 10, height: 20 }, size, win).left).toBe(182);
	});
});
