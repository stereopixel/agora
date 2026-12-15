import { describe, expect, test } from 'bun:test';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { FX, FX_MIN_SCALE, fxScale, fxSmooth, lifeOf, seedOf, type FxId } from './fx.js';
import { MATERIALS, ramp } from './palettes.js';
import { clearFrame, createFrame, createFx, type FxModule } from './vendor/pixelfx/core/index.js';

const here = import.meta.dir;
const pathOf = (src: string) =>
	src.includes('/')
		? join(here, 'vendor/pixelfx/fx', `${src}.js`)
		: join(here, 'effects', `${src}.js`);
const load = async (id: FxId) => (await import(pathOf(FX[id].src))) as FxModule;

/** Runs an effect headless to its end, the pixels of every frame. */
async function run(id: FxId, opts: Record<string, unknown> = {}) {
	const mod = await load(id);
	const [w, h] = mod.meta.size;
	const fx = createFx(mod, {
		...FX[id].opts,
		...opts,
		x: mod.meta.origin[0],
		y: mod.meta.origin[1]
	});
	const f = createFrame(w, h);
	const frames: Uint32Array[] = [];
	const end = Math.min(lifeOf(id, mod), 6000) / 1000;
	let slowest = 0;
	for (let t = 0; t < end && !fx.done(); t += 1 / 30) {
		const a = performance.now();
		clearFrame(f);
		fx.update(1 / 30);
		fx.draw(f);
		if (frames.length > 3) slowest = Math.max(slowest, performance.now() - a);
		frames.push(f.color.slice());
	}
	return { frames, slowest, mod };
}

describe('the registry', () => {
	test('every effect is on disk, sized, and has a length', async () => {
		for (const id of Object.keys(FX) as FxId[]) {
			expect(existsSync(pathOf(FX[id].src))).toBe(true);
			const { meta } = await load(id);
			expect(meta.size[0]).toBeGreaterThan(0);
			expect(meta.duration).toBeGreaterThan(0);
			// a loop must be cut, or it would never end
			if (meta.loop) expect(FX[id].cut).toBeGreaterThan(0);
		}
	});

	test('a tint goes into an option the effect has', async () => {
		for (const id of Object.keys(FX) as FxId[]) {
			const t = FX[id].tint;
			if (t) expect(Object.keys((await load(id)).meta.options ?? {})).toContain(t);
		}
	});
});

describe('drawing', () => {
	test('the same seed draws the same pixels; another seed, others', async () => {
		const a = await run('claw', { seed: 7 });
		const b = await run('claw', { seed: 7 });
		const c = await run('claw', { seed: 8 });
		expect(a.frames.map((f) => f.join())).toEqual(b.frames.map((f) => f.join()));
		expect(a.frames.map((f) => f.join())).not.toEqual(c.frames.map((f) => f.join()));
	});

	test('every effect draws something, and in time', async () => {
		for (const id of Object.keys(FX) as FxId[]) {
			const { frames, slowest } = await run(id, { seed: 3, value: 2 });
			expect(frames.some((f) => f.some((p) => p !== 0))).toBe(true);
			// pixelfx's budget is 2 ms; a test runner is slower and noisier, so allow some room
			expect(slowest).toBeLessThan(12);
		}
	});
});

describe('helpers', () => {
	test('a seed is stable and never 0', () => {
		expect(seedOf(12, 1)).toBe(seedOf(12, 1));
		expect(seedOf(12, 1)).not.toBe(seedOf(12, 2));
		for (let i = 0; i < 50; i++) expect(seedOf(i)).toBeGreaterThan(0);
	});

	test('whole device pixels, shrinking with the art only when it is under one', () => {
		expect(fxScale(0.8)).toBe(1);
		expect(fxScale(1.2, 2)).toBe(2);
		expect(fxScale(1.5, 3)).toBe(5);
		// a board zoomed far out: the effect shrinks with its tile, down to a floor
		expect(fxScale(0.5)).toBe(0.5);
		expect(fxScale(0.1)).toBe(FX_MIN_SCALE);
		expect(fxSmooth(fxScale(0.5))).toBe(true);
		expect(fxSmooth(fxScale(2))).toBe(false);
	});

	test('a loop lives as long as its cut', async () => {
		expect(lifeOf('beam', await load('beam'))).toBe(FX.beam.cut ?? 0);
		expect(lifeOf('spark', await load('spark'))).toBeCloseTo(500, -1);
	});

	test('a seat’s ramp goes dark to bright around its colour', () => {
		const r = ramp('#2f8fcc');
		expect(r).toHaveLength(5);
		expect(r[3]).toBe('#2f8fcc');
		const lum = (h: string) =>
			parseInt(h.slice(1, 3), 16) + parseInt(h.slice(3, 5), 16) + parseInt(h.slice(5, 7), 16);
		expect(r.map(lum)).toEqual([...r.map(lum)].sort((a, b) => a - b));
		expect(ramp('not a colour')).toEqual([...MATERIALS.ink]);
	});
});
