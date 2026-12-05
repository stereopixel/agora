import { describe, expect, test } from 'bun:test';
import { around, cellsRect, fit, inView, toBoard, toScreen, zoomAt, type Box } from './camera.js';

const box: Box = { w: 400, h: 700, top: 60, bottom: 100 };

describe('the board camera', () => {
	test('fitting everything keeps every cell in the free part of the box', () => {
		const board = [
			{ x: -3, y: 0 },
			{ x: 4, y: 2 }
		];
		const cells = board.flatMap(around);
		const cam = fit(cellsRect(cells), box);
		for (const c of cells) expect(inView(cam, box, c)).toBe(true);
	});

	test('screen and board points are each other’s inverse', () => {
		const cam = { x: 120, y: -40, z: 1.3 };
		const [x, y] = toBoard(cam, box, ...toScreen(cam, box, 33, 77));
		expect(x).toBeCloseTo(33, 6);
		expect(y).toBeCloseTo(77, 6);
	});

	test('zooming keeps what is under the finger there', () => {
		const cam = { x: 0, y: 0, z: 1 };
		const under = toBoard(cam, box, 300, 200);
		const next = zoomAt(cam, box, 300, 200, 1.5);
		const [x, y] = toBoard(next, box, 300, 200);
		expect(x).toBeCloseTo(under[0], 6);
		expect(y).toBeCloseTo(under[1], 6);
	});
});
