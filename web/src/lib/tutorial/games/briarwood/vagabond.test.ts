import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Action, PrivateView, PublicView } from '#lib/engine/briarwood.js';
import { initSync, ScriptedTable } from '#lib/engine/pkg/briarwood/briarwood_wasm.js';
import { vagabondTutorial } from './vagabond.js';

const wasmPath = resolve(import.meta.dir, '../../../engine/pkg/briarwood/briarwood_wasm_bg.wasm');
initSync({ module: readFileSync(wasmPath) });

describe('briarwood vagabond tutorial', () => {
	test('replays cleanly through all scripted plys to a 10-0-0 victory', () => {
		const def = vagabondTutorial;
		const eng = new ScriptedTable(
			JSON.stringify({ seats: def.seats, config: def.config }),
			JSON.stringify(def.script)
		);
		const snap = (s = 0): { public: PublicView; private: PrivateView } =>
			JSON.parse(eng.snapshot(s));

		const humanActions: Action[] = [
			{ type: 'pick', faction: 'vagabond' },
			{ type: 'character', character: 'mender' },
			{ type: 'placeVagabond', forest: 2 },
			{ type: 'slink', to: { glade: 5 }, allies: null },
			{ type: 'explore' },
			{ type: 'quest', card: 54, draw: false },
			{ type: 'aid', target: 1, item: 3, card: 0, take: null },
			{ type: 'next' },
			{ type: 'refresh', items: [1, 3, 0] },
			{ type: 'next' },
			{ type: 'quest', card: 55, draw: false },
			{ type: 'aid', target: 1, item: 0, card: 1, take: null },
			{ type: 'aid', target: 1, item: 4, card: 2, take: null },
			{ type: 'next' },
			{ type: 'refresh', items: [0, 1, 3] },
			{ type: 'slink', to: { glade: 2 }, allies: null },
			{ type: 'explore' },
			{ type: 'craft', card: 12, face: 37, glades: [2] },
			{ type: 'travel', to: 11, allies: null },
			{ type: 'aid', target: 2, item: 5, card: 9, take: null }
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
