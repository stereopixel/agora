import { describe, expect, test } from 'bun:test';
import views from '#lib/design/taproom-views.json';
import type { Action, PublicView } from '#lib/engine/taproom.js';
import { marksFor, type Hand } from './marks.js';
import { loose, ofType } from './plan.js';

const at = (k: keyof typeof views) =>
	views[k] as unknown as { public: PublicView; legal: Action[] };
const hand = (o: Partial<Hand> = {}): Hand => ({ die: null, aim: null, pick: null, ...o });
const count = (m: ReturnType<typeof marksFor>) =>
	m.tables.size + m.spaces.size + m.tiles.size + m.dice.size;

describe('what the tavern marks', () => {
	test('nothing until something is in your hand: affordable things are lit where they are sold', () => {
		for (const k of ['plan', 'draft', 'spend', 'serve'] as const)
			expect({ k, n: count(marksFor(at(k).public, 0, at(k).legal, hand())) }).toEqual({ k, n: 0 });
	});
	test('a die in hand marks exactly the places the engine takes it', () => {
		const { public: pub, legal } = at('plan');
		const die = loose(pub.players[0])[0].id;
		const m = marksFor(pub, 0, legal, hand({ die }));
		expect(m.tables.size + m.spaces.size).toBe(
			ofType(legal, 'place').filter((a) => a.die === die).length
		);
		expect(m.still).toBe(false);
	});
	test('a place tapped first marks the dice that can go there', () => {
		const { public: pub, legal } = at('plan');
		const m = marksFor(pub, 0, legal, hand({ aim: { type: 'cashbox' } }));
		expect(m.dice.size).toBe(
			ofType(legal, 'place').filter((a) => a.space.type === 'cashbox').length
		);
	});
	test('a coaster die only shows where it would fit: the marks hold still', () => {
		const { public: pub, legal } = at('draft');
		const m = marksFor(pub, 0, legal, hand({ pick: 0 }));
		expect(m.spaces.has('cashbox')).toBe(true);
		expect(m.still).toBe(true);
	});
	test('one thing asked: guests to send away, tiles to improve for free', () => {
		const denied = at('denied');
		expect(marksFor(denied.public, 0, denied.legal, hand()).tables.size).toBeGreaterThan(0);
		const free = at('free');
		expect(marksFor(free.public, 0, free.legal, hand()).tiles.size).toBe(
			ofType(free.legal, 'freeUpgrade').length
		);
	});
	test('a die picked up while serving marks its new places', () => {
		const { public: pub, legal } = at('serve');
		const moved: Action[] = [
			...legal,
			{ type: 'place', die: 7, space: { type: 'barrel' } },
			{ type: 'place', die: 7, space: { type: 'cashbox' } }
		];
		expect([...marksFor(pub, 0, moved, hand({ die: 7 })).spaces]).toEqual(['barrel', 'cashbox']);
	});
	test('not your move: nothing', () => {
		expect(count(marksFor(at('waiting').public, 0, [], hand({ die: 1 })))).toBe(0);
	});
});
