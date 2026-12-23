import { describe, expect, test } from 'bun:test';
import views from '#lib/design/mainline-views.json';
import type { Action, PrivateView, PublicView } from '#lib/engine/mainline.js';
import { buildable, claimable, marksFor } from './marks.js';

const all = views as unknown as Record<
	string,
	{ public: PublicView; private: PrivateView; legal: Action[] }
>;

describe('marks', () => {
	const { legal } = all.turn;
	test('cards light up at once; routes and cities only when you build', () => {
		const look = marksFor(legal, 'look');
		expect(look.deck).toBe(true);
		expect(look.row.size).toBe(5);
		expect(look.routes.size + look.cities.size).toBe(0);
		expect(marksFor(legal, 'route').routes).toEqual(claimable(legal));
		// taking a card is still allowed then: it is changing your mind
		expect(marksFor(legal, 'route').deck).toBe(true);
		expect(marksFor(legal, 'station').cities).toEqual(buildable(legal));
	});
	test('nothing is marked when it is not your move', () => {
		const m = marksFor([], 'look');
		expect(m.deck || m.row.size || m.routes.size).toBeFalsy();
	});
});
