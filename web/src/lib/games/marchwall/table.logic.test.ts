import { describe, expect, test } from 'bun:test';
import type { Action, Feature, PublicView } from '#lib/engine/marchwall.js';
import { LAYOUTS } from '#lib/engine/marchwall.js';
import {
	blockedLine,
	cellKey,
	closingVerdict,
	deployChoices,
	featureLine,
	fitRot,
	myMove,
	nextRot,
	placeOptions,
	sendLabel
} from './table.logic.js';

const place = (x: number, y: number, rot: number): Action => ({ kind: 'place', x, y, rot });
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

	test('what you owe the table', () => {
		expect(myMove([{ kind: 'skip' }])).toBe('deploy');
		expect(myMove([])).toBe(null);
		expect(myMove([place(0, 0, 0)])).toBe('place');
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
	test('lists every segment of the new tile, open as the engine says', () => {
		const layout = LAYOUTS.findIndex((t) => t.id === 'priory-road');
		const features: Feature[] = [
			{ ...road, kind: 'road', members: [{ tile: 0, piece: { road: 0 } }] },
			{ ...road, kind: 'priory', members: [{ tile: 0, piece: 'priory' }], holders: [1] }
		];
		const pub = {
			placed: 0,
			farmers: false,
			board: [{ x: 0, y: 0, tile: layout, rot: 0 }],
			features
		} as unknown as PublicView;
		const legal: Action[] = [{ kind: 'deploy', x: 0, y: 0, piece: { road: 0 } }, { kind: 'skip' }];
		expect(deployChoices(pub, legal).map((c) => [c.feature.kind, c.open])).toEqual([
			['road', true],
			['priory', false]
		]);
	});

	test('says why a spot is taken', () => {
		expect(blockedLine({ ...road, holders: [1, 1] }, 4, 0, who)).toBe(
			'This road is already held by Seat 1.'
		);
		expect(blockedLine({ ...road, holders: [0] }, 4, 0, who)).toBe(
			'This road is already held by you.'
		);
		expect(blockedLine(road, 0, 0, who)).toBe('You have no followers left to send.');
	});

	test('names what sending takes at once', () => {
		const choice = { piece: { road: 0 }, feature: road, open: true };
		expect(sendLabel(choice, 0)).toBe('Send traveller · +3');
		expect(sendLabel({ ...choice, feature: { ...road, gaps: 1 } }, 0)).toBe('Send traveller');
		expect(featureLine({ ...road, gaps: 2 })).toBe(
			'Road of 3 tiles, 2 open ends: 3 if it stays unfinished.'
		);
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
		expect(v.headline).toBe('You score +8');
		expect(v.gain).toBe(8);
		expect(v.hint).toBe('Your town of 4 tiles closes: +8. Seat 1 scores 3 for a road of 3 tiles.');
	});

	test('a free feature invites a follower', () => {
		const v = closingVerdict([{ kind: 'road', tiles: 2, points: 2, seats: [] }], 0, who)!;
		expect(v.headline).toBe('Closes a road');
		expect(v.gain).toBe(0);
	});
});
