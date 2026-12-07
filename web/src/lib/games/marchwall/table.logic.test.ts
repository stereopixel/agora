import { describe, expect, test } from 'bun:test';
import type { Action, Feature, PublicView } from '#lib/engine/marchwall.js';
import { LAYOUTS } from '#lib/engine/marchwall.js';
import { turnButtons } from './bar.js';
import {
	blockedLine,
	cellKey,
	closingVerdict,
	spotChoices,
	featureLine,
	fitRot,
	myMove,
	nextRot,
	placeOptions,
	sendLabel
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

	test('what you owe the table', () => {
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
	test('lists every spot of the drafted tile, open as the engine says', () => {
		const priory: Feature = {
			...road,
			kind: 'priory',
			members: [{ tile: 1, piece: 'priory' }],
			holders: [1]
		};
		const pub = {
			previews: [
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
			]
		} as unknown as PublicView;
		expect(spotChoices(pub, { x: 1, y: 0, rot: 2 }).map((c) => [c.feature.kind, c.open])).toEqual([
			['road', true],
			['priory', false]
		]);
		expect(spotChoices(pub, { x: 1, y: 0, rot: 0 })).toEqual([]);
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

describe('the turn buttons', () => {
	const picked = { piece: { road: 0 }, feature: road, open: true };
	const base = { sends: true, drafted: true, gain: 0, picked: null, me: 0 };

	test('nothing to undo before a tile is tried', () => {
		expect(turnButtons({ ...base, move: 'place', drafted: false })).toEqual({
			back: null,
			confirm: null
		});
	});

	test('a tried tile can be cancelled, or placed (what it pays, or on to the follower)', () => {
		expect(turnButtons({ ...base, move: 'place', gain: 4 })).toEqual({
			back: 'Cancel',
			confirm: { label: 'Place tile · +4', piece: null }
		});
		expect(turnButtons({ ...base, move: 'place', sends: false }).confirm?.label).toBe(
			'Next: follower'
		);
	});

	test('choosing a follower: each back names what it undoes', () => {
		expect(turnButtons({ ...base, move: 'deploy' })).toEqual({
			back: 'Move tile',
			confirm: { label: 'No follower', piece: null }
		});
		const t = turnButtons({ ...base, move: 'deploy', picked });
		expect(t.back).toBe('Pick another');
		expect(t.confirm?.piece).toEqual({ road: 0 });
	});
});
