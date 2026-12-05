import { describe, expect, test } from 'bun:test';
import { existsSync } from 'node:fs';
import { LAYOUTS } from '#lib/engine/marchwall.js';
import { tileRender } from './geometry.js';
import index from './renders.json';

const dir = new URL('../../../../static/art/marchwall/', import.meta.url).pathname;
const entries = index as Record<string, { sizes: number[] }>;

describe('renders', () => {
	test('every layout is rendered in all four turns, and both followers', () => {
		const ids = [
			...LAYOUTS.flatMap((_, layout) => [0, 1, 2, 3].map((rot) => tileRender(layout, rot))),
			'follower',
			'herder'
		];
		expect(Object.keys(entries).sort()).toEqual(ids.sort());
	});

	test('every file the index names is there', () => {
		for (const [id, e] of Object.entries(entries)) {
			for (const size of e.sizes)
				expect(existsSync(`${dir}${id}@${size}.webp`), `${id}@${size}`).toBe(true);
		}
	});
});
