import { describe, expect, test } from 'bun:test';
import views from '#lib/design/quayside-views.json';
import { marksShort, type PublicView } from '#lib/engine/quayside.js';
import { matFor } from './mat.js';

const all = views as unknown as Record<string, { public: PublicView }>;
const stat = (m: ReturnType<typeof matFor>, id: string) => m.stats.find((s) => s.id === id);

describe('Quayside mats', () => {
	test('every seat of every state counts its lots, shops and tiles', () => {
		for (const [k, v] of Object.entries(all)) {
			const pub = v.public;
			for (let s = 0; s < pub.seats; s++) {
				const m = matFor(pub, s, 0);
				expect(m.seat, k).toBe(s);
				expect(stat(m, 'lots')?.value).toBe(pub.lots.filter((l) => l.owner === s).length);
				expect(stat(m, 'shops')?.value).toBe(pub.shops[s]);
				expect(stat(m, 'tiles')?.value).toBe(pub.tiles[s].length);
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

	test('a pile of deeds shows only while a seat still has to choose', () => {
		const keeping = all.keeping.public;
		for (let s = 0; s < keeping.seats; s++)
			expect(matFor(keeping, s, 0).piles.length).toBe(keeping.kept[s] ? 0 : 1);
		expect(matFor(keeping, 0, 0).piles[0]?.count ?? keeping.deal).toBe(keeping.deal);
		for (let s = 0; s < all.trading.public.seats; s++)
			expect(matFor(all.trading.public, s, 0).piles).toEqual([]);
	});
});
