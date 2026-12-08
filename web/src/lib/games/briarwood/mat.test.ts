import { describe, expect, test } from 'bun:test';
import views from '#lib/design/briarwood-views.json';
import type { PublicView } from '#lib/engine/briarwood.js';
import { CHARACTER, RULES } from './data.js';
import { matFor } from './mat.js';

const all = views as unknown as Record<string, { public: PublicView }>;
const stat = (m: ReturnType<typeof matFor>, id: string) => m.stats.find((s) => s.id === id);

describe('Briarwood mats', () => {
	test('every seat of every state shows its score, hand and faction counts', () => {
		for (const [k, v] of Object.entries(all)) {
			const pub = v.public;
			for (let s = 0; s < pub.players.length; s++) {
				const m = matFor(pub, s);
				const p = pub.players[s];
				expect(m.seat, k).toBe(s);
				expect(m.score, k).toBe(p.score);
				expect(m.goal, k).toBe(RULES.winPoints);
				expect(m.piles[0].count, k).toBe(p.hand);
				if (p.faction === 'marquise') {
					expect(stat(m, 'warriors')?.value).toBe(pub.marquise!.warriors);
					expect(stat(m, 'mill')?.value).toBe(pub.marquise!.built[0]);
					const onBoard = pub.glades.reduce(
						(a, g) => a + g.buildings.filter((b) => b === 'lodge').length,
						0
					);
					expect(stat(m, 'lodge')?.value, k).toBe(onBoard);
				}
				if (p.faction === 'eyrie') {
					const n = pub.glades.reduce(
						(a, g) => a + g.buildings.filter((b) => b === 'eyrie').length,
						0
					);
					expect(stat(m, 'eyries')?.value, k).toBe(n);
				}
			}
		}
	});

	test('the Alliance’s mat counts what the board and its box show', () => {
		const pub = all.alliance.public;
		const seat = pub.players.findIndex((p) => p.faction === 'alliance');
		const m = matFor(pub, seat);
		const count = (list: unknown[], x: string) => list.filter((y) => y === x).length;
		const unrest = pub.glades.reduce((a, g) => a + count(g.tokens, 'unrest'), 0);
		const dens = pub.glades.reduce((a, g) => a + count(g.buildings, 'den'), 0);
		expect(stat(m, 'unrest')?.value).toBe(unrest);
		expect(stat(m, 'dens')?.value).toBe(dens);
		expect(stat(m, 'draws')?.value).toBe(1 + dens);
		expect(stat(m, 'supporters')?.value).toBe(pub.alliance!.supporters);
		// R8.2.3.I: five only while no den is out.
		expect(stat(m, 'supporters')?.max).toBe(dens ? undefined : 5);
	});

	test('before factions are picked a mat has only the hand', () => {
		const m = matFor(all.pick.public, 0);
		expect(m.stats).toEqual([]);
	});
});

describe('the Vagabond’s mat', () => {
	test('counts its items, boots, swords and Dusk draws', () => {
		const pub = all.vagabond.public;
		const s = pub.players.findIndex((p) => p.faction === 'vagabond');
		const m = matFor(pub, s);
		const w = pub.vagabond!;
		expect(stat(m, 'items')?.max).toBe(w.items.length);
		expect(stat(m, 'boots')?.value).toBe(
			w.items.filter((i) => i.item === 'boots' && i.up && !i.damaged).length
		);
		expect(Number(stat(m, 'draws')?.value)).toBeGreaterThanOrEqual(1);
		expect(m.badges).toContain(CHARACTER[w.character!].name);
	});
});

describe('badges', () => {
	test('two of a crafted item share one badge', () => {
		const pub = structuredClone(all.vagabond.public);
		pub.players[0].crafted = ['boots', 'bag', 'boots'];
		const { badges } = matFor(pub, 0);
		expect(badges).toContain('Boots ×2');
		expect(new Set(badges).size).toBe(badges.length);
	});
});
