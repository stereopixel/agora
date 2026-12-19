import { describe, expect, test } from 'bun:test';
import {
	choicesWith,
	expansionsOf,
	gameInfo,
	seatRange,
	seatsOf,
	tableTitle,
	withExpansions
} from './index.js';
import { entryFor } from '#lib/profile/record.js';
import { EXPANSION_RULES } from '#lib/games/rules.js';
import { SCENARIO_RULES } from './tidewild.js';
import type { RoomState } from '#lib/protocol/room.js';

const eh = gameInfo('emberholm')!;

describe('expansions', () => {
	test('the base game has every expansion off', () => {
		expect(expansionsOf(eh, {})).toEqual([]);
		expect(tableTitle(eh, {})).toBe('Emberholm');
		expect(withExpansions(eh, {}, {})).toEqual({ ashfleet: false, tidewild: null });
		expect(withExpansions(eh, { ashfleet: true }, {})).toEqual({ ashfleet: false, tidewild: null });
		expect(seatRange(eh, [])).toEqual([3, 6]);
	});

	test('each expansion travels as its own config key and names the table', () => {
		const c = withExpansions(eh, {}, { ashfleet: true, nonsense: true });
		expect(c).toEqual({ ashfleet: true, tidewild: null });
		expect(expansionsOf(eh, c).map((x) => x.name)).toEqual(['Ashfleet']);
		expect(tableTitle(eh, c)).toBe('Emberholm · Ashfleet');
		expect(eh.describe(c, 4)).toContain('13');
		expect(eh.describe(c, 6)).toContain('larger island');
		// One with scenarios carries the scenario's id, and names it.
		const t = withExpansions(eh, {}, { ashfleet: true, tidewild: 'fogbound' });
		expect(t).toEqual({ ashfleet: true, tidewild: 'fogbound' });
		expect(tableTitle(eh, t)).toBe('Emberholm · Ashfleet + Tidewild: Fogbound');
		expect(withExpansions(eh, {}, { tidewild: 'nonsense' })).toEqual({
			ashfleet: false,
			tidewild: 'newShores'
		});
		expect(eh.describe({ tidewild: 'newShores' }, 4)).toContain('14');
		// Games without expansions have none.
		expect(expansionsOf(gameInfo('quayside')!, { ashfleet: true })).toEqual([]);
	});

	test('two expansions together: both named, the combined points, a rules page', () => {
		const info = gameInfo('emberholm')!;
		const both = withExpansions(info, {}, { ashfleet: true, tidewild: 'true' });
		expect(both).toEqual({ ashfleet: true, tidewild: 'newShores' });
		expect(tableTitle(info, both)).toBe('Emberholm · Ashfleet + Tidewild: New Shores');
		expect(info.describe(both, 4)).toContain(
			`first to ${SCENARIO_RULES.newShores.winWithAshfleet}`
		);
		expect(info.describe({ tidewild: 'newShores' }, 4)).toContain(
			`first to ${SCENARIO_RULES.newShores.winPoints}`
		);
		// A scenario that can't be played beside Ashfleet gives way to the first that can.
		expect(withExpansions(info, {}, { tidewild: 'wolfKeeps' })).toEqual({
			ashfleet: false,
			tidewild: 'wolfKeeps'
		});
		expect(withExpansions(info, {}, { ashfleet: true, tidewild: 'wolfKeeps' })).toEqual({
			ashfleet: true,
			tidewild: 'newShores'
		});
		const tide = info.expansions!.find((x) => x.id === 'tidewild')!;
		expect(choicesWith(tide, ['ashfleet']).map((c) => c.id)).not.toContain('wolfKeeps');
		expect(choicesWith(tide, []).length).toBe(tide.choices!.length);
		// Every combo names expansions the game has, and has its rules page.
		for (const c of info.combos ?? []) {
			expect(c.ids.every((id) => info.expansions?.some((x) => x.id === id))).toBe(true);
			expect(EXPANSION_RULES.emberholm?.[c.id]).toBeDefined();
		}
	});

	test('history records the expansions played', () => {
		const rs = {
			seat: 0,
			players: [0, 1, 2].map((s) => ({ seat: s, name: `P${s}`, bot: false })),
			room: { id: 'r1', game: 'emberholm', seats: 3, config: { ashfleet: true } },
			snapshot: {
				stage: { kind: 'done', reason: null, cheaters: [], abandoned: [], noContest: false },
				public: {
					outcome: [
						{ seat: 0, score: 13, rank: 1 },
						{ seat: 1, score: 8, rank: 2 },
						{ seat: 2, score: 5, rank: 3 }
					]
				},
				achievements: [['emberholm.ashfleet.win', 'emberholm.win'], [], []]
			}
		} as unknown as RoomState;
		const e = entryFor(rs, { practice: false, startedAt: 0, now: 1000 })!;
		expect(e.expansions).toEqual(['ashfleet']);
		expect(e.result).toBe('won');
		// Only ids the site knows are kept.
		expect(e.earned).toContain('emberholm.ashfleet.win');
		const base = entryFor({ ...rs, room: { ...rs.room!, config: {} } } as RoomState, {
			practice: false,
			startedAt: 0,
			now: 1000
		})!;
		expect(base.expansions).toEqual([]);
	});
});

describe('Briarwood seats', () => {
	const bw = gameInfo('briarwood')!;
	const seats = (c: Record<string, unknown>) => seatsOf(bw, { ...bw.defaultConfig, ...c });
	test('one faction per seat', () => {
		expect(seats({})).toEqual([2, 4]);
		expect(seats({ riverfolk: true })).toEqual([2, 7]);
		expect(seats({ underworld: true })).toEqual([2, 6]);
		expect(seats({ riverfolk: true, underworld: true })).toEqual([2, 8]);
		expect(seats({ riverfolk: true, underworld: true, board: 'mountain' })).toEqual([2, 8]);
		expect(seats({ riverfolk: true, underworld: true, mech: 'rival' })).toEqual([2, 8]);
		expect(seats({ riverfolk: true, mech: 'rival' })).toEqual([2, 7]);
		expect(seats({ riverfolk: true, mech: 'coop' })).toEqual([2, 5]);
	});
});
