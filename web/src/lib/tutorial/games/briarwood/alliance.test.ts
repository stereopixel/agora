import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Action, PrivateView, PublicView } from '#lib/engine/briarwood.js';
import { initSync, ScriptedTable } from '#lib/engine/pkg/briarwood/briarwood_wasm.js';
import { allianceTutorial } from './alliance.js';

const wasmPath = resolve(import.meta.dir, '../../../engine/pkg/briarwood/briarwood_wasm_bg.wasm');
initSync({ module: readFileSync(wasmPath) });

describe('briarwood alliance tutorial', () => {
	test('replays cleanly through all scripted plys to a 10-0-0 victory', () => {
		const def = allianceTutorial;
		const eng = new ScriptedTable(
			JSON.stringify({ seats: def.seats, config: def.config }),
			JSON.stringify(def.script)
		);
		const snap = (s = 0): { public: PublicView; private: PrivateView } =>
			JSON.parse(eng.snapshot(s));

		const humanActions: Action[] = [
			{ type: 'pick', faction: 'alliance' },
			{ type: 'stir', glade: 1, supporters: [{ card: 9, face: 19 }] },
			{ type: 'stir', glade: 3, supporters: [{ card: 10, face: 38 }] },
			{ type: 'stir', glade: 7, supporters: [{ card: 11, face: 9 }] },
			{ type: 'craft', card: 0, face: 11, glades: [1] },
			{ type: 'rally', card: 2, face: null },
			{ type: 'next' },
			{
				type: 'uprising',
				glade: 1,
				supporters: [
					{ card: 2, face: 18 },
					{ card: 3, face: 14 }
				]
			},
			{ type: 'craft', card: 1, face: 12, glades: [1, 7] },
			{ type: 'drill', card: { card: 12, face: 13 } },
			{ type: 'next' },
			{ type: 'raidMove', step: { from: 1, to: 3, count: 2 } },
			{ type: 'raidRecruit', glade: 1 },
			{ type: 'craft', card: 15, face: 27, glades: [3] },
			{ type: 'next' },
			{ type: 'raidMove', step: { from: 3, to: 6, count: 1 } },
			{ type: 'organise', glade: 6 }
		];

		const botByPly = new Map(def.botMoves.map((m) => [m.ply, m]));
		let ply = 0;
		let h = 0;
		const actionSteps = def.steps.filter((s) => s.kind === 'action');
		expect(actionSteps.length).toBe(humanActions.length);

		while (snap(0).public.phase.type !== 'over') {
			const bot = botByPly.get(ply);
			if (bot) {
				eng.act(bot.seat, JSON.stringify(bot.action));
			} else {
				const a = humanActions[h];
				expect(actionSteps[h].guard?.allowAction?.(a)).toBe(true);
				eng.act(0, JSON.stringify(a));
				h++;
			}
			ply++;
		}

		const end = snap(0).public;
		expect(end.phase.type).toBe('over');
		expect(end.winner).toBe(0);
		expect(end.players[0].score).toBe(10);
		expect(end.players[1].score).toBe(0);
		expect(end.players[2].score).toBe(0);
		for (const g of def.goals) {
			expect(g.progress(end, 0).done).toBe(true);
		}
	});
});
