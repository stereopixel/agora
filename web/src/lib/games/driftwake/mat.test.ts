import { describe, expect, test } from 'bun:test';
import views from '#lib/design/driftwake-views.json';
import type { PublicView } from '#lib/engine/driftwake.js';
import { RULES } from './data.js';
import { matFor } from './mat.js';

const all = views as unknown as Record<string, { public: PublicView }>;
const stat = (m: ReturnType<typeof matFor>, id: string) => m.stats.find((s) => s.id === id);

describe('Driftwake mats', () => {
	test('every seat of every state shows its Prestige, hand, Credits and deck', () => {
		for (const [k, v] of Object.entries(all)) {
			const pub = v.public;
			for (let s = 0; s < pub.players.length; s++) {
				const m = matFor(pub, s);
				const p = pub.players[s];
				expect(m.seat, k).toBe(s);
				expect(m.piles[0].count, k).toBe(p.hand);
				expect(m.piles[1].count, k).toBe(p.objectives);
				expect(stat(m, 'credits')?.value, k).toBe(p.credits);
				const deck = p.kinds.reduce((a, b) => a + b, 0) + p.crew.length;
				expect(stat(m, 'deck')?.value, k).toBe(deck);
				expect(stat(m, 'shipParts')?.max, k).toBe(RULES.sockets);
				if (pub.mode === 'solo') {
					expect(m.goal, k).toBeUndefined();
					expect(
						m.points!.reduce((a, b) => a + b.points, 0),
						k
					).toBe(m.score as number);
				} else {
					expect(m.score, k).toBe(p.prestige);
					expect(m.goal, k).toBe(RULES.winPrestige);
				}
				expect(m.badges.includes('Mission Leader'), k).toBe(
					pub.missionLeader === s && pub.phase !== 'over'
				);
			}
		}
	});

	test('the solo score is the engine’s (D13.5)', () => {
		const pub = all.soloOver.public;
		expect(matFor(pub, 0).score).toBe(pub.score!);
	});
});
