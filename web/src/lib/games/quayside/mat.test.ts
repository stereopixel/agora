import { describe, expect, test } from 'bun:test';
import views from '#lib/design/quayside-views.json';
import { marksShort, type PublicView } from '#lib/engine/quayside.js';
import { matFor } from './mat.js';

const all = views as unknown as Record<string, { public: PublicView }>;
const stat = (m: ReturnType<typeof matFor>, id: string) => m.stats.find((s) => s.id === id);

describe('Quayside mats', () => {
	test('every seat of every state counts its lots, and nothing else', () => {
		for (const [k, v] of Object.entries(all)) {
			const pub = v.public;
			for (let s = 0; s < pub.seats; s++) {
				const m = matFor(pub, s, 0);
				expect(m.seat, k).toBe(s);
				expect(stat(m, 'lots')?.value).toBe(pub.lots.filter((l) => l.owner === s).length);
				expect(m.stats.map((x) => x.id)).toEqual(['lots']);
			}
		}
	});

	test('only your own mat shows your money; the others show what they earn', () => {
		for (const [k, v] of Object.entries(all)) {
			const pub = v.public;
			expect(matFor(pub, 0, 0).score, k).toBe(marksShort(pub.money[0]));
			for (let s = 1; s < pub.seats; s++) {
				const m = matFor(pub, s, 0);
				expect(m.score).toBe(`+${marksShort(pub.income[s])}`);
				expect(m.scoreLabel).toBe('a year');
			}
		}
	});

	test('a pile of deeds shows only while another seat still has to choose (yours are in your hand)', () => {
		const keeping = all.keeping.public;
		for (let me = 0; me < keeping.seats; me++)
			for (let s = 0; s < keeping.seats; s++)
				expect(matFor(keeping, s, me).piles.length).toBe(s === me || keeping.kept[s] ? 0 : 1);
		const other = [...keeping.kept.keys()].find((s) => s !== 0 && !keeping.kept[s]);
		if (other !== undefined) expect(matFor(keeping, other, 0).piles[0].count).toBe(keeping.deal);
		for (let s = 0; s < all.trading.public.seats; s++)
			expect(matFor(all.trading.public, s, 0).piles).toEqual([]);
	});
});
