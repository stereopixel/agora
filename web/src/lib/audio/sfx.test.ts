import { describe, expect, test } from 'bun:test';
import { OTHERS, panFor, throttle } from './cue.js';
import { Sfx, type Backend } from './sfx.js';
import type { Manifest } from './manifest.js';

const manifest: Manifest = {
	pack: 'ui',
	files: { ogg: 'ui.ogg', mp3: 'ui.mp3' },
	sprites: { 'ui.tap': { start: 0, dur: 0.1 }, 'ui.turn': { start: 0.2, dur: 1 } }
};

function rig(over: { on?: boolean; volume?: number } = {}) {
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
			json: async () => manifest,
			bytes: async () => new ArrayBuffer(1)
		},
		enabled: () => state.on,
		volume: () => state.volume,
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
