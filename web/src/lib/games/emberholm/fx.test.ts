import { describe, expect, test } from 'bun:test';
import type { Event } from '#lib/engine/emberholm.js';
import { cornerAt, fxOfEvents, hexAt, seatAt, sideAt } from './fx.js';

const ids = (events: Event[]) => fxOfEvents(events).map((c) => [c.id, c.at]);

describe('fxOfEvents', () => {
	test('building only settles a little dust where the piece stands, sized to it', () => {
		expect(ids([{ type: 'built', seat: 0, piece: 'road', at: 4 }])).toEqual([
			['settle', sideAt(4)]
		]);
		expect(ids([{ type: 'built', seat: 0, piece: 'settlement', at: 9 }])).toEqual([
			['settle', cornerAt(9)]
		]);
		const city = fxOfEvents([{ type: 'built', seat: 1, piece: 'city', at: 9 }]);
		expect(city.map((c) => c.id)).toEqual(['settle']);
		expect(city[0].opts?.w).toBe(34);
	});

	test('the robber lands on its hex; a theft puffs from the robbed seat', () => {
		expect(
			ids([
				{ type: 'robber', seat: 0, hex: 7 },
				{ type: 'took', seat: 0, from: 2, got: true }
			])
		).toEqual([
			['thud', hexAt(7)],
			['poof', seatAt(2)]
		]);
		expect(ids([{ type: 'took', seat: 0, from: 2, got: false }])).toEqual([]);
	});

	test('a bonus taken glows on its holder; one set aside shows nothing', () => {
		expect(ids([{ type: 'bonus', bonus: 'road', seat: 3 }])).toEqual([['beam', seatAt(3)]]);
		expect(ids([{ type: 'bonus', bonus: 'watch', seat: null }])).toEqual([]);
	});

	test('production and trades have none (their beats show them), and every effect is quiet', () => {
		expect(ids([{ type: 'bought', seat: 0 }])).toEqual([]);
		const all = fxOfEvents([
			{ type: 'built', seat: 0, piece: 'city', at: 1 },
			{ type: 'won', seat: 0, relics: 0 }
		]);
		expect(all.every((c) => c.quiet)).toBe(true);
	});

	test('Ashfleet: dust where its pieces are set, a thud on a pillaged city, a Shield on its panel', () => {
		const ash = (event: object) => ids([{ type: 'ash', event } as Event]);
		expect(ash({ type: 'raised', seat: 0, at: 3 })).toEqual([['settle', cornerAt(3)]]);
		expect(ash({ type: 'moved', seat: 0, from: 3, to: 5 })).toEqual([['settle', cornerAt(5)]]);
		expect(ash({ type: 'displaced', seat: 0, at: 3, owner: 1, to: null })).toEqual([]);
		expect(ash({ type: 'palisade', seat: 1, at: 7 })).toEqual([['settle', cornerAt(7)]]);
		expect(ash({ type: 'pillaged', seat: 2, at: 7 })).toEqual([['thud', cornerAt(7)]]);
		expect(ash({ type: 'shield', seat: 2 })).toEqual([['beam', seatAt(2)]]);
		expect(ash({ type: 'factor', seat: 2, hex: 4 })).toEqual([['settle', hexAt(4)]]);
		expect(ash({ type: 'drew', seat: 2, track: 'trade' })).toEqual([]);
	});

	test('Tidewild: dust at ships and spots, a thud for the corsair, a puff as mist lifts', () => {
		const tide = (event: object) => ids([{ type: 'tide', event } as Event]);
		expect(tide({ type: 'ship', seat: 0, at: 12 })).toEqual([['settle', sideAt(12)]]);
		expect(tide({ type: 'moved', seat: 0, from: 12, to: 14 })).toEqual([['settle', sideAt(14)]]);
		expect(tide({ type: 'corsair', seat: 1, hex: 30 })).toEqual([['thud', hexAt(30)]]);
		expect(tide({ type: 'revealed', seat: 1, hex: 31, terrain: 'sea', token: null })).toEqual([
			['poof', hexAt(31)]
		]);
		expect(tide({ type: 'landfall', seat: 2, at: 40, points: 2 })).toEqual([
			['settle', cornerAt(40)],
			['beam', seatAt(2)]
		]);
		expect(tide({ type: 'raided', seat: 2, hex: 33, left: 1 })).toEqual([['settle', hexAt(33)]]);
		expect(tide({ type: 'stage', seat: 2, stage: 3 })).toEqual([]);
	});
});
