import { describe, expect, test } from 'bun:test';
import { DEFAULT_MUSIC, parseLevel, parseRepeats } from './levels.js';
import { DUCK, MUSIC, follow, musicGain, shuffled, type MusicState } from './music.js';

const on: MusicState = { sound: true, level: 0.5, hidden: false, unlocked: true, ducked: false };

describe('music level', () => {
	test('follows its setting and dips under a story', () => {
		expect(musicGain(on)).toBe(0.5);
		expect(musicGain({ ...on, ducked: true })).toBeCloseTo(0.5 * DUCK);
	});

	test('nothing plays (or downloads) when off, hidden or before a tap', () => {
		for (const off of [{ sound: false }, { hidden: true }, { unlocked: false }, { level: 0 }])
			expect(musicGain({ ...on, ...off })).toBe(0);
	});

	test('a stored level is clamped; a broken one is the default', () => {
		expect(parseLevel('0.3', 1)).toBe(0.3);
		expect(parseLevel('0', 1)).toBe(0);
		expect(parseLevel('7', 0.2)).toBe(1);
		for (const raw of [null, '', 'loud'])
			expect(parseLevel(raw, DEFAULT_MUSIC)).toBe(DEFAULT_MUSIC);
	});

	test('stored repeats keep only strings', () => {
		expect(parseRepeats('{"briarwood":"bard","x":3}')).toEqual({ briarwood: 'bard' });
		for (const raw of [null, 'nope', '[1]', '7']) expect(parseRepeats(raw)).toEqual({});
	});
});

describe('playing in turn', () => {
	const tracks = MUSIC.briarwood;

	test('an order holds every track once', () => {
		const order = shuffled(tracks, () => 0);
		expect(order).not.toEqual([...tracks]);
		expect(new Set(order)).toEqual(new Set(tracks));
	});

	test('one follows another, round and round; a repeated one follows itself', () => {
		expect(follow(tracks, null, undefined)).toBe(tracks[0]!);
		expect(follow(tracks, tracks[0]!, undefined)).toBe(tracks[1]!);
		expect(follow(tracks, tracks.at(-1)!, undefined)).toBe(tracks[0]!);
		expect(follow(tracks, tracks[0]!, tracks[2]!.id)).toBe(tracks[2]!);
		expect(follow(tracks, tracks[0]!, 'gone')).toBe(tracks[1]!);
	});
});

describe('every game', () => {
	const root = `${import.meta.dir}/../../../static`;

	test('has music of its own, each track once and within 5 MB', () => {
		for (const tracks of Object.values(MUSIC)) {
			const ids = tracks.map((t) => t.id);
			expect(ids.length).toBeGreaterThanOrEqual(3);
			expect(new Set(ids).size).toBe(ids.length);
			for (const t of tracks) {
				const size = Bun.file(root + t.src).size;
				expect(size, t.src).toBeGreaterThan(100_000);
				expect(size, t.src).toBeLessThan(5_000_000);
			}
		}
	});
});
