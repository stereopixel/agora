import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { emberholm } from '#lib/engine/games/emberholm.js';
import {
	COSTS,
	pickCards,
	type Action,
	type PrivateView,
	type PublicView
} from '#lib/engine/emberholm.js';
import type { Snapshot } from '#lib/engine/index.js';
import { emberholmTutorial } from './emberholm.js';

const wasmPath = resolve(import.meta.dir, '../../engine/pkg/emberholm/emberholm_wasm_bg.wasm');

describe('emberholm tutorial script', () => {
	test('replays cleanly on real WASM to a 10–2–2 victory with all goals satisfied', () => {
		emberholm.initSync({ module: readFileSync(wasmPath) });
		const t = new emberholm.ScriptedTable!(
			JSON.stringify({ seats: emberholmTutorial.seats, config: emberholmTutorial.config }),
			JSON.stringify(emberholmTutorial.script)
		);

		let ply = 0;
		const botByPly = new Map(emberholmTutorial.botMoves.map((m) => [m.ply, m]));

		const snap = () => JSON.parse(t.snapshot(0)) as Snapshot<PublicView, PrivateView, Action>;
		const runBots = () => {
			while (botByPly.has(ply)) {
				const b = botByPly.get(ply)!;
				t.act(b.seat, JSON.stringify(b.action));
				ply += 1;
			}
		};

		const humanSteps: ((s: Snapshot<PublicView, PrivateView, Action>) => Action)[] = [
			() => ({ type: 'settle', corner: 41, side: 60 }),
			() => ({ type: 'settle', corner: 12, side: 12 }),
			// Turn 1
			() => ({ type: 'roll' }),
			(s) => ({
				type: 'accept',
				id: 0,
				give: pickCards(s.private!.hand, [0, 0, 1, 0, 0, 0, 0, 0])!
			}),
			(s) => ({ type: 'road', side: 13, pay: pickCards(s.private!.hand, COSTS.road)! }),
			() => ({ type: 'end' }),
			// Turn 2
			() => ({ type: 'roll' }),
			() => ({ type: 'robber', hex: 13, victim: 1 }),
			(s) => ({
				type: 'settlement',
				corner: 13,
				pay: pickCards(s.private!.hand, COSTS.settlement)!
			}),
			() => ({ type: 'end' }),
			// Turn 3
			() => ({ type: 'roll' }),
			(s) => ({ type: 'city', corner: 41, pay: pickCards(s.private!.hand, COSTS.city)! }),
			() => ({ type: 'end' }),
			// Turn 4
			() => ({ type: 'roll' }),
			(s) => ({ type: 'city', corner: 12, pay: pickCards(s.private!.hand, COSTS.city)! }),
			(s) => ({ type: 'buy', pay: pickCards(s.private!.hand, COSTS.card)! }),
			() => ({ type: 'end' }),
			// Turn 5
			() => ({ type: 'roll' }),
			(s) => ({ type: 'road', side: 11, pay: pickCards(s.private!.hand, COSTS.road)! }),
			(s) => ({
				type: 'play',
				card: s.private!.devs.find((d) => d.dev === 'trailblazers')!.card,
				dev: 'trailblazers',
				resources: []
			}),
			() => ({ type: 'road', side: 6, pay: [] }),
			() => ({ type: 'road', side: 0, pay: [] }),
			(s) => ({
				type: 'settlement',
				corner: 3,
				pay: pickCards(s.private!.hand, COSTS.settlement)!
			}),
			() => ({ type: 'end' }),
			// Turn 6
			() => ({ type: 'roll' }),
			(s) => ({ type: 'city', corner: 13, pay: pickCards(s.private!.hand, COSTS.city)! }),
			(s) => ({
				type: 'bank',
				good: 0,
				give: pickCards(s.private!.hand, [2, 0, 0, 0, 0, 0, 0, 0])!,
				take: 3
			}),
			(s) => ({ type: 'buy', pay: pickCards(s.private!.hand, COSTS.card)! }),
			(s) => ({
				type: 'claim',
				relics: [s.private!.devs.find((d) => d.dev === 'relic')!.card]
			})
		];

		for (const makeAction of humanSteps) {
			runBots();
			const s = snap();
			const action = makeAction(s);
			t.act(0, JSON.stringify(action));
			ply += 1;
		}
		runBots();

		const end = snap();
		t.free();

		expect(end.stage.kind).toBe('done');
		expect(end.public!.phase).toBe('over');
		expect(end.public!.winner).toBe(0);
		expect(end.public!.finalPoints).toEqual([10, 2, 2]);
		expect(end.public!.longest).toBe(0);

		for (const g of emberholmTutorial.goals) {
			expect(g.progress(end.public!, 0).done).toBe(true);
		}
	});
});
