import { describe, expect, test } from 'bun:test';
import { existsSync } from 'node:fs';
import { LAYOUTS } from '#lib/engine/marchwall.js';
import { PLANTS, ROCKS } from './props.js';
import { tileRender } from './geometry.js';
import index from './renders.json';

const dir = new URL('../../../../static/art/marchwall/', import.meta.url).pathname;
const entries = index as Record<
	string,
	{ sizes: number[]; tilt?: number; ground?: number; frame?: number }
>;

describe('renders', () => {
	test('every layout is rendered in all four turns, with both followers and the land round the board', () => {
		const ids = [
			...LAYOUTS.flatMap((_, layout) => [0, 1, 2, 3].map((rot) => tileRender(layout, rot))),
			'follower',
			'herder',
			...PLANTS,
			...ROCKS
		];
		expect(Object.keys(entries).sort()).toEqual(ids.sort());
	});

	test('tiles and props are seen from the south: the ground square is cos(tilt) of the frame', () => {
		for (const [id, e] of Object.entries(entries)) {
			if (id === 'follower' || id === 'herder') continue;
			expect(e.tilt, id).toBeGreaterThan(0);
			expect(e.ground, id).toBeCloseTo(Math.cos(((e.tilt ?? 0) * Math.PI) / 180), 4);
			expect(e.frame, id).toBeGreaterThan(e.ground ?? 1);
		}
	});

	test('every file the index names is there', () => {
		for (const [id, e] of Object.entries(entries)) {
			for (const size of e.sizes)
				expect(existsSync(`${dir}${id}@${size}.webp`), `${id}@${size}`).toBe(true);
		}
	});
});
