/** Replays the scripted Mainline tutorial on the real engine: every guard, step and score. */
import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { initSync, ScriptedTable } from '../../engine/pkg/mainline/mainline_wasm.js';
import type { Snapshot } from '../../engine/index.js';
import type { Action, PrivateView, PublicView } from '../../engine/mainline.js';
import { mainlineTutorial as def } from './mainline.js';

initSync({
	module: readFileSync(resolve(import.meta.dir, '../../engine/pkg/mainline/mainline_wasm_bg.wasm'))
});

const YOURS: Record<number, Action> = {
	0: { type: 'keepTickets', cards: [116, 117] },
	2: { type: 'takeRow', slot: 0 },
	3: { type: 'takeDeck' },
	6: { type: 'claim', route: 16, cards: [0, 1] },
	8: { type: 'claim', route: 33, cards: [2, 3, 8] },
	11: { type: 'takeRow', slot: 1 },
	12: { type: 'takeDeck' },
	15: { type: 'claim', route: 71, cards: [14, 9] },
	16: { type: 'payTunnel', cards: [20] },
	19: { type: 'takeRow', slot: 1 },
	22: { type: 'build', city: 29, cards: [19] }
};

test('the tutorial plays through: every kind of link, both tickets done', () => {
	const table = new ScriptedTable(
		JSON.stringify({ seats: def.seats, config: def.config }),
		JSON.stringify(def.script)
	);
	const snap = () => JSON.parse(table.snapshot(0)) as Snapshot<PublicView, PrivateView, Action>;
	const ctx = () => {
		const s = snap();
		return { pub: s.public!, priv: s.private, snap: s, draft: null, me: 0, ply };
	};
	let ply = 0;
	for (const step of def.steps) {
		if (step.kind === 'explain') continue;
		for (let n = 0; !step.completeWhen!(ctx()); n++) {
			expect(n, `stuck at ${step.id}, ply ${ply}`).toBeLessThan(4);
			const bot = def.botMoves.find((m) => m.ply === ply);
			// the learner is only asked to act on their own turn, and only watches on Ada's
			expect([step.id, ply, !!bot]).toEqual([step.id, ply, step.kind === 'observe']);
			const a = bot?.action ?? YOURS[ply];
			if (!bot) expect(step.guard!.allowAction!(a), step.id).toBe(true);
			table.act(bot?.seat ?? 0, JSON.stringify(a));
			ply++;
		}
	}
	const { pub, priv } = ctx();
	expect(ply).toBe(23);
	expect(pub.players[0].points).toBe(2 + 4 + 2);
	expect(priv!.tickets.map((t) => [t.ticket, t.done, t.borrowed])).toEqual([
		[38, true, false],
		[37, false, true]
	]);
	expect(priv!.hand).toEqual([]);
	table.free();
});
