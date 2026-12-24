/** Replays the scripted Hedgerow tutorial on the real engine: every guard, step and score. */
import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { initSync, ScriptedTable } from '../../engine/pkg/hedgerow/hedgerow_wasm.js';
import type { Action, PrivateView, PublicView, Spot } from '../../engine/hedgerow.js';
import type { Snapshot } from '../../engine/index.js';
import { hedgerowTutorial as def } from './hedgerow.js';

initSync({
	module: readFileSync(resolve(import.meta.dir, '../../engine/pkg/hedgerow/hedgerow_wasm_bg.wasm'))
});

const copse: Spot = { habitat: 'copse', col: 0 };
const mere: Spot = { habitat: 'mere', col: 0 };
const YOURS: Record<number, Action> = {
	0: { type: 'keep', birds: [0, 2], study: 180, food: [1, 1, 1, 0, 0] },
	2: { type: 'play', card: 0, bird: 113, habitat: 'copse', food: [0, 1, 0, 0, 0], eggs: [] },
	5: { type: 'use', habitat: 'copse' },
	6: { type: 'take', face: 'grub', food: 'grub' },
	7: { type: 'skip' },
	9: { type: 'play', card: 2, bird: 127, habitat: 'mere', food: [1, 0, 0, 0, 0], eggs: [] },
	12: { type: 'use', habitat: 'meadow' },
	13: { type: 'lay', spots: [copse, mere], pay: null },
	16: { type: 'use', habitat: 'mere' },
	17: { type: 'drawPath', slot: 1 },
	18: { type: 'skip' },
	19: { type: 'lay', spots: [copse], pay: null },
	22: { type: 'play', card: 11, bird: 123, habitat: 'copse', food: [1, 0, 0, 0, 0], eggs: [copse] }
};

test('the tutorial plays through: every kind of turn, and the study done', () => {
	const table = new ScriptedTable(
		JSON.stringify({ seats: def.seats, config: def.config }),
		JSON.stringify(def.script)
	);
	let ply = 0;
	const ctx = () => {
		const s = JSON.parse(table.snapshot(0)) as Snapshot<PublicView, PrivateView, Action>;
		return { pub: s.public!, priv: s.private, snap: s, draft: null, me: 0, ply };
	};
	for (const step of def.steps) {
		if (step.kind === 'explain') continue;
		for (let n = 0; !step.completeWhen!(ctx()); n++) {
			expect(n, `stuck at ${step.id}, ply ${ply}`).toBeLessThan(4);
			const bot = def.botMoves.find((m) => m.ply === ply);
			expect([step.id, ply, !!bot]).toEqual([step.id, ply, step.kind === 'observe']);
			const a = bot?.action ?? YOURS[ply];
			if (!bot) expect(step.guard!.allowAction!(a), step.id).toBe(true);
			table.act(bot?.seat ?? 0, JSON.stringify(a));
			ply++;
		}
	}
	const { pub, priv } = ctx();
	expect(ply).toBe(23);
	expect(pub.players[0].rows.map((r) => r.length)).toEqual([2, 0, 1]);
	expect(pub.players[0].points).toBe(8);
	expect(priv!.studies).toMatchObject([{ study: 16, count: 3, points: 3 }]);
	table.free();
});
