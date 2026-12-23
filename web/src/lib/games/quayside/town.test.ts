import { describe, expect, test } from 'bun:test';
import { MAP } from '#lib/engine/quayside.js';
import { ART, rimOf, towardQuay, TRADE_SPRITES } from './px.js';
import { framing, TOWN_PORTRAIT, TOWN_WIDE, type Rect, type TownLayout } from './town.js';

const overlap = (a: Rect, b: Rect) =>
	a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

const LAYOUTS: [string, TownLayout, number][] = [
	['widescreen 3×2 (16:9)', TOWN_WIDE, 16 / 9],
	['portrait 2×3 (9:16)', TOWN_PORTRAIT, 9 / 16]
];

describe('the painted canal town', () => {
	test.each(LAYOUTS)(
		'%s has exact aspect and 6 non-overlapping quarters above the quay',
		(_, town, ratio) => {
			expect(town.width / town.height).toBeCloseTo(ratio, 4);
			expect(town.quarters).toHaveLength(MAP.quarters.length);
			town.quarters.forEach((a, i) => {
				expect(a.y + a.h).toBeLessThanOrEqual(town.quayY + 1e-6);
				town.quarters.slice(i + 1).forEach((b) => expect(overlap(a, b)).toBe(false));
			});
		}
	);

	test.each(LAYOUTS)('%s places all 85 lots inside their quarter and playable core', (_, town) => {
		expect(town.lotAt).toHaveLength(MAP.lots.length);
		town.lotAt.forEach((o, i) => {
			const q = town.quarters[MAP.lots[i].quarter];
			expect(o.x).toBeGreaterThanOrEqual(q.x - 1e-9);
			expect(o.y).toBeGreaterThanOrEqual(q.y - 1e-9);
			expect(o.x + 1).toBeLessThanOrEqual(q.x + q.w + 1e-9);
			expect(o.y + 1).toBeLessThanOrEqual(q.y + q.h + 1e-9);
			expect(o.x).toBeGreaterThanOrEqual(town.core.x0);
			expect(o.x + 1).toBeLessThanOrEqual(town.core.x1);
			expect(o.y).toBeGreaterThanOrEqual(town.core.y0);
			expect(o.y + 1).toBeLessThanOrEqual(town.core.y1);
		});
	});

	test('every trade shop tile, claim stake and number plate is in the painted kit', () => {
		for (const id of [...TRADE_SPRITES, 'stake', 'plate']) {
			expect(ART.get(id)).toBeDefined();
		}
	});

	test('rimOf traces the playable core and towardQuay trims spare water without pulling y < 0', () => {
		const spots = rimOf(TOWN_WIDE.core);
		expect(spots.length).toBeGreaterThan(20);
		const phoneView = { x: 6.5, y: 0.4, w: 14.2, h: 16.5 };
		const trimmed = towardQuay(phoneView, TOWN_WIDE.height, 440, [{ x: 100, y: 0, w: 190, h: 44 }]);
		expect(trimmed.y).toBeGreaterThanOrEqual(0);
		expect(trimmed.y).toBeLessThan(phoneView.y);
		// Desktop with bottom TurnBar keeps its fitted y untouched
		const desk = towardQuay(phoneView, TOWN_WIDE.height, 840, [{ x: 0, y: 740, w: 880, h: 100 }]);
		expect(desk.y).toBe(phoneView.y);
	});
});

describe('framing: what a phone camera shows', () => {
	test('boxes the lots with a margin, above the covered foot', () => {
		const a = TOWN_WIDE.lotAt[0];
		const f = framing(TOWN_WIDE, [0], 1, 40);
		expect(f).toEqual({ box: { x0: a.x - 1, y0: a.y - 1, x1: a.x + 2, y1: a.y + 2 }, bottom: 40 });
	});
	test('nothing to frame without lots', () => {
		expect(framing(TOWN_WIDE, [], 1, 0)).toBeNull();
	});
});
