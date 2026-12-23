import { expect, test } from 'bun:test';
import type { PublicView } from '#lib/engine/briarwood.js';
import views from '#lib/design/briarwood-views.json';
import { sideOf } from './facts.js';

test('every faction seated says something about itself on its card, in one short row', () => {
	for (const [state, v] of Object.entries(
		views as unknown as Record<string, { public: PublicView }>
	)) {
		v.public.players.forEach((p, s) => {
			const side = sideOf(v.public, s);
			expect({ state, s, has: !!side }).toEqual({ state, s, has: !!p.faction });
			if (side?.kind === 'facts') {
				expect(side.facts.length).toBeGreaterThan(0);
				expect(side.facts.length).toBeLessThanOrEqual(5);
			}
		});
	}
});
