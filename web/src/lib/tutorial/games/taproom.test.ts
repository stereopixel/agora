/**
 * Headless WASM replay test for the Taproom tutorial.
 *
 * Drives the real `taproom_wasm` `ScriptedTable` end-to-end through every step,
 * verifying that every human move, bot move, shuffle, roll, and Goal Tracker
 * predicate succeeds and ends in a decisive victory.
 */
import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Action, PublicView } from '#lib/engine/taproom.js';
import { nextToCollect } from '#lib/games/taproom/plan.js';
import type { Snapshot } from '#lib/engine/index.js';
import { initSync, ScriptedTable } from '../../engine/pkg/taproom/taproom_wasm.js';
import { taproomTutorial } from './taproom.js';

const WASM_PATH = resolve(import.meta.dir, '../../engine/pkg/taproom/taproom_wasm_bg.wasm');

describe('taproom tutorial script', () => {
	it('replays cleanly through all 3 evenings to a win', () => {
		initSync({ module: readFileSync(WASM_PATH) });

		const eng = new ScriptedTable(
			JSON.stringify({ seats: taproomTutorial.seats, config: taproomTutorial.config }),
			JSON.stringify(taproomTutorial.script)
		);

		let ply = 0;
		const me = taproomTutorial.humanSeat ?? 0;

		const botByPly = new Map(taproomTutorial.botMoves.map((m) => [m.ply, m]));

		const flushBots = () => {
			while (botByPly.has(ply)) {
				const bm = botByPly.get(ply)!;
				eng.act(bm.seat, JSON.stringify(bm.action));
				ply += 1;
			}
		};

		const human = (action: Action) => {
			eng.act(me, JSON.stringify(action));
			ply += 1;
			flushBots();
		};

		const pub = () =>
			(JSON.parse(eng.snapshot(me)) as Snapshot<PublicView, { seat: number }, Action>).public!;

		/** What the bar's "Collect all" sends, one die at a time. */
		const collectAll = () => {
			for (;;) {
				const p = pub().players[me];
				const legal = p.dice
					.filter((d) => d.at)
					.map((d): Action => ({ type: 'remove', die: d.id }));
				const next = nextToCollect(legal, p);
				if (!next) return;
				human({ type: 'remove', die: next.id });
			}
		};

		// Initial state: Evening 1 Draw phase, 3 tables filled (Reg2, Reg2, Reg1)
		expect(pub().turn).toBe(1);
		expect(pub().turns).toBe(3);
		expect(pub().phase).toBe('draw');
		expect(pub().players[me].tables.length).toBe(3);
		expect(pub().players[me].drawn[2]).toBe(1); // Server
		expect(pub().players[me].drawn[4]).toBe(1); // Brewer

		// === EVENING 1 ===
		human({ type: 'keep' });
		expect(pub().phase).toBe('draft');

		// Draft 4 white dice
		human({ type: 'pick', index: 0 }); // 1
		human({ type: 'pick', index: 0 }); // 6
		human({ type: 'pick', index: 0 }); // 5
		human({ type: 'pick', index: 0 }); // 2
		expect(pub().phase).toBe('plan');

		// Plan: two 2s on tables 0 & 1, 1 & 6 on Brewer, 5 on Monk
		const e1Dice = pub().players[me].dice;
		const e1Twos = e1Dice.filter((d) => d.value === 2);
		const e1One = e1Dice.find((d) => d.value === 1)!;
		const e1Six = e1Dice.find((d) => d.value === 6)!;
		const e1Five = e1Dice.find((d) => d.value === 5)!;
		expect(e1Twos.length).toBe(2);

		human({ type: 'place', die: e1Twos[0].id, space: { type: 'table', index: 0 } });
		human({ type: 'place', die: e1Twos[1].id, space: { type: 'table', index: 1 } });
		human({ type: 'place', die: e1One.id, space: { type: 'brewer' } });
		human({ type: 'place', die: e1Six.id, space: { type: 'brewer' } });
		human({ type: 'place', die: e1Five.id, space: { type: 'monk' } });
		human({ type: 'ready' });
		expect(pub().phase).toBe('serve');
		expect(pub().serving).toBe(me);

		// Serve: collect all 5 dice
		collectAll();
		expect(pub().players[me].thalers).toBe(4);
		expect(pub().players[me].beer).toBe(4);
		expect(pub().players[me].monastery).toBe(1);

		// Buy Dishwasher (3 Thalers) & Recruit Guest 117 (4 Beer -> +1 Monk -> Monastery space 2 -> Barback!)
		human({ type: 'buy', kind: 'dishwasher' });
		human({ type: 'recruit', card: 117 });
		expect(pub().players[me].monastery).toBe(2);
		human({ type: 'done' });

		// === EVENING 2 ===
		expect(pub().turn).toBe(2);
		expect(pub().phase).toBe('bonus');
		human({ type: 'choose', option: 1 }); // Barback
		expect(pub().phase).toBe('draw');
		expect(pub().players[me].tables.length).toBe(4); // Table card gave 4th table!
		expect(pub().players[me].drawn[0]).toBe(2); // 2 Barbacks!
		expect(pub().players[me].drawn[1]).toBe(1); // 1 Dishwasher!

		human({ type: 'keep' });
		expect(pub().phase).toBe('draft');

		human({ type: 'pick', index: 0 }); // 2
		human({ type: 'pick', index: 0 }); // 2
		human({ type: 'pick', index: 0 }); // 1
		human({ type: 'pick', index: 0 }); // 2
		expect(pub().phase).toBe('plan');

		const e2Dice = pub().players[me].dice;
		const e2Twos = e2Dice.filter((d) => d.value === 2);
		const e2One = e2Dice.find((d) => d.value === 1)!;
		expect(e2Twos.length).toBe(3);

		// Boost a 2 onto Table 0 (Guest 88, needs 3) with Dishwasher!
		human({ type: 'place', die: e2Twos[0].id, space: { type: 'table', index: 0 } });
		human({ type: 'place', die: e2Twos[1].id, space: { type: 'table', index: 1 } });
		human({ type: 'place', die: e2Twos[2].id, space: { type: 'table', index: 2 } });
		human({ type: 'place', die: e2One.id, space: { type: 'brewer' } });
		human({ type: 'ready' });
		// Ada served first in Evening 2, so after flushBots it is now our Serve turn!
		expect(pub().phase).toBe('serve');
		expect(pub().serving).toBe(me);

		collectAll();
		expect(pub().players[me].thalers).toBe(8);
		expect(pub().players[me].beer).toBe(3);

		// Improve the Safe (6 Thalers -> +10 VP Noble onto top of deck!)
		human({ type: 'upgrade', tile: 'safe', returns: 0 });
		expect(pub().players[me].upgraded[5]).toBe(true);
		expect(pub().nobles).toBe(60);
		human({ type: 'done' });

		// === EVENING 3 (Final Evening) ===
		expect(pub().turn).toBe(3);
		expect(pub().phase).toBe('bonus');
		human({ type: 'choose', option: 0 }); // +1 extra coloured die
		expect(pub().phase).toBe('draw');
		expect(pub().players[me].tables[0]?.face).toBe(5); // 10-VP Noble!
		expect(pub().players[me].drawn[4]).toBe(1); // Brewer
		expect(pub().players[me].drawn[2]).toBe(1); // Server
		expect(pub().players[me].drawn[0]).toBe(2); // 2 Barbacks

		human({ type: 'keep' });
		expect(pub().phase).toBe('draft');

		human({ type: 'pick', index: 0 }); // 6
		human({ type: 'pick', index: 0 }); // 4
		human({ type: 'pick', index: 0 }); // 2
		human({ type: 'pick', index: 0 }); // 2
		expect(pub().phase).toBe('plan');

		const e3Dice = pub().players[me].dice;
		const e3Sixes = e3Dice.filter((d) => d.value === 6);
		const e3One = e3Dice.find((d) => d.value === 1)!;
		const e3Four = e3Dice.find((d) => d.value === 4)!;
		const e3Twos = e3Dice.filter((d) => d.value === 2);
		expect(e3Sixes.length).toBe(2);
		expect(e3Twos.length).toBe(2);

		human({ type: 'place', die: e3Sixes[0].id, space: { type: 'brewer' } });
		human({ type: 'place', die: e3One.id, space: { type: 'brewer' } });
		human({ type: 'place', die: e3Sixes[1].id, space: { type: 'brewer' } });
		human({ type: 'place', die: e3Four.id, space: { type: 'barrel' } });
		human({ type: 'place', die: e3Twos[0].id, space: { type: 'table', index: 0 } });
		human({ type: 'place', die: e3Twos[1].id, space: { type: 'table', index: 2 } });
		human({ type: 'ready' });
		expect(pub().phase).toBe('serve');
		expect(pub().serving).toBe(me);

		collectAll();
		expect(pub().players[me].beer).toBe(11);
		expect(pub().players[me].thalers).toBe(6);

		// Recruit 1 Noble (9 Beer -> +10 VP) & Buy Table (5 Thalers -> +2 VP)
		human({ type: 'nobles', count: 1 });
		expect(pub().nobles).toBe(59);
		human({ type: 'buy', kind: 'table' });
		human({ type: 'done' });

		// Game over!
		expect(pub().phase).toBe('over');
		expect(pub().outcome).toBeTruthy();
		expect(pub().outcome![0].seat).toBe(me);
		expect(pub().outcome![0].rank).toBe(1);
		expect(pub().players[me].score).toBe(31);
		expect(pub().players[1].score).toBeLessThan(pub().players[me].score!);

		// All Goal Tracker goals should be complete!
		for (const goal of taproomTutorial.goals) {
			expect(goal.progress(pub(), me).done).toBe(true);
		}

		eng.free();
	});
});
