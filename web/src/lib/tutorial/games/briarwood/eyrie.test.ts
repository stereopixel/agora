import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Action, PrivateView, PublicView } from '#lib/engine/briarwood.js';
import { initSync, ScriptedTable } from '#lib/engine/pkg/briarwood/briarwood_wasm.js';
import { eyrieTutorial } from './eyrie.js';

const wasmPath = resolve(import.meta.dir, '../../../engine/pkg/briarwood/briarwood_wasm_bg.wasm');
initSync({ module: readFileSync(wasmPath) });

describe('briarwood eyrie tutorial', () => {
	test('replays cleanly through all scripted plys to a 10-0 victory', () => {
		const def = eyrieTutorial;
		const eng = new ScriptedTable(
			JSON.stringify({ seats: def.seats, config: def.config }),
			JSON.stringify(def.script)
		);
		const snap = (s = 0): { public: PublicView; private: PrivateView } =>
			JSON.parse(eng.snapshot(s));

		const humanActions: Action[] = [
			{ type: 'pick', faction: 'eyrie' },
			{ type: 'lord', lord: 'architect' },
			{ type: 'edict', cards: [{ card: 0, face: 9, column: 'build' }] },
			{ type: 'craft', card: 1, face: 5, glades: [11] },
			{ type: 'edictRecruit', slot: { card: null, column: 'recruit' }, glade: 11 },
			{
				type: 'edictMove',
				slot: { card: null, column: 'move' },
				step: { from: 11, to: 9, count: 3 }
			},
			{ type: 'edictBuild', slot: { card: 0, column: 'build' }, glade: 9 },
			{ type: 'next' },
			{ type: 'edict', cards: [{ card: 6, face: 33, column: 'battle' }] },
			{ type: 'craft', card: 2, face: 38, glades: [9] },
			{ type: 'edictRecruit', slot: { card: null, column: 'recruit' }, glade: 11 },
			{
				type: 'edictMove',
				slot: { card: null, column: 'move' },
				step: { from: 11, to: 6, count: 3 }
			},
			{ type: 'edictBattle', slot: { card: 6, column: 'battle' }, glade: 9, defender: 1 },
			{ type: 'edictBuild', slot: { card: 0, column: 'build' }, glade: 6 },
			{ type: 'next' },
			{ type: 'edict', cards: [{ card: 9, face: 18, column: 'move' }] },
			{ type: 'craft', card: 8, face: 11, glades: [6] },
			{ type: 'edictRecruit', slot: { card: null, column: 'recruit' }, glade: 11 },
			{
				type: 'edictMove',
				slot: { card: null, column: 'move' },
				step: { from: 9, to: 5, count: 2 }
			},
			{ type: 'edictMove', slot: { card: 9, column: 'move' }, step: { from: 6, to: 2, count: 2 } },
			{ type: 'edictBattle', slot: { card: 6, column: 'battle' }, glade: 2, defender: 1 },
			{ type: 'edictBuild', slot: { card: 0, column: 'build' }, glade: 2 },
			{ type: 'next' }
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
