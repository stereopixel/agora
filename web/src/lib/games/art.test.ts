/**
 * The rendered art (`art/README.md`): each game's renders stay within the budget, and the index
 * the boards read (`games/<g>/renders.json`) names exactly the files that exist.
 */
import { describe, expect, test } from 'bun:test';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const STATIC = join(import.meta.dir, '../../../static/art');
const BUDGET = 400 * 1024;
/** A game with more to draw than that: Marchwall renders 24 tile layouts in each of four turns,
 * 256 px wide and seen from the south with every wall, roof and plant modelled. */
const BIGGER: Record<string, number> = { marchwall: 1400 * 1024 };

type Index = Record<string, { sizes: number[]; extent: number; tint: boolean; foot?: number }>;

describe('rendered art', () => {
	const games = readdirSync(import.meta.dir).filter((d) =>
		existsSync(join(import.meta.dir, d, 'renders.json'))
	);
	test('every game with art has an index', () => expect(games).toContain('emberholm'));
	for (const id of games) {
		const g = { id };
		const indexPath = join(import.meta.dir, id, 'renders.json');
		const index = JSON.parse(readFileSync(indexPath, 'utf8')) as Index;
		const dir = join(STATIC, g.id);
		const files = existsSync(dir) ? readdirSync(dir) : [];

		const budget = BIGGER[g.id] ?? BUDGET;
		test(`${g.id}: within ${budget / 1024} KB`, () => {
			const total = files.reduce((a, f) => a + statSync(join(dir, f)).size, 0);
			expect(total).toBeLessThanOrEqual(budget);
		});

		test(`${g.id}: renders.json names exactly the files there are`, () => {
			const named = Object.entries(index).flatMap(([id, a]) =>
				a.sizes.map((s) => `${id}@${s}.webp`)
			);
			expect([...named].sort()).toEqual(files.filter((f) => f.endsWith('.webp')).sort());
			for (const a of Object.values(index)) {
				expect(a.extent).toBeGreaterThan(0);
				expect(a.sizes.length).toBeGreaterThan(0);
			}
		});
	}
});
