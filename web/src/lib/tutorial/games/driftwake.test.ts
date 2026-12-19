import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { driftwake } from '#lib/engine/games/driftwake.js';
import type { Action, PrivateView, PublicView, Shown } from '#lib/engine/driftwake.js';
import type { Snapshot } from '#lib/engine/index.js';
import { driftwakeTutorial } from './driftwake.js';

const wasmPath = resolve(import.meta.dir, '../../engine/pkg/driftwake/driftwake_wasm_bg.wasm');

const EMPTY_HOW = {
	req: null,
	alt: false,
	die: null,
	dice: [],
	trash: null,
	cards: [],
	crew: null,
	ram: false
};

function findCard(hand: Shown[], face: number): Shown {
	const c = hand.find((x) => x.face === face);
	if (!c) throw new Error(`Card face ${face} not in hand`);
	return c;
}

describe('driftwake tutorial script', () => {
	test('replays cleanly on real WASM to a 5–0–0 victory with all guards and goals satisfied', () => {
		driftwake.initSync({ module: readFileSync(wasmPath) });
		const t = new driftwake.ScriptedTable!(
			JSON.stringify({ seats: driftwakeTutorial.seats, config: driftwakeTutorial.config }),
			JSON.stringify(driftwakeTutorial.script)
		);

		let ply = 0;
		const botByPly = new Map(driftwakeTutorial.botMoves.map((m) => [m.ply, m]));

		const snap = () => JSON.parse(t.snapshot(0)) as Snapshot<PublicView, PrivateView, Action>;
		const runBots = () => {
			while (botByPly.has(ply)) {
				const b = botByPly.get(ply)!;
				t.act(b.seat, JSON.stringify(b.action));
				ply += 1;
			}
		};

		const humanSteps: ((s: Snapshot<PublicView, PrivateView, Action>) => Action)[] = [
			// Keep Objectives: drop Turncoat (id 14)
			(s) => ({
				type: 'keepObjectives',
				drop: s.private!.objectives.find((o) => o.id === 14)!.card
			}),
			// Turn 1: Solo Flare Escape (slot 0)
			() => ({ type: 'solo', slot: 0 }),
			(s) => ({ type: 'play', card: findCard(s.private!.hand, 0), how: EMPTY_HOW }),
			(s) => ({ type: 'play', card: findCard(s.private!.hand, 0), how: EMPTY_HOW }),
			(s) => ({ type: 'play', card: findCard(s.private!.hand, 1), how: EMPTY_HOW }),
			(s) => ({ type: 'play', card: findCard(s.private!.hand, 2), how: EMPTY_HOW }),
			(s) => ({ type: 'play', card: findCard(s.private!.hand, 2), how: EMPTY_HOW }),
			() => ({ type: 'pass', to: null }),
			// Turn 1 Buying: Echo Plate (slot 0) + Hob Darrow + Done
			() => ({ type: 'buyShipPart', slot: 0 }),
			(s) => ({ type: 'buyCrew', card: s.public!.crewRow.find((c) => c.face === 104)!.card }),
			() => ({ type: 'done' }),
			// Turn 1 Objectives: Claim Lone Rescuer (id 22)
			(s) => ({
				type: 'claim',
				cards: [{ card: s.private!.objectives.find((o) => o.id === 22)!.card, face: 222 }]
			}),
			// Turn 2: Accept Ada's deal on Ghost Hulk, then play Reactor + 2x Damage 1 + Pass
			() => ({ type: 'accept', id: 1 }),
			(s) => ({ type: 'play', card: findCard(s.private!.hand, 0), how: EMPTY_HOW }),
			(s) => ({ type: 'play', card: findCard(s.private!.hand, 3), how: EMPTY_HOW }),
			(s) => ({ type: 'play', card: findCard(s.private!.hand, 3), how: EMPTY_HOW }),
			() => ({ type: 'pass', to: null }),
			// Turn 4: Negotiate Stranded Envoy (slot 2) with Ada & Ben
			() => ({ type: 'negotiate', slot: 2 }),
			() => ({
				type: 'propose',
				shares: [
					{ seat: 0, prestige: 1, credits: 0, bonus: 0, dice: 0 },
					{ seat: 1, prestige: 0, credits: 1, bonus: 1, dice: 1 },
					{ seat: 2, prestige: 0, credits: 1, bonus: 0, dice: 1 }
				]
			}),
			() => ({ type: 'launch', id: 1, order: [0, 1, 2] }),
			// Free Shield via Echo Plate + Hob Darrow (+1 Action) + Pass to Ada
			(s) => ({ type: 'play', card: findCard(s.private!.hand, 2), how: EMPTY_HOW }),
			(s) => ({
				type: 'play',
				card: findCard(s.private!.hand, 104),
				how: { ...EMPTY_HOW, alt: true }
			}),
			() => ({ type: 'pass', to: 1 }),
			// Turn 4 Buying: Done
			() => ({ type: 'done' }),
			// Turn 4 Objectives: Claim Grand Fleet (id 21) -> 5 Prestige!
			(s) => ({
				type: 'claim',
				cards: [{ card: s.private!.objectives.find((o) => o.id === 21)!.card, face: 221 }]
			})
		];

		const actionSteps = driftwakeTutorial.steps.filter((st) => st.kind === 'action');
		expect(actionSteps.length).toBe(humanSteps.length);

		for (let i = 0; i < humanSteps.length; i++) {
			runBots();
			const s = snap();
			const action = humanSteps[i](s);
			const guard = actionSteps[i].guard?.allowAction;
			if (guard) expect(guard(action)).toBe(true);
			t.act(0, JSON.stringify(action));
			ply += 1;
		}
		runBots();

		const end = snap();
		t.free();

		expect(end.stage.kind).toBe('done');
		expect(end.public!.phase).toBe('over');
		expect(end.public!.outcome?.[0].seat).toBe(0);
		expect(end.public!.players.map((p) => p.prestige)).toEqual([5, 0, 0]);
		expect(end.public!.players[0].shipParts).toEqual([8]);
		expect(end.public!.players[0].crew).toEqual([4]);
		expect(end.public!.players[0].claimed.length).toBe(2);

		for (const g of driftwakeTutorial.goals) {
			expect(g.progress(end.public!, 0).done).toBe(true);
		}
	});
});
