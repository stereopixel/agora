import { describe, expect, test } from 'bun:test';
import { existsSync } from 'node:fs';
import { LAYOUTS } from '#lib/engine/marchwall.js';
import { tileRender } from './geometry.js';
import { followerHref } from './px.js';

const staticDir = new URL('../../../../static', import.meta.url).pathname;
const tileDir = new URL('../../../../static/art/marchwall/tiles/', import.meta.url).pathname;

describe('marchwall art', () => {
	test('every layout in all four turns has its ground and up art at 1x and 2x', () => {
		const ids = LAYOUTS.flatMap((_, layout) => [0, 1, 2, 3].map((rot) => tileRender(layout, rot)));
		expect(existsSync(staticDir + '/art/marchwall/countryside.webp')).toBe(true);
		for (const id of ids) {
			for (const f of [`${id}.webp`, `${id}-up.webp`, `${id}@2x.webp`, `${id}-up@2x.webp`]) {
				expect(existsSync(tileDir + f), f).toBe(true);
			}
		}
	});

	test('followers exist in all eight seat colours', () => {
		for (let seat = 0; seat < 8; seat++) {
			expect(existsSync(staticDir + followerHref(seat)), followerHref(seat)).toBe(true);
		}
	});
});
