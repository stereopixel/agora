import { describe, expect, test } from 'bun:test';
import { existsSync } from 'node:fs';
import { LAYOUTS } from '#lib/engine/marchwall.js';
import { CROSSROADS, TOWN } from '#lib/games/marchwall/closeups.js';
import { SKINS } from './catalog.js';
import { closeUpsOf } from './closeups.js';

const staticDir = new URL('../../../static', import.meta.url).pathname;
const looks = SKINS.filter((s) => s.art);

describe.each(looks.map((s) => [s.id, s] as const))('close-ups of %s', (_, s) => {
	test('three scenes, each 8:5 and named', () => {
		const all = closeUpsOf(s.game, s.art);
		expect(all).toHaveLength(3);
		expect(new Set(all.map((c) => c.id)).size).toBe(3);
		for (const c of all) expect(c.view[2] / c.view[3]).toBeCloseTo(1.6, 2);
	});
	// the sets aren't in git: checked where they are built or pulled
	test.if(existsSync(`${staticDir}/art/${s.game}/${s.art}`))('every picture exists', () => {
		for (const hd of [false, true])
			for (const c of closeUpsOf(s.game, s.art, hd))
				for (const src of [c.back, ...c.pics.map((p) => p.src)])
					if (src) expect(existsSync(staticDir + src.split('?')[0]), src).toBe(true);
	});
});

test.each([
	['town', TOWN],
	['crossroads', CROSSROADS]
] as const)('the %s is laid as the rules allow: touching sides match', (_, laid) => {
	const side = (l: (typeof laid)[number], d: number) =>
		LAYOUTS.find((t) => t.id === l[2])!.sides[(d - l[3] + 4) % 4];
	for (const l of laid) {
		const east = laid.find((o) => o[0] === l[0] + 1 && o[1] === l[1]);
		const south = laid.find((o) => o[0] === l[0] && o[1] === l[1] + 1);
		if (east) expect(side(east, 3), `${l} | ${east}`).toBe(side(l, 1));
		if (south) expect(side(south, 0), `${l} / ${south}`).toBe(side(l, 2));
	}
});
