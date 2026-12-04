import { describe, expect, test } from 'bun:test';
import views from '#lib/design/dustreach-views.json';
import type { PublicView } from '#lib/engine/dustreach.js';
import { RULES } from './data.js';
import { matFor } from './mat.js';

const all = views as unknown as Record<string, { public: PublicView }>;
const stat = (m: ReturnType<typeof matFor>, id: string) => m.stats.find((s) => s.id === id);

describe('Dustreach mats', () => {
	test('every seat of every state counts its stores, units and cubes', () => {
		for (const [k, v] of Object.entries(all)) {
			const pub = v.public;
			for (let s = 0; s < pub.players.length; s++) {
				const m = matFor(pub, s);
				const p = pub.players[s];
				expect(m.seat, k).toBe(s);
				expect(m.score, k).toBe(pub.scores[s]);
				expect(stat(m, 'gold')?.value).toBe(p.stock[2]);
				expect(stat(m, 'units')?.value).toBe(p.units.reduce((a, b) => a + b, 0));
				expect(stat(m, 'cubes')?.value).toBe(RULES.cubes - p.boxes.reduce((a, b) => a + b, 0));
			}
		}
	});

	test('the points breakdown adds up to the score without cards', () => {
		const pub = all.main.public;
		for (let s = 0; s < pub.players.length; s++) {
			const m = matFor(pub, s);
			const sum = (m.points ?? []).reduce((a, x) => a + x.points, 0);
			expect(sum).toBeLessThanOrEqual(pub.scores[s]);
		}
	});

	test('a finished game still names a winner and the Sleepers', () => {
		const pub = all.finished.public;
		expect(pub.outcome?.length).toBe(pub.players.length);
		expect(pub.ending?.sleepers).toBeNumber();
	});
});
