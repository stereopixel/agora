import { describe, expect, test } from 'bun:test';
import { existsSync } from 'node:fs';
import { LAYOUTS } from '#lib/engine/marchwall.js';
import { tileRender } from './geometry.js';
import { ART, TILE } from './px.js';

const dir = new URL('../../../../static/art/marchwall/px/', import.meta.url).pathname;

describe('pixel art', () => {
	test('every layout is drawn in all four turns, ground and what stands, with the followers', () => {
		const ids = [
			...LAYOUTS.flatMap((_, layout) =>
				[0, 1, 2, 3].flatMap((rot) => [tileRender(layout, rot), `${tileRender(layout, rot)}-up`])
			),
			'follower',
			'herder',
			'countryside'
		];
		expect(Object.keys(ART.sprites).sort()).toEqual(ids.sort());
	});

	test('a ground is a TILE square; what stands is as wide and rises half a tile over it', () => {
		for (const [id, s] of Object.entries(ART.sprites)) {
			if (!id.startsWith('tile-')) continue;
			expect([s.w, s.h], id).toEqual([TILE, id.endsWith('-up') ? TILE * 1.5 : TILE]);
			expect(s.seats, id).toBe(false);
		}
	});

	test('followers come in every seat colour; every file the index names is there', () => {
		expect(ART.get('follower')?.seats).toBe(true);
		expect(ART.get('herder')?.seats).toBe(true);
		for (const [id, s] of Object.entries(ART.sprites)) {
			const seats = s.seats ? [0, 1, 2, 3, 4, 5, 6, 7] : [null];
			for (const seat of seats) {
				const file = ART.href(id, seat).replace('/art/marchwall/px/', '');
				expect(existsSync(dir + file), file).toBe(true);
			}
		}
	});
});
