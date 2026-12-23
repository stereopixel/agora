import { describe, expect, test } from 'bun:test';
import { existsSync } from 'node:fs';
import { LAYOUTS } from '#lib/engine/marchwall.js';
import { SKINS } from '#lib/skins/catalog.js';
import { artRoot } from '#lib/skins/art.js';
import { tileRender } from './geometry.js';
import { followerHref, landHref, tileHref } from './px.js';

const staticDir = new URL('../../../../static', import.meta.url).pathname;
const has = (url: string) => existsSync(staticDir + url);
/** Every art set a Marchwall skin names: each must be built whole (`just art-marchwall <art>`).
 * Checked where it is built (or pulled: `just art-pull`); the sets aren't in git. */
const sets = SKINS.filter((s) => s.game === 'marchwall' && s.art)
	.map((s) => s.art!)
	.filter((art) => existsSync(`${staticDir}/art/marchwall/${art}`));

describe.each(sets)('marchwall art set %s', (art) => {
	const root = artRoot('marchwall', art);

	test('every layout in all four turns has its ground and up art at 1x and 2x', () => {
		expect(has(landHref(root)), landHref(root)).toBe(true);
		expect(has(`${root}/preview.webp`), 'preview').toBe(true);
		const ids = LAYOUTS.flatMap((_, layout) => [0, 1, 2, 3].map((rot) => tileRender(layout, rot)));
		for (const id of ids) {
			for (const up of [false, true]) {
				for (const hd of [false, true]) {
					const f = tileHref(root, id, up, hd);
					expect(has(f), f).toBe(true);
				}
			}
		}
	});

	test('every figure exists in all eight seat colours', () => {
		for (const job of ['road', 'field', 'priory', 'town'] as const)
			for (let seat = 0; seat < 8; seat++) {
				const f = followerHref(root, seat, job);
				expect(has(f), f).toBe(true);
			}
	});
});

test('every set shows a figure per job, from this site or the bucket', () => {
	const figures = (root: string) =>
		(['road', 'field', 'priory', 'town'] as const).map(
			(job) => followerHref(root, 1, job).match(/followers\/(\w+)\./)![1]
		);
	const posed = ['follower', 'farmer', 'monk', 'knight'];
	expect(figures('/art/marchwall/storybook')).toEqual(posed);
	expect(figures('https://art.example/marchwall/steampunk/f089897c92')).toEqual(posed);
});
