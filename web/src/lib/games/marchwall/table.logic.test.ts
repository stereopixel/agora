import { describe, expect, test } from 'bun:test';
import type { Action, Feature, Preview } from '#lib/engine/marchwall.js';
import { LAYOUTS } from '#lib/engine/marchwall.js';
import {
	cellKey,
	choiceRow,
	closingVerdict,
	spotChoices,
	featureLine,
	gainOf,
	fitRot,
	nextRot,
	placeOptions
} from './table.logic.js';

const place = (x: number, y: number, rot: number): Action => ({
	kind: 'play',
	x,
	y,
	rot,
	deploy: null
});
const who = (s: number) => `Seat ${s}`;

describe('placing', () => {
	test('groups the legal turns by space', () => {
		const opts = placeOptions([place(0, -1, 2), place(0, -1, 0), place(1, 0, 3)]);
		expect(opts.get(cellKey(0, -1))).toEqual([2, 0]);
		expect(opts.get(cellKey(1, 0))).toEqual([3]);
		expect(opts.has(cellKey(5, 5))).toBe(false);
	});

	test('cycles the turns of a space, wrapping', () => {
		expect(nextRot([2, 0], null)).toBe(2);
		expect(nextRot([2, 0], 2)).toBe(0);
		expect(nextRot([2, 0], 0)).toBe(2);
		expect(nextRot([1], 3)).toBe(1);
	});

	test('a space takes the preferred turn if it fits, else the next clockwise', () => {
		expect(fitRot([0, 2], 2)).toBe(2);
		expect(fitRot([0, 2], 1)).toBe(2);
		expect(fitRot([0, 2], 3)).toBe(0);
	});
});

const road: Feature = {
	kind: 'road',
	members: [{ tile: 0, piece: { road: 0 } }],
	tiles: 3,
	gaps: 0,
	points: 3,
	holders: []
};

describe('deploying', () => {
	test('lists every spot of the drafted tile, open as the engine says', () => {
		const priory: Feature = {
			...road,
			kind: 'priory',
			members: [{ tile: 1, piece: 'priory' }],
			holders: [1]
		};
		const previews = [
			{
				x: 1,
				y: 0,
				rot: 2,
				closes: [],
				spots: [
					{ piece: { road: 0 }, open: true, feature: road },
					{ piece: 'priory', open: false, feature: priory }
				]
			}
		] as Preview[];
		expect(
			spotChoices(previews, { x: 1, y: 0, rot: 2 }).map((c) => [c.feature.kind, c.open])
		).toEqual([
			['road', true],
			['priory', false]
		]);
		expect(spotChoices(previews, { x: 1, y: 0, rot: 0 })).toEqual([]);
	});

	test('a row says what it is on, who has it, and what it pays at once', () => {
		const at = { layout: 0, rot: 0 };
		const o = { supply: 3, who };
		const c = { piece: { road: 0 }, feature: road, open: true };
		expect(choiceRow(c, [c], at, o)).toMatchObject({ title: 'Traveller', where: null, now: 3 });
		const open = { ...c, feature: { ...road, gaps: 1 } };
		expect(choiceRow(open, [open], at, o).now).toBe(0);
		const taken = { ...c, open: false, feature: { ...road, holders: [1, 1] } };
		expect(choiceRow(taken, [taken], at, o)).toMatchObject({ line: 'Held by Seat 1', now: 0 });
		expect(choiceRow({ ...c, open: false }, [c], at, { ...o, supply: 0 }).line).toBe(
			'No followers left'
		);
	});

	test('two alike are told apart by the sides they run to', () => {
		const layout = LAYOUTS.findIndex((l) => l.roads.length > 1);
		const cs = [0, 1].map((r) => ({ piece: { road: r }, feature: road, open: true }));
		const where = cs.map((c) => choiceRow(c, cs, { layout, rot: 0 }, { supply: 1, who }).where);
		expect(where[0]).toBeTruthy();
		expect(where[0]).not.toBe(where[1]);
	});

	test('says what it is worth unfinished', () => {
		expect(featureLine({ ...road, gaps: 2 })).toBe(
			'Road of 3 tiles with 2 open ends: 3 if never finished.'
		);
		expect(featureLine(road)).toBe('This road is finished: it pays 3 at once.');
	});
});

describe('what a placement closes', () => {
	test('nothing', () => expect(closingVerdict([], 0, who)).toBeNull());

	test('your own points lead the headline', () => {
		const v = closingVerdict(
			[
				{ kind: 'town', tiles: 4, points: 8, seats: [0] },
				{ kind: 'road', tiles: 3, points: 3, seats: [1] }
			],
			0,
			who
		)!;
		expect(v.headline).toBe('You score 8 here');
		expect(v.hint).toBe('It finishes your town. It finishes a road: Seat 1 scores 3.');
		expect(gainOf(v, { piece: { road: 0 }, feature: road, open: true })).toBe(11);
	});

	test('a free feature invites a follower', () => {
		const v = closingVerdict([{ kind: 'road', tiles: 2, points: 2, seats: [] }], 0, who)!;
		expect(v.headline).toBe('Finishes a road');
		expect(v.hint).toContain('send a follower to take 2');
		expect(v.gain).toBe(0);
	});
});
