import { describe, expect, test } from 'bun:test';
import views from '#lib/design/taproom-views.json';
import type { Action, PublicView } from '#lib/engine/taproom.js';
import { affordable, headline, hint, poolText, seatStatus, type Ctx } from './words.js';

function ctx(k: keyof typeof views, o: Partial<Ctx> = {}): Ctx {
	const v = views[k] as unknown as { public: PublicView; legal: Action[] };
	return {
		pub: v.public,
		me: 0,
		legal: v.legal,
		busy: false,
		myMove: v.legal.length > 0,
		die: null,
		aiming: false,
		pick: null,
		staged: null,
		ways: null,
		collecting: false,
		others: 'Ada',
		name: (s) => ['You', 'Ada', 'Basil', 'Cleo'][s],
		...o
	};
}

describe('the bar', () => {
	test('each phase asks one thing', () => {
		expect(headline(ctx('bonus'))).toBe('Pick your bonus');
		expect(headline(ctx('free'))).toBe('Improve a tile for free');
		expect(headline(ctx('draw'))).toBe('Keep them?');
		expect(headline(ctx('draft'))).toBe('Pick a die');
		expect(headline(ctx('draft', { pick: 0 }))).toMatch(/^Take the \d\?$/);
		expect(headline(ctx('plan'))).toMatch(/^\d dice to place$/);
		expect(headline(ctx('plan', { die: 1 }))).toBe('Where does it go?');
		expect(headline(ctx('plan', { aiming: true }))).toBe('Which die goes there?');
		expect(headline(ctx('serve'))).toMatch(/^Collect \d dice$/);
		expect(headline(ctx('spend'))).toBe('Time to spend');
		expect(headline(ctx('denied'))).toBe('Send a guest away?');
	});
	test('before you close it says what you would lose', () => {
		expect(hint(ctx('spend'))).toMatch(
			/You can afford .*Closing loses \d+ Thalers? and \d+ Beer\./
		);
	});
	test('a waiting move says what it is and does', () => {
		const staged = {
			text: 'Buy a Server?',
			sub: 'It goes on top of your deck.',
			label: 'Pay 4 Thalers',
			action: { type: 'buy', kind: 'server' } as Action,
			from: 'staff:server'
		};
		expect(headline(ctx('spend', { staged }))).toBe('Buy a Server?');
		expect(hint(ctx('spend', { staged }))).toBe('It goes on top of your deck.');
	});
	test('every headline and hint is short enough for a phone', () => {
		for (const k of Object.keys(views) as (keyof typeof views)[]) {
			if (k === 'finished') continue;
			expect(headline(ctx(k)).length).toBeLessThanOrEqual(36);
			expect(hint(ctx(k)).length).toBeLessThanOrEqual(110);
		}
	});
});

test('pools and prices read as words', () => {
	expect(poolText(1, 3)).toBe('1 Thaler and 3 Beer');
	expect(affordable([{ type: 'nobles', count: 1 }])).toEqual(['a Noble']);
});

test('what another player is doing', () => {
	const pub = views.waiting.public as unknown as PublicView;
	expect(seatStatus(pub, 1, [1])).toBe('Serving');
	expect(seatStatus(pub, 2, [1])).toBeNull();
});
