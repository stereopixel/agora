import { describe, expect, test } from 'bun:test';
import { gladeLayout, type Box } from './layout.js';

const overlaps = (a: Box, b: Box) =>
	Math.abs(a.x - b.x) * 2 < a.w + b.w && Math.abs(a.y - b.y) * 2 < a.h + b.h;

describe('a glade at its fullest', () => {
	const l = gladeLayout({ warriors: 3, slots: 3, tokens: ['dam', 'timber', 'unrest'] });
	const all = [...l.warriors, ...l.slots, ...l.tokens.map((t) => t.box)];

	test('keeps every piece apart', () => {
		for (const [i, a] of all.entries())
			for (const b of all.slice(i + 1)) expect(overlaps(a, b)).toBe(false);
	});

	test('keeps every piece’s middle inside the clearing', () => {
		for (const b of all) expect(Math.hypot(b.x, b.y)).toBeLessThan(106);
	});

	test('centres a lone group', () => {
		expect(gladeLayout({ warriors: 1, slots: 1, tokens: [] }).warriors[0].x).toBe(0);
		expect(gladeLayout({ warriors: 1, slots: 1, tokens: ['unrest'] }).tokens[0].box.x).toBe(0);
	});
});
