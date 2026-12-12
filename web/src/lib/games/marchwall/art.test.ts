import { describe, expect, test } from 'bun:test';
import { existsSync } from 'node:fs';
import { LAYOUTS } from '#lib/engine/marchwall.js';
import { tileRender } from './geometry.js';
import { followerHref } from './px.js';

const svgDir = new URL('../../../../static/art/marchwall/svg/', import.meta.url).pathname;

describe('svg art', () => {
	test('every layout in all four turns has baked high-DPI WebP ground & up textures', () => {
		const ids = LAYOUTS.flatMap((_, layout) => [0, 1, 2, 3].map((rot) => tileRender(layout, rot)));
		expect(existsSync(svgDir + 'countryside.webp')).toBe(true);
		for (const id of ids) {
			expect(existsSync(`${svgDir}tiles/${id}.webp`), `${id}.webp`).toBe(true);
			expect(existsSync(`${svgDir}tiles/${id}-up.webp`), `${id}-up.webp`).toBe(true);
		}
	});

	test('followers and herders exist as high-DPI WebP textures in all eight seat colours', () => {
		for (let seat = 0; seat < 8; seat++) {
			const f = followerHref(seat, false).replace('/art/marchwall/svg/', '');
			const h = followerHref(seat, true).replace('/art/marchwall/svg/', '');
			expect(existsSync(svgDir + f), f).toBe(true);
			expect(existsSync(svgDir + h), h).toBe(true);
		}
	});
});
