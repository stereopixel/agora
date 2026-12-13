import { describe, expect, test } from 'bun:test';
import { DEFAULT_MIX, parseChoices, parseMix } from './mix.js';
import {
	ALL_TRACKS,
	AMBIENCES,
	BEDS,
	DEFAULT_AMBIENCE,
	DUCK,
	bedGains,
	playlist,
	resolveAmbience,
	type BedState
} from './beds.js';

const base: BedState = {
	sound: true,
	volume: 0.8,
	mix: { fx: 1, ui: 1, amb: 0.5, music: 0.5 },
	hidden: false,
	unlocked: true,
	ducked: false
};

describe('beds', () => {
	test('loops follow the master volume and their channel', () => {
		expect(bedGains(base)).toEqual({ amb: 0.4, music: 0.4 });
		expect(bedGains({ ...base, ducked: true }).music).toBeCloseTo(0.4 * DUCK);
		expect(bedGains({ ...base, ducked: true }).amb).toBe(0.4);
	});

	test('nothing plays (or downloads) when sound is off, the page hidden, or before a tap', () => {
		for (const off of [{ sound: false }, { hidden: true }, { unlocked: false }])
			expect(bedGains({ ...base, ...off })).toEqual({ amb: 0, music: 0 });
		expect(bedGains({ ...base, mix: { ...base.mix, music: 0 } }).music).toBe(0);
	});

	test('every bed and ambience names files that exist', () => {
		const root = `${import.meta.dir}/../../../static`;
		for (const a of AMBIENCES)
			for (const ext of ['ogg', 'mp3'])
				expect(Bun.file(`${root}${a.src}.${ext}`).size).toBeGreaterThan(0);
		for (const bed of Object.values(BEDS)) {
			if (bed.amb) expect(resolveAmbience(AMBIENCES, bed.amb, undefined)).not.toBeNull();
			for (const p of (bed.music ?? []).map((t) => t.src))
				for (const ext of ['ogg', 'mp3'])
					expect(Bun.file(`${root}${p}.${ext}`).size).toBeGreaterThan(0);
		}
	});
});

describe('ambience tracks', () => {
	test('ambience ids are unique and none is the default sentinel', () => {
		const ids = AMBIENCES.map((a) => a.id);
		expect(new Set(ids).size).toBe(ids.length);
		expect(ids).not.toContain(DEFAULT_AMBIENCE);
	});

	test('an explicit pick plays that ambience; otherwise the game default', () => {
		expect(resolveAmbience(AMBIENCES, 'woodland', 'harbour')).toBe('/sfx/quayside/amb');
		expect(resolveAmbience(AMBIENCES, 'woodland', DEFAULT_AMBIENCE)).toBe('/sfx/briarwood/amb');
		expect(resolveAmbience(AMBIENCES, 'woodland', undefined)).toBe('/sfx/briarwood/amb');
		expect(resolveAmbience(AMBIENCES, 'woodland', 'gone')).toBe('/sfx/briarwood/amb');
		expect(resolveAmbience(AMBIENCES, undefined, undefined)).toBeNull();
	});
});

describe('music tracks', () => {
	const tracks = BEDS.briarwood!.music!;

	test('a kept track plays alone; otherwise every track in turn from the start given', () => {
		expect(playlist(tracks, 'bard', 3)).toEqual(['/music/briarwood/bard']);
		const all = playlist(tracks, ALL_TRACKS, 2);
		expect(all[0]).toBe(tracks[2].src);
		expect(new Set(all)).toEqual(new Set(tracks.map((t) => t.src)));
		expect(playlist(tracks, 'gone', -1)[0]).toBe(tracks.at(-1)!.src);
	});

	test('track ids are unique and none is the all-tracks choice', () => {
		for (const bed of Object.values(BEDS)) {
			const ids = (bed.music ?? []).map((t) => t.id);
			expect(new Set(ids).size).toBe(ids.length);
			expect(ids).not.toContain(ALL_TRACKS);
		}
	});

	test('stored choices keep only strings', () => {
		expect(parseChoices('{"briarwood":"bard","x":3}')).toEqual({ briarwood: 'bard' });
		for (const raw of [null, 'nope', '[1]', '7']) expect(parseChoices(raw)).toEqual({});
	});
});

describe('channel levels', () => {
	test('music starts off and the rest start on', () => {
		expect(DEFAULT_MIX.music).toBe(0);
		expect(DEFAULT_MIX.fx).toBeGreaterThan(0);
		expect(DEFAULT_MIX.amb).toBeGreaterThan(0);
	});

	test('stored levels are read back clamped; anything broken is its default', () => {
		expect(parseMix(null)).toEqual({ ...DEFAULT_MIX });
		expect(parseMix('not json')).toEqual({ ...DEFAULT_MIX });
		expect(parseMix('{"music":0.3,"fx":7,"ui":"loud"}')).toEqual({
			...DEFAULT_MIX,
			music: 0.3,
			fx: 1
		});
	});
});
