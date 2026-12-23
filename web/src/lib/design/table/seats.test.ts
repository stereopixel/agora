import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { litStyle, SEAT_COLOURS, seatColour, seatVar } from './seats.js';

test('a name for every seat colour token, in order', () => {
	const css = readFileSync(join(import.meta.dir, '../../../app.css'), 'utf8');
	const tokens = new Set([...css.matchAll(/--seat-(\d+):/g)].map((m) => Number(m[1])));
	expect(tokens.size).toBe(SEAT_COLOURS.length as number);
	expect(seatColour(0)).toBe('orange');
	expect(seatColour(9)).toBe('blue');
});

test('seat colour tokens wrap the palette', () => {
	expect(seatVar(2)).toBe('var(--seat-2)');
	expect(seatVar(10, 'on')).toBe('var(--on-seat-2)');
	expect(seatVar(1, 'tag')).toBe('var(--seat-tag-1)');
	expect(litStyle(3)).toBe(
		'--lit: var(--seat-3); --lit-ink: var(--on-seat-3); --lit-tag: var(--seat-tag-3)'
	);
});
