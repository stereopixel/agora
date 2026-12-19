/**
 * Headless verification of the scripted Quayside tutorial against the real WASM engine.
 * Replays every human + bot action in order and asserts every guard, step predicate,
 * income payout, and final standing matches.
 */
import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { initSync, ScriptedTable } from '../../engine/pkg/quayside/quayside_wasm.js';
import type { Action, PrivateView, PublicView } from '../../engine/quayside.js';
import type { Snapshot } from '../../engine/index.js';
import { quaysideTutorial } from './quayside.js';

const wasmBytes = readFileSync(
	resolve(import.meta.dir, '../../engine/pkg/quayside/quayside_wasm_bg.wasm')
);
initSync({ module: wasmBytes });

const HUMAN_ACTIONS: Array<{ ply: number; action: Action }> = [
	// Year 1 Keeping: Lots 16, 17, 22, 23, 24 (CardRefs 0..4)
	{ ply: 0, action: { type: 'keep', deeds: [0, 1, 2, 3, 4] } },
	// Year 1 Trading: accept Ada's offer (id 0), offer Ben Lanterns (91) for Bakery (101), Done
	{ ply: 4, action: { type: 'accept', id: 0, tiles: [] } },
	{
		ply: 5,
		action: {
			type: 'offer',
			to: 2,
			give: { lots: [], tiles: [91], money: 0, trades: [] },
			take: { lots: [], tiles: [101], money: 0, trades: [] }
		}
	},
	{ ply: 7, action: { type: 'done' } },
	// Year 1 Building: 3/3 Chandler (Lots 16-18) + 3/4 Bakery (Lots 22-24)
	{
		ply: 10,
		action: {
			type: 'build',
			shops: [
				{ lot: 15, tile: 85 },
				{ lot: 16, tile: 86 },
				{ lot: 17, tile: 87 },
				{ lot: 21, tile: 88 },
				{ lot: 22, tile: 89 },
				{ lot: 23, tile: 101 }
			]
		}
	},
	// Year 2 Keeping: Lots 19, 20, 21, 26 (CardRefs 21..24)
	{ ply: 13, action: { type: 'keep', deeds: [21, 22, 23, 24] } },
	// Year 2 Trading: buy Ben's built Bakery on Lot 25 (24) for 20,000 marks, then Done
	{
		ply: 16,
		action: {
			type: 'offer',
			to: 2,
			give: { lots: [], tiles: [], money: 20_000, trades: [] },
			take: { lots: [24], tiles: [], money: 0, trades: [] }
		}
	},
	{ ply: 18, action: { type: 'done' } },
	// Year 2 Building: 3/3 Sailmaker on Lots 19-21
	{
		ply: 21,
		action: {
			type: 'build',
			shops: [
				{ lot: 18, tile: 106 },
				{ lot: 19, tile: 107 },
				{ lot: 20, tile: 108 }
			]
		}
	}
];

describe('quaysideTutorial', () => {
	it('replays end-to-end through the real WASM engine and wins 290k – 200k – 200k', () => {
		const table = new ScriptedTable(
			JSON.stringify({ seats: quaysideTutorial.seats, config: quaysideTutorial.config }),
			JSON.stringify(quaysideTutorial.script)
		);
		const snap = (): Snapshot<PublicView, PrivateView, Action> =>
			JSON.parse(table.snapshot(0)) as Snapshot<PublicView, PrivateView, Action>;

		let ply = 0;
		let stepIdx = 0;
		const me = quaysideTutorial.humanSeat ?? 0;

		const advanceExplain = () => {
			while (quaysideTutorial.steps[stepIdx]?.kind === 'explain') {
				stepIdx++;
			}
		};

		const advanceComplete = () => {
			let guard = 0;
			while (guard++ < 16) {
				const st = quaysideTutorial.steps[stepIdx];
				if (!st || st.kind === 'explain' || !st.completeWhen) break;
				const s = snap();
				if (
					!st.completeWhen({
						pub: s.public!,
						priv: s.private,
						snap: s as Snapshot<PublicView, PrivateView, unknown>,
						draft: null,
						me,
						ply
					})
				) {
					break;
				}
				stepIdx++;
			}
		};

		// Verify initial Year 1 Keeping state
		const init = snap();
		expect(init.public?.phase).toBe('keeping');
		expect(init.public?.years).toBe(2);
		expect(init.private?.deeds.map((d) => d.lot)).toEqual([0, 15, 16, 21, 22, 23, 70]);

		for (let iter = 0; iter < 60 && stepIdx < quaysideTutorial.steps.length; iter++) {
			advanceExplain();
			const step = quaysideTutorial.steps[stepIdx];
			if (!step) break;

			const bot = quaysideTutorial.botMoves.find((m) => m.ply === ply);
			if (bot) {
				table.act(bot.seat, JSON.stringify(bot.action));
				ply++;
				advanceComplete();
				continue;
			}

			if (step.kind === 'action') {
				const h = HUMAN_ACTIONS.find((x) => x.ply === ply);
				expect(h, `missing human action at ply ${ply} (step ${step.id})`).toBeDefined();
				if (step.guard?.allowAction) {
					expect(
						step.guard.allowAction(h!.action),
						`guard rejected human action at ply ${ply} (step ${step.id})`
					).toBe(true);
				}
				table.act(me, JSON.stringify(h!.action));
				ply++;
				advanceComplete();
				continue;
			}

			throw new Error(`Stuck at step ${step.id} (kind=${step.kind}, ply=${ply})`);
		}

		const end = snap();
		expect(ply).toBe(24);
		expect(stepIdx).toBe(quaysideTutorial.steps.length);
		expect(end.stage.kind).toBe('done');
		expect(end.public?.phase).toBe('finished');
		expect(end.public?.money).toEqual([290_000, 200_000, 200_000]);
		expect(end.public?.history).toEqual([
			[90_000, 50_000, 60_000],
			[180_000, 90_000, 70_000]
		]);
		expect(end.public?.outcome?.[0]?.seat).toBe(0);

		for (const g of quaysideTutorial.goals) {
			expect(g.progress(end.public!, me).done, `goal ${g.id} should be done`).toBe(true);
		}

		table.free();
	});
});
