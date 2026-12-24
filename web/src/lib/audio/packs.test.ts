import { expect, test } from 'bun:test';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BRIARWOOD_SOUNDS } from '../games/briarwood/sound-ids.js';
import { COLOSSI_SOUNDS } from '../games/colossi/sound-ids.js';
import { DRIFTWAKE_SOUNDS } from '../games/driftwake/sound-ids.js';
import { EMBERHOLM_SOUNDS } from '../games/emberholm/sound-ids.js';
import { HEDGEROW_SOUNDS } from '#lib/games/hedgerow/sound-ids.js';
import { MAINLINE_SOUNDS } from '#lib/games/mainline/sound-ids.js';
import { MARCHWALL_SOUNDS } from '../games/marchwall/sound-ids.js';
import { QUAYSIDE_SOUNDS } from '../games/quayside/sound-ids.js';
import { UI_SOUNDS } from './ids.js';
import { TAPROOM_SOUNDS } from '#lib/games/taproom/sound-ids.js';
import { baseId } from './sfx.js';
import type { Manifest } from './manifest.js';

const dir = join(import.meta.dir, '../../../static/sfx');
const read = (pack: string) =>
	JSON.parse(readFileSync(join(dir, pack, 'manifest.json'), 'utf8')) as Manifest;

for (const [pack, ids] of [
	['ui', UI_SOUNDS],
	['emberholm', EMBERHOLM_SOUNDS],
	['quayside', QUAYSIDE_SOUNDS],
	['briarwood', BRIARWOOD_SOUNDS],
	['marchwall', MARCHWALL_SOUNDS],
	['driftwake', DRIFTWAKE_SOUNDS],
	['taproom', TAPROOM_SOUNDS],
	['mainline', MAINLINE_SOUNDS],
	['colossi', COLOSSI_SOUNDS],
	['hedgerow', HEDGEROW_SOUNDS]
] as const)
	test(`the ${pack} pack has exactly its sounds, files that exist, and no overlaps`, () => {
		const m = read(pack);
		const names = Object.keys(m.sprites);
		expect([...new Set(names.map(baseId))].sort()).toEqual([...ids].sort());
		// variants are numbered from 1 with no gaps, and a sound has either variants or none
		for (const id of ids) {
			const vs = names.filter((n) => baseId(n) === id);
			if (vs.length > 1) expect(vs.sort()).toEqual(vs.map((_, i) => `${id}#${i + 1}`).sort());
			else expect(vs).toEqual([id]);
		}
		for (const f of Object.values(m.files)) expect(existsSync(join(dir, pack, f))).toBe(true);
		const spans = Object.values(m.sprites).sort((a, b) => a.start - b.start);
		spans.forEach((s, i) => {
			expect(s.dur).toBeGreaterThan(0);
			if (i > 0) expect(s.start).toBeGreaterThanOrEqual(spans[i - 1].start + spans[i - 1].dur);
		});
	});

test('packs are within their budget', () => {
	for (const pack of ['ui', 'briarwood'])
		expect(Bun.file(join(dir, pack, `${pack}.ogg`)).size).toBeLessThan(600_000);
});
