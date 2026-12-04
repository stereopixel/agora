import { describe, expect, test } from 'bun:test';
import views from '#lib/design/briarwood-views.json';
import type { PublicView } from '#lib/engine/briarwood.js';
import { cardOf } from './data.js';
import { bySuit, suitCounts } from './piles.js';

const pub = (views as unknown as Record<string, { public: PublicView }>).damage.public;

describe('browsing the discards', () => {
	test('shows the newest card first', () => {
		const shown = bySuit(pub.discard, null);
		expect(shown).toHaveLength(pub.discard.length);
		expect(shown[0]).toEqual(pub.discard[pub.discard.length - 1]);
	});

	test('narrows to one suit, and counts each', () => {
		const counts = suitCounts(pub.discard);
		expect(Object.values(counts).reduce((a, b) => a + b, 0)).toBe(pub.discard.length);
		const foxes = bySuit(pub.discard, 'fox');
		expect(foxes).toHaveLength(counts.fox);
		for (const c of foxes) expect(cardOf(c.face!)?.suit).toBe('fox');
	});
});
