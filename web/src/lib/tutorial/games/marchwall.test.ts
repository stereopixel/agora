import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createScriptedEngine, loadGameSync } from '#lib/engine/index.js';
import { marchwall } from '#lib/engine/games/marchwall.js';
import type { Action, PrivateView, PublicView } from '#lib/engine/marchwall.js';
import { marchwallTutorial } from './marchwall.js';

const wasmPath = resolve(import.meta.dir, '../../engine/pkg/marchwall/marchwall_wasm_bg.wasm');

describe('marchwall tutorial script integrity', () => {
	it('plays all 14 scripted tiles cleanly to victory with zero rule errors', () => {
		loadGameSync('marchwall', marchwall, readFileSync(wasmPath));
		const engine = createScriptedEngine(
			'marchwall',
			{ seats: marchwallTutorial.seats, config: marchwallTutorial.config },
			marchwallTutorial.script
		);

		const humanMoves: Record<number, Action> = {
			0: { kind: 'play', x: 1, y: 0, rot: 0, deploy: { road: 2 } },
			2: { kind: 'play', x: -1, y: 0, rot: 0, deploy: null },
			4: { kind: 'play', x: 0, y: 1, rot: 2, deploy: { town: 0 } },
			6: { kind: 'play', x: 1, y: -2, rot: 0, deploy: 'priory' },
			8: { kind: 'play', x: 0, y: 2, rot: 2, deploy: { meadow: 0 } },
			10: { kind: 'play', x: -1, y: 1, rot: 0, deploy: null },
			12: { kind: 'play', x: 2, y: -2, rot: 0, deploy: { town: 0 } }
		};

		const botByPly = new Map(marchwallTutorial.botMoves.map((m) => [m.ply, m]));

		for (let ply = 0; ply < 14; ply++) {
			const snap = engine.snapshot(0);
			const pub = snap.public as PublicView;
			expect(pub.phase).toBe('placing');

			const bot = botByPly.get(ply);
			if (bot) {
				expect(pub.turn).toBe(bot.seat);
				engine.act(bot.seat, bot.action);
			} else {
				const action = humanMoves[ply];
				expect(action).toBeDefined();
				expect(pub.turn).toBe(0);
				// Verify every human action matches its corresponding tutorial step guard.
				const step = marchwallTutorial.steps.find((s) => s.guard?.allowAction?.(action));
				expect(step).toBeDefined();
				engine.act(0, action);
			}
		}

		const endSnap = engine.snapshot(0);
		const endPub = endSnap.public as PublicView;
		const endPriv = endSnap.private as PrivateView;
		expect(endPriv.previews).toEqual([]);
		expect(endPub.phase).toBe('finished');
		expect(endPub.pile).toBe(0);
		expect(endPub.scores).toEqual([25, 8]);

		// Every tutorial goal must be completed at the end of the scripted match.
		for (const g of marchwallTutorial.goals) {
			expect(g.progress(endPub, 0).done).toBe(true);
		}

		engine.free();
	});
});
