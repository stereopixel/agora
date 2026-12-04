import { expect, test } from 'bun:test';
import views from '#lib/design/briarwood-views.json';
import type { PublicView } from '#lib/engine/briarwood.js';
import { RULES } from './data.js';
import { winRule } from './ending.js';

const base = (views as unknown as Record<string, { public: PublicView }>)['marquise'].public;

test('says how the game was won', () => {
	const pub = structuredClone(base);
	pub.winner = 0;
	expect(winRule(pub)).toBe('First to 30 points');
	pub.players[0].dominance = RULES.cards.find(
		(c) => c.kind.type === 'dominance' && c.suit === 'mouse'
	)!.id;
	expect(winRule(pub)).toBe('Won by dominance: ruled three Mouse glades at the start of Dawn');
});
