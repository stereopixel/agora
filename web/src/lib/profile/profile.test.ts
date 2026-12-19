import { describe, expect, test } from 'bun:test';
import { AVATAR_COUNTS, encodeAvatar, parseAvatar, randomAvatar } from './avatar.js';
import { cleanProfile, cleanText, MAX_MOTTO, MAX_PINS } from './clean.js';
import { earnedFrom, statsFor, type HistoryEntry } from './history.js';
import { ACHIEVEMENTS, titlesFor, STARTER_TITLES } from './achievements.js';
import { entryFor } from './record.js';
import type { RoomState } from '#lib/protocol/room.js';

describe('avatar codes', () => {
	test('round trip', () => {
		const parts = { shape: 3, palette: 11, pattern: 7, emblem: 20, trim: 2 };
		expect(parseAvatar(encodeAvatar(parts))).toEqual(parts);
	});
	test('every random avatar parses', () => {
		let seed = 1;
		const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
		for (let i = 0; i < 500; i++) expect(parseAvatar(randomAvatar(rand))).not.toBeNull();
	});
	test('parts out of range, other versions and junk are refused', () => {
		expect(parseAvatar(`${AVATAR_COUNTS.shape}.0.0.0.0`)).toBeNull();
		expect(parseAvatar(`0.0.0.${AVATAR_COUNTS.emblem}.0`)).toBeNull();
		expect(parseAvatar('v2.0.0.0.0.0')).toBeNull();
		expect(parseAvatar('0.0.0.0')).toBeNull();
		expect(parseAvatar('0.0.0.0.0.0')).toBeNull();
		expect(parseAvatar('-1.0.0.0.0')).toBeNull();
		expect(parseAvatar('<svg onload=x>')).toBeNull();
		expect(parseAvatar(42)).toBeNull();
		expect(parseAvatar('0.0.0.0.0')).not.toBeNull();
	});
});

describe('profile text', () => {
	test('strips control and direction characters, links and runs of spaces', () => {
		expect(cleanText('a‮b\u0000c​d', 40)).toBe('abcd');
		expect(cleanText('  two   words\n\nhere ', 40)).toBe('two words here');
		expect(cleanText('join https://evil.example/x now', 40)).toBe('join now');
		expect(cleanText('see www.evil.example', 40)).toBe('see');
		expect(cleanText(7, 40)).toBe('');
	});
	test('caps length', () => {
		expect(cleanText('x'.repeat(100), MAX_MOTTO)).toHaveLength(MAX_MOTTO);
	});
	test('a received profile keeps only what checks out', () => {
		const p = cleanProfile(
			{
				name: '',
				avatar: 'v9.bad',
				title: 'T'.repeat(80),
				motto: 'hi‮',
				pins: [
					'quayside.dealer',
					'quayside.dealer',
					'BAD id',
					5,
					'quayside.win',
					'emberholm.win',
					'quayside.full'
				],
				extra: 'ignored'
			},
			'Seat 2'
		);
		expect(p).toEqual({
			name: 'Seat 2',
			avatar: '',
			title: 'T'.repeat(32),
			motto: 'hi',
			pins: ['quayside.dealer', 'quayside.win']
		});
		expect(p.pins.length).toBeLessThanOrEqual(MAX_PINS);
		expect(cleanProfile(null, 'P')).toEqual({
			name: 'P',
			avatar: '',
			title: '',
			motto: '',
			pins: []
		});
	});
});

const entry = (
	id: string,
	result: HistoryEntry['result'],
	extra: Partial<HistoryEntry> = {}
): HistoryEntry => ({
	id,
	game: 'emberholm',
	expansions: [],
	at: Number(id.slice(1)),
	length: 1,
	practice: false,
	me: 0,
	seats: [
		{ name: 'me', avatar: '', bot: false, score: 1, place: result === 'won' ? 1 : 3 },
		{ name: 'b', avatar: '', bot: false, score: 2, place: 2 }
	],
	result,
	earned: [],
	...extra
});

describe('stats', () => {
	// Newest first, as listGames returns them.
	const h = [
		entry('e9', 'won'),
		entry('e8', 'won'),
		entry('e7', 'placed'),
		entry('e6', 'won'),
		entry('e5', 'won'),
		entry('e4', 'won'),
		entry('e3', 'left'),
		entry('e2', 'void'),
		entry('e1', 'won', { practice: true })
	];
	test('counts real games only, with streaks', () => {
		const s = statsFor(h, 'emberholm');
		expect(s.played).toBe(7);
		expect(s.won).toBe(5);
		expect(s.rate).toBeCloseTo(5 / 7);
		expect(s.bestStreak).toBe(3);
		expect(s.streak).toBe(2);
		expect(s.meanPlace).toBeCloseTo((1 + 1 + 3 + 1 + 1 + 1) / 6);
	});
	test('nothing played', () => {
		expect(statsFor([], 'quayside')).toMatchObject({ played: 0, rate: null, meanPlace: null });
	});
	test('cross-game achievements', () => {
		const ten = Array.from({ length: 10 }, (_, i) => entry(`e${i + 1}`, 'placed'));
		expect(earnedFrom(ten, ['emberholm', 'quayside'])).toEqual(['any.ten']);
		expect(earnedFrom(ten.slice(1), ['emberholm'])).toEqual(['any.tour']);
		expect(
			earnedFrom([entry('e1', 'won', { earned: ['quayside.win', 'made.up'] })], ['quayside'])
		).toEqual(['quayside.win']);
	});
	test('titles unlock with achievements', () => {
		expect(titlesFor([])).toEqual(STARTER_TITLES);
		expect(titlesFor(['quayside.win'])).toContain('Harbour Baron');
		expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(ACHIEVEMENTS.length);
	});
});

describe('recording a finished game', () => {
	const base = {
		phase: 'playing',
		seat: 1,
		room: { code: 'ABCDE', id: 'room-1', game: 'emberholm', seats: 4, config: {} },
		players: [0, 1, 2, 3].map((seat) => ({
			seat,
			name: `P${seat}`,
			online: true,
			bot: seat === 3,
			token: '',
			profile: seat === 1 ? { avatar: '0.0.0.0.0', title: '', motto: '', pins: [] } : undefined
		}))
	};
	const outcome = [
		{ seat: 1, score: 20, rank: 1 },
		{ seat: 0, score: 40, rank: 2 },
		{ seat: 2, score: 60, rank: 3 },
		{ seat: 3, score: 101, rank: 4 }
	];
	const done = (stage: object, achievements: string[][] = []) =>
		({
			...base,
			snapshot: {
				stage: {
					kind: 'done',
					reason: null,
					cheaters: [],
					abandoned: [],
					noContest: false,
					...stage
				},
				public: { outcome },
				achievements
			}
		}) as unknown as RoomState;

	test('a clean finish records places and the engine’s achievements', () => {
		const e = entryFor(
			done({}, [[], ['emberholm.win', 'emberholm.bogus', 'quayside.win'], [], []]),
			{
				practice: false,
				startedAt: 1000,
				now: 61_000
			}
		)!;
		expect(e.id).toBe('room-1');
		expect(e.result).toBe('won');
		expect(e.earned).toEqual(['emberholm.win']);
		expect(e.length).toBe(60_000);
		expect(e.seats[1]).toEqual({
			name: 'P1',
			avatar: '0.0.0.0.0',
			bot: false,
			score: 20,
			place: 1
		});
		expect(e.seats[3]!.bot).toBe(true);
	});

	test('practice, forfeits and no-contest earn nothing', () => {
		const ach = [[], ['emberholm.win'], [], []];
		expect(entryFor(done({}, ach), { practice: true, startedAt: null })!.earned).toEqual([]);
		const left = entryFor(done({ abandoned: [1] }, ach), { practice: false, startedAt: null })!;
		expect(left.result).toBe('left');
		expect(left.earned).toEqual([]);
		const other = entryFor(done({ abandoned: [2] }, ach), { practice: false, startedAt: null })!;
		expect(other.result).toBe('void');
		expect(
			entryFor(done({ noContest: true }, ach), { practice: false, startedAt: null })!.result
		).toBe('void');
	});

	test('nothing while the game runs', () => {
		const running = {
			...done({}),
			snapshot: { stage: { kind: 'playing' } }
		} as unknown as RoomState;
		expect(entryFor(running, { practice: false, startedAt: null })).toBeNull();
	});
});
