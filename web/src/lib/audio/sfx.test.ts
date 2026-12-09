import { describe, expect, test } from 'bun:test';
import { OTHERS, busOf, panFor, throttle, type Bus } from './cue.js';
import { Sfx, type Backend } from './sfx.js';
import type { Manifest } from './manifest.js';

const manifest: Manifest = {
	pack: 'ui',
	files: { ogg: 'ui.ogg', mp3: 'ui.mp3' },
	sprites: { 'ui.tap': { start: 0, dur: 0.1 }, 'ui.turn': { start: 0.2, dur: 1 } }
};

function rig(
	over: {
		on?: boolean;
		volume?: number;
		jitter?: number;
		mix?: (bus: Bus) => number;
		sprites?: Manifest['sprites'];
	} = {}
) {
	const played: {
		id: unknown;
		gain: number;
		pan: number;
		delay: number;
		rate: number;
		start: number;
	}[] = [];
	let clock = 0;
	const state = { on: over.on ?? true, volume: over.volume ?? 1 };
	const backend: Backend = {
		format: () => 'ogg',
		resume: async () => {},
		decode: async () => 'buf',
		play: (_b, sprite, o) => played.push({ id: _b, ...o, start: sprite.start })
	};
	const sfx = new Sfx({
		backend,
		source: {
			json: async () => (over.sprites ? { ...manifest, sprites: over.sprites } : manifest),
			bytes: async () => new ArrayBuffer(1)
		},
		enabled: () => state.on,
		volume: () => state.volume,
		mix: over.mix,
		jitter: over.jitter ?? 0,
		seed: 7,
		now: () => clock
	});
	return { sfx, played, state, tick: (s: number) => (clock += s) };
}

describe('Sfx', () => {
	test('plays nothing before its pack has loaded', () => {
		const { sfx, played } = rig();
		expect(sfx.play({ id: 'ui.tap' })).toBe(false);
		expect(played).toHaveLength(0);
	});

	test('plays a loaded sprite with the volume applied', async () => {
		const { sfx, played } = rig({ volume: 0.5 });
		await sfx.load('ui');
		expect(sfx.play({ id: 'ui.turn', gain: 0.5, pan: 2 })).toBe(true);
		expect(played).toEqual([{ id: 'buf', gain: 0.25, pan: 1, delay: 0, rate: 1, start: 0.2 }]);
	});

	test('is silent when off or at volume 0, and a bad id is ignored', async () => {
		const r = rig({ on: false });
		await r.sfx.load('ui');
		expect(r.sfx.play({ id: 'ui.tap' })).toBe(false);
		r.state.on = true;
		r.state.volume = 0;
		expect(r.sfx.play({ id: 'ui.tap' })).toBe(false);
		r.state.volume = 1;
		expect(r.sfx.play({ id: 'nope' })).toBe(false);
		expect(r.played).toHaveLength(0);
	});

	test('the same sound inside the minimum gap is skipped', async () => {
		const r = rig();
		await r.sfx.load('ui');
		expect(r.sfx.play({ id: 'ui.tap' })).toBe(true);
		r.tick(0.01);
		expect(r.sfx.play({ id: 'ui.tap' })).toBe(false);
		r.tick(0.1);
		expect(r.sfx.play({ id: 'ui.tap' })).toBe(true);
	});

	test('a sound with variants never plays the same one twice running', async () => {
		const sprites = {
			'coin#1': { start: 0, dur: 0.1 },
			'coin#2': { start: 1, dur: 0.1 },
			'coin#3': { start: 2, dur: 0.1 }
		};
		const r = rig({ sprites });
		await r.sfx.load('ui');
		expect(r.sfx.variants('coin')).toBe(3);
		for (let i = 0; i < 30; i++) {
			r.tick(1);
			expect(r.sfx.play({ id: 'coin' })).toBe(true);
		}
		const starts = r.played.map((p) => p.start);
		for (let i = 1; i < starts.length; i++) expect(starts[i]).not.toBe(starts[i - 1]);
		expect(new Set(starts).size).toBe(3);
		// seeded: another player made the same way picks the same ones
		const again = rig({ sprites });
		await again.sfx.load('ui');
		for (let i = 0; i < 30; i++) {
			again.tick(1);
			again.sfx.play({ id: 'coin' });
		}
		expect(again.played.map((p) => p.start)).toEqual(starts);
	});

	test('pitch wanders a little unless the cue sets its rate', async () => {
		const r = rig({ jitter: 0.03 });
		await r.sfx.load('ui');
		for (let i = 0; i < 20; i++) {
			r.tick(1);
			r.sfx.play({ id: 'ui.tap' });
		}
		const rates = r.played.map((p) => p.rate);
		for (const rate of rates) expect(Math.abs(rate - 1)).toBeLessThanOrEqual(0.03);
		expect(new Set(rates).size).toBeGreaterThan(1);
		r.tick(1);
		r.sfx.play({ id: 'ui.tap', rate: 1.2 });
		expect(r.played.at(-1)?.rate).toBe(1.2);
	});

	test('each channel scales its sounds under the master volume', async () => {
		const levels: Record<Bus, number> = { fx: 0.5, ui: 0, amb: 1, music: 1 };
		const r = rig({
			volume: 0.8,
			mix: (b) => levels[b],
			sprites: { ...manifest.sprites, coin: { start: 2, dur: 0.1 } }
		});
		await r.sfx.load('ui');
		expect(r.sfx.play({ id: 'ui.tap' })).toBe(false);
		expect(r.sfx.play({ id: 'coin' })).toBe(true);
		expect(r.played.at(-1)?.gain).toBeCloseTo(0.4);
		expect(r.sfx.play({ id: 'ui.turn', bus: 'fx' })).toBe(true);
		expect(busOf('ui.tap')).toBe('ui');
		expect(busOf('dice.clack')).toBe('fx');
	});

	test('cues meant to overlap get past the minimum gap', async () => {
		const r = rig();
		await r.sfx.load('ui');
		expect(r.sfx.play({ id: 'ui.tap' })).toBe(true);
		expect(r.sfx.play({ id: 'ui.tap' })).toBe(false);
		expect(r.sfx.play({ id: 'ui.tap', gap: 0 })).toBe(true);
		// a cue queued for later is judged by when it starts
		expect(r.sfx.play({ id: 'ui.tap', delay: 0.3 })).toBe(true);
	});

	test('a failed load leaves it silent and does not throw', async () => {
		const sfx = new Sfx({
			backend: {
				format: () => 'ogg',
				resume: async () => {},
				decode: async () => 1,
				play: () => {}
			},
			source: {
				json: async () => {
					throw new Error('404');
				},
				bytes: async () => new ArrayBuffer(0)
			},
			enabled: () => true,
			volume: () => 1
		});
		await sfx.load('missing');
		expect(sfx.play({ id: 'ui.tap' })).toBe(false);
	});
});

describe('cues', () => {
	test('throttle collapses repeats and caps a burst', () => {
		const ids = (cs: { id: string }[]) => cs.map((c) => c.id);
		expect(
			ids(throttle([{ id: 'a' }, { id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }]))
		).toEqual(['a', 'b', 'c']);
	});

	test('pan: you and two-player tables are centred, others spread left to right', () => {
		expect(panFor(1, 1, 4)).toBe(0);
		expect(panFor(0, 1, 2)).toBe(0);
		const pans = [2, 3, 0].map((s) => panFor(s, 1, 4));
		expect(pans).toEqual([-0.6, 0, 0.6]);
		expect(OTHERS).toBeLessThan(1);
	});
});
