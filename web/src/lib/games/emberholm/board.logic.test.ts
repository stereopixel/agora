import { describe, expect, test } from 'bun:test';
import views from '#lib/design/emberholm-views.json';
import { MAPS, mapOf, type PublicView } from '#lib/engine/emberholm.js';
import { fitView, type KeepOut, type Spot, type View } from '../fit.js';
import { boxOf, piersOf, spotsOf } from './board.logic.js';

/** Whether any spot, as drawn in `view` on a `w`-wide box, goes under a keep-out. */
function covered(spots: Spot[], view: View, w: number, keep: KeepOut[]) {
	const s = w / view.w;
	return spots.some((p) => {
		const x = (p.x - view.x) * s;
		const y = (p.y - view.y) * s;
		return keep.some((k) => {
			const dx = x - Math.max(k.x, Math.min(x, k.x + k.w));
			const dy = y - Math.max(k.y, Math.min(y, k.y + k.h));
			return Math.hypot(dx, dy) < p.r * s - 0.01;
		});
	});
}
const inside = (spots: Spot[], view: View) =>
	spots.every(
		(p) =>
			p.x - p.r >= view.x - 1e-6 &&
			p.y - p.r >= view.y - 1e-6 &&
			p.x + p.r <= view.x + view.w + 1e-6 &&
			p.y + p.r <= view.y + view.h + 1e-6
	);

const square: Spot[] = [
	{ x: 0, y: 0, r: 1 },
	{ x: 8, y: 0, r: 1 },
	{ x: 0, y: 8, r: 1 },
	{ x: 8, y: 8, r: 1 }
];

describe('the island in its sea', () => {
	test('every design state’s island clears the sea’s slots on a phone and a desktop', () => {
		for (const pub of Object.values(views).flatMap((v) => {
			const p = (v as { pub?: PublicView }).pub;
			return p?.terrain?.length ? [p] : [];
		})) {
			const map = MAPS[mapOf(pub)];
			const piers = piersOf(map, pub.terrain);
			const spots = spotsOf(map, piers);
			const box = boxOf(map, piers);
			for (const [w, h] of [
				[390, 380],
				[640, 640],
				[1200, 780]
			]) {
				const keep = [
					{ x: 8, y: 8, w: Math.min(220, w * 0.42), h: 76 },
					{ x: w - Math.min(300, w * 0.5) - 8, y: 8, w: Math.min(300, w * 0.5), h: 76 },
					{ x: 8, y: h - 88, w: w - 16, h: 80 }
				];
				const v = fitView(spots, { w, h }, keep);
				expect(covered(spots, v, w, keep)).toBe(false);
				expect(inside(spots, v)).toBe(true);
				// never smaller than reserving both bands outright would draw it
				expect(w / v.w).toBeGreaterThanOrEqual(Math.min(w / box.w, (h - 172) / box.h) * 0.95);
			}
		}
	});
});
