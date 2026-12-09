import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { FX_SOUNDS } from '../audio/ids.js';
import type { Manifest } from '../audio/manifest.js';
import { baseId } from '../audio/sfx.js';
import { TOUCH_GAIN, diceCues } from './dice-cues.js';
import { TOUCHES, pose } from './effects/dice.js';
import { FX, lifeOf, type FxId } from './fx.js';
import type { FxModule } from './vendor/pixelfx/core/index.js';

const pathOf = (src: string) =>
	src.includes('/')
		? join(import.meta.dir, 'vendor/pixelfx/fx', `${src}.js`)
		: join(import.meta.dir, 'effects', `${src}.js`);
const loadFx = async (id: FxId) => (await import(pathOf(FX[id].src))) as FxModule;

const pack = JSON.parse(
	readFileSync(join(import.meta.dir, '../../../static/sfx/fx/manifest.json'), 'utf8')
) as Manifest;
const packed = new Set(Object.keys(pack.sprites).map(baseId));

describe('effect sounds', () => {
	test('every sound an effect names is in the fx pack, and starts while the effect is alive', async () => {
		for (const [id, def] of Object.entries(FX) as [FxId, (typeof FX)[FxId]][]) {
			const life = lifeOf(id, await loadFx(id));
			for (const s of def.sound ?? []) {
				expect(FX_SOUNDS).toContain(s.id);
				expect(packed.has(s.id)).toBe(true);
				expect(s.at).toBeGreaterThanOrEqual(0);
				expect(s.at * 1000).toBeLessThan(life);
			}
		}
	});

	test('every fx sound is used by an effect or the dice', () => {
		const used = new Set<string>(['dice.clack']);
		for (const def of Object.values(FX)) for (const s of def.sound ?? []) used.add(s.id);
		expect([...used].sort()).toEqual([...FX_SOUNDS].sort());
	});
});

describe('dice sounds', () => {
	test('a clack on each frame the die strikes the table, dying away', () => {
		const spin: [number, number, number] = [1, 2, 3];
		for (const t of TOUCHES) {
			// just before: in the air; at the touch: on the table
			expect(pose(t - 0.02, spin).y).toBeLessThan(pose(t, spin).y + 1e-6);
			expect(Math.abs(pose(t, spin).y)).toBeLessThan(0.5);
		}
		const cues = diceCues(1);
		expect(cues.map((c) => c.delay)).toEqual([...TOUCHES]);
		expect(cues.map((c) => c.gain)).toEqual([...TOUCH_GAIN]);
	});

	test('two dice: one heard on each side, both heard though they land together', () => {
		const cues = diceCues(2);
		expect(cues).toHaveLength(TOUCHES.length * 2);
		expect(new Set(cues.map((c) => c.pan))).toEqual(new Set([-0.3, 0.3]));
		expect(cues.every((c) => c.gap === 0)).toBe(true);
	});
});
