import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Action, PrivateView, PublicView } from '#lib/engine/briarwood.js';
import { initSync, ScriptedTable } from '#lib/engine/pkg/briarwood/briarwood_wasm.js';
import { marquiseTutorial } from './marquise.js';

const wasmPath = resolve(import.meta.dir, '../../../engine/pkg/briarwood/briarwood_wasm_bg.wasm');
initSync({ module: readFileSync(wasmPath) });

describe('briarwood marquise tutorial', () => {
	test('replays cleanly through all scripted plys to a 10-0 victory', () => {
		const def = marquiseTutorial;
		const eng = new ScriptedTable(
			JSON.stringify({ seats: def.seats, config: def.config }),
			JSON.stringify(def.script)
		);
		const snap = (s = 0): { public: PublicView; private: PrivateView } =>
			JSON.parse(eng.snapshot(s));

		const humanActions: Action[] = [
			{ type: 'pick', faction: 'marquise' },
			{ type: 'placeDam', glade: 0 },
			{ type: 'placeWorks', works: 'mill', glade: 0 },
			{ type: 'placeWorks', works: 'workshop', glade: 1 },
			{ type: 'placeWorks', works: 'lodge', glade: 4 },
			{ type: 'craft', card: 0, face: 11, glades: [1] },
			{ type: 'build', works: 'workshop', glade: 1, timber: [0] },
			{ type: 'recruit', glades: [4] },
			{ type: 'march', moves: [{ from: 7, to: 5, count: 1 }] },
			{ type: 'next' },
			{ type: 'craft', card: 1, face: 12, glades: [1, 1] },
			{ type: 'march', moves: [{ from: 5, to: 9, count: 2 }] },
			{ type: 'battle', glade: 9, defender: 1 },
			{ type: 'hawk', card: { card: 2, face: 3 } },
			{ type: 'overtime', card: { card: 6, face: 24 }, glade: 0 },
			{ type: 'recruit', glades: [4] },
			{ type: 'next' },
			{ type: 'craft', card: 8, face: 41, glades: [1] },
			{ type: 'build', works: 'mill', glade: 4, timber: [0] },
			{ type: 'build', works: 'workshop', glade: 3, timber: [0, 0] }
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
		for (const g of def.goals) {
			expect(g.progress(end, 0).done).toBe(true);
		}
	});
});
