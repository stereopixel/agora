import { describe, expect, test } from 'bun:test';
import views from '#lib/design/driftwake-views.json' with { type: 'json' };
import type { Action, PrivateView, PublicView } from '#lib/engine/driftwake.js';
import { crewOf, shipPartDef } from './data.js';
import { marksFor } from './marks.js';

const at = (k: keyof typeof views) => {
	const v = views[k];
	const pub = v.public as unknown as PublicView;
	const priv = v.private as unknown as PrivateView;
	const legal = v.legal as unknown as Action[];
	return { pub, priv, me: priv.seat, m: marksFor(pub.players, priv.seat, legal) };
};

describe('what is marked', () => {
	test('cards you can play now are in your hand', () => {
		const { m, priv } = at('execute');
		expect(m.hand.size).toBeGreaterThan(0);
		for (const c of m.hand) expect(priv.hand.some((h) => h.card === c)).toBe(true);
		expect(m.slots.size + m.crew.size).toBe(0);
	});
	test('in the Armory, exactly what your Credits cover', () => {
		const { m, pub, me } = at('buying');
		const have = pub.players[me].credits;
		const slots = pub.armory.flatMap((id, i) =>
			id !== null && shipPartDef(id).cost <= have ? [i] : []
		);
		const crew = pub.crewRow.filter((c) => crewOf(c.face)!.cost <= have).map((c) => c.card);
		expect([...m.slots]).toEqual(slots);
		expect([...m.crew].sort()).toEqual(crew.sort());
	});
	test('picking a contract marks nothing: all of them are open', () => {
		const { m } = at('planning');
		expect(m.hand.size + m.slots.size + m.crew.size + m.hire.size).toBe(0);
	});
	test('nothing to do, nothing marked', () => {
		const { pub, me } = at('execute');
		const m = marksFor(pub.players, me, []);
		expect(Object.values(m).every((s) => s.size === 0)).toBe(true);
	});
});
