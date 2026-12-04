import { expect, test } from 'bun:test';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BRIARWOOD_SOUNDS } from '../games/briarwood/sound-ids.js';
import { DRIFTWAKE_SOUNDS } from '../games/driftwake/sound-ids.js';
import { EMBERHOLM_SOUNDS } from '../games/emberholm/sound-ids.js';
import { QUAYSIDE_SOUNDS } from '../games/quayside/sound-ids.js';
import { UI_SOUNDS } from './ids.js';
import type { Manifest } from './manifest.js';

const dir = join(import.meta.dir, '../../../static/sfx');
const read = (pack: string) =>
	JSON.parse(readFileSync(join(dir, pack, 'manifest.json'), 'utf8')) as Manifest;

for (const [pack, ids] of [
	['ui', UI_SOUNDS],
	['emberholm', EMBERHOLM_SOUNDS],
	['quayside', QUAYSIDE_SOUNDS],
	['briarwood', BRIARWOOD_SOUNDS],
	['driftwake', DRIFTWAKE_SOUNDS]
] as const)
	test(`the ${pack} pack has exactly its sounds, files that exist, and no overlaps`, () => {
		const m = read(pack);
		expect(Object.keys(m.sprites).sort()).toEqual([...ids].sort());
		for (const f of Object.values(m.files)) expect(existsSync(join(dir, pack, f))).toBe(true);
		const spans = Object.values(m.sprites).sort((a, b) => a.start - b.start);
		spans.forEach((s, i) => {
			expect(s.dur).toBeGreaterThan(0);
			if (i > 0) expect(s.start).toBeGreaterThanOrEqual(spans[i - 1].start + spans[i - 1].dur);
		});
	});
