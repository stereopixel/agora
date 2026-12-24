/** Replays the scripted Colossi tutorial on the real engine: every guard, step and score. */
import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { initSync, ScriptedTable } from '../../engine/pkg/colossi/colossi_wasm.js';
import type { Snapshot } from '../../engine/index.js';
import type { Action, PrivateView, PublicView } from '../../engine/colossi.js';
import { RULES } from '../../games/colossi/data.js';
import { B, build, colossiTutorial as def } from './colossi.js';

initSync({
	module: readFileSync(resolve(import.meta.dir, '../../engine/pkg/colossi/colossi_wasm_bg.wasm'))
});

test('the buildings are the ones the texts name', () => {
	expect(RULES.buildings[B.tomb].name).toBe("Founder's Tomb");
	expect(RULES.buildings[B.hallOfNames].after).toBe("Founder's Tomb");
	expect(RULES.buildings[B.countingHouse].name).toBe('Counting House');
	expect(RULES.buildings[B.herbGarden].name).toBe('Herb Garden');
	expect(RULES.buildings[B.slingersYard].name).toBe("Slingers' Yard");
	expect(RULES.buildings[B.festivalGround].name).toBe('Festival Ground');
});

test('the tutorial plays through, with either neighbour paid', () => {
	for (const pay of [
		{ left: 2, right: 0 },
		{ left: 0, right: 2 }
	]) {
		const table = new ScriptedTable(
			JSON.stringify({ seats: def.seats, config: def.config }),
			JSON.stringify(def.script)
		);
		const snap = () => JSON.parse(table.snapshot(0)) as Snapshot<PublicView, PrivateView, Action>;
		let ply = 0;
		const ctx = () => {
			const s = snap();
			return { pub: s.public!, priv: s.private, snap: s, draft: null, me: 0, ply };
		};
		const yours = (): Action => {
			const hand = snap().private!.hand;
			const card = (b: number) => hand.find((h) => h.building === b)?.card ?? -1;
			return [
				build(B.cedarGrove),
				build(B.tomb, pay),
				{ type: 'sell', card: card(B.countingHouse) } as Action,
				{ type: 'raise', card: card(B.herbGarden), pay: { left: 0, right: 2 } } as Action,
				build(B.slingersYard),
				build(B.festivalGround),
				{ ...build(B.hallOfNames), card: card(B.hallOfNames), means: 'chained' } as Action
			][ply / 3];
		};
		for (const step of def.steps) {
			if (step.kind === 'explain') continue;
			for (let n = 0; !step.completeWhen!(ctx()); n++) {
				expect(n, `stuck at ${step.id}, ply ${ply}`).toBeLessThan(4);
				const bot = def.botMoves.find((m) => m.ply === ply);
				expect([step.id, ply, !!bot]).toEqual([step.id, ply, step.kind === 'observe']);
				const a = bot?.action ?? yours();
				if (!bot) {
					expect(step.guard!.allowAction!(a), step.id).toBe(true);
					expect(snap().legal, step.id).toContainEqual(a);
					// what the ring points at is really in hand
					const building = step.target;
					expect(typeof building === 'function' && building(ctx())).toStartWith('card:');
				}
				table.act(bot?.seat ?? 0, JSON.stringify(a));
				ply++;
			}
		}
		const { pub } = ctx();
		expect(ply).toBe(19);
		expect(pub.age).toBe(2);
		expect(pub.cities[0].stages).toBe(1);
		expect(pub.cities[0].conflicts.map((c) => c.points)).toEqual([1, -1]);
		table.free();
	}
});
