import { describe, expect, test } from 'bun:test';
import views from '#lib/design/briarwood-views.json';
import type { Action, CardView, PrivateView, PublicView } from '#lib/engine/briarwood.js';
import { cardOf } from './data.js';
import { cardsIn, describeDraft, type DraftContext } from './draft.js';
import { ofType } from './plan.js';

const all = views as unknown as Record<
	string,
	{ me: number; public: PublicView; private: PrivateView; legal: Action[] }
>;
const NAMES = ['Rita', 'Ada', 'Bo', 'Cy'];
const ctx = (key: string): DraftContext => {
	const v = all[key];
	return {
		pub: v.public,
		me: v.me,
		hand: v.private.hand,
		pile: v.private.supporters,
		name: (s) => NAMES[s]
	};
};

describe('what a planned move says', () => {
	test('a battle names the glade and the defender, and marks it', () => {
		const a = ofType(all.marquise.legal, 'battle')[0];
		const d = describeDraft(a, ctx('marquise'));
		expect(d.title).toBe(`Battle ${NAMES[a.defender]} in glade ${a.glade + 1}`);
		expect(d.confirm).toBe(`Battle glade ${a.glade + 1}`);
		expect(d.marks.glades).toEqual([a.glade]);
		expect(d.marks.battle).toEqual({ glade: a.glade, defender: a.defender });
	});

	test('a build shows the building where it would go, its cost and the timber taken', () => {
		const a = ofType(all.marquise.legal, 'build')[0];
		const d = describeDraft(a, ctx('marquise'));
		expect(d.title).toContain(`in glade ${a.glade + 1}`);
		expect(d.marks.build).toEqual({ glade: a.glade, building: a.works });
		expect(d.lines.join(' ')).toMatch(/timber/i);
		expect(d.lines.join(' ')).toMatch(/point/i);
		for (const g of a.timber)
			expect(d.marks.spend.find((s) => s.glade === g)?.n).toBe(
				a.timber.filter((x) => x === g).length
			);
	});

	test('a march lists each move and draws it', () => {
		const a = ofType(all.marquise.legal, 'march')[0];
		const d = describeDraft(a, ctx('marquise'));
		const n = a.moves.reduce((s, m) => s + m.count, 0);
		expect(d.confirm).toBe(`March ${n}`);
		expect(d.marks.moves).toEqual(a.moves);
		expect(d.lines[0]).toContain(`glade ${a.moves[0].from + 1}`);
		expect(d.lines[0]).toContain(`glade ${a.moves[0].to + 1}`);
	});

	test('a recruit marks every lodge with the warriors it gets', () => {
		const a = ofType(all.marquise.legal, 'recruit')[0];
		const d = describeDraft(a, ctx('marquise'));
		expect(d.marks.add.reduce((s, x) => s + x.n, 0)).toBe(a.glades.length);
		expect(d.marks.glades.sort()).toEqual([...new Set(a.glades)].sort());
	});

	test('the button always says more than "Confirm"', () => {
		for (const [key, v] of Object.entries(all))
			for (const a of v.legal) {
				const d = describeDraft(a, ctx(key));
				expect(d.confirm.length).toBeGreaterThan(2);
				expect(d.confirm).not.toBe('Do it');
				expect(d.confirm.length).toBeLessThanOrEqual(24);
				expect(d.title.length).toBeGreaterThan(2);
			}
	});

	test('every card a move spends is reported, so the hand can lift it', () => {
		for (const v of Object.values(all))
			for (const a of v.legal) {
				const ids = cardsIn(a);
				if ('card' in a && a.card !== null && typeof a.card === 'object')
					expect(ids).toContain(a.card.card);
				if (a.type === 'discard') expect(ids).toEqual(a.cards.map((c) => c.card));
				if (a.type === 'keepThree') expect(ids).toEqual(a.back);
				if (a.type === 'edict') expect(ids).toEqual(a.cards.map((c) => c.card));
			}
		expect(cardsIn({ type: 'rally', card: 7, face: null })).toEqual([7]);
		expect(cardsIn({ type: 'takeDominance', card: 3, pay: { card: 9, face: 1 } })).toEqual([9]);
	});

	test('a card is named when it is spent', () => {
		const a = ofType(all.marquise.legal, 'overtime')[0];
		const c = ctx('marquise');
		const d = describeDraft(a, c);
		expect(d.lines.join(' ')).toContain(cardOf(a.card.face)!.name);
		const faces: CardView[] = d.faces;
		expect(faces).toEqual([{ card: a.card.card, face: a.card.face }]);
	});

	test('a move planned in an Edict column says which column', () => {
		const a = ofType(all.eyrie.legal, 'edictMove')[0];
		const d = describeDraft(a, ctx('eyrie'));
		expect(d.lines.join(' ')).toContain('Edict');
		expect(d.marks.moves).toEqual([a.step]);
	});
});
