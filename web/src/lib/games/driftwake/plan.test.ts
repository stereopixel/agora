import { describe, expect, test } from 'bun:test';
import views from '#lib/design/driftwake-views.json';
import type { Action, How, PublicView } from '#lib/engine/driftwake.js';
import { CREW_BASE, RULES } from './data.js';
import { howLabel, playsOf, shareText } from './plan.js';

const all = views as unknown as Record<
	string,
	{ public: PublicView; legal: Action[]; private: { hand: { card: number; face: number }[] } }
>;
const plain: How = {
	req: null,
	alt: false,
	die: null,
	dice: [],
	trash: null,
	cards: [],
	crew: null,
	ram: false
};
const crew = (name: string) => CREW_BASE + RULES.crew.findIndex((c) => c.name === name);

describe('Driftwake plans', () => {
	test('every play the engine allows is a card in hand', () => {
		const v = all.execute;
		for (const a of v.legal) {
			if (a.type !== 'play') continue;
			expect(v.private.hand.some((h) => h.card === a.card.card)).toBe(true);
			expect(playsOf(v.legal, a.card.card)).toContainEqual(a);
		}
	});

	test('ways to play read as the card says (D7.9)', () => {
		expect(howLabel(0, plain)).toBe('Play');
		expect(howLabel(crew('Ruck Dunmore'), plain)).toBe('As Damage 2');
		expect(howLabel(crew('Ruck Dunmore'), { ...plain, alt: true })).toBe('As a Shield');
		expect(howLabel(crew('Dace Ferrow'), { ...plain, req: 'damage' })).toBe('Damage need 2 less');
		expect(howLabel(crew('Mira Selk'), { ...plain, req: 'shield' })).toBe('Shield need 1 less');
		expect(howLabel(crew('Bastion-7'), { ...plain, die: 1 })).toBe('Negate die 2');
		expect(howLabel(3, { ...plain, ram: true })).toBe('As Damage 3 (Quantum Ram)');
	});

	test('a share in words', () => {
		expect(shareText({ seat: 1, prestige: 0, credits: 1, bonus: 0, dice: 0 })).toBe('1 Credit');
	});
});
