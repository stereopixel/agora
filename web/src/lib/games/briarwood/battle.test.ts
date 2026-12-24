/**
 * The battle sheet's truth (RULES.md R4.3): made-up rolls for each rule, then whole games on the
 * real engine, where every loss has to be the hits the sheet said.
 */
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import views from '#lib/design/briarwood-views.json';
import { initSync, ScriptedTable } from '#lib/engine/pkg/briarwood/briarwood_wasm.js';
import type { PublicView } from '#lib/engine/briarwood.js';
import { NOTHING_USED, countHits, diceFor, liveSheet, openFight, type Sheet } from './battle.js';
import { BEATS, beatViews, type Beat } from './beats.js';
import { placeSheet } from './sheet-place.js';
import { storyFor } from './story.js';

const all = views as unknown as Record<string, { public: PublicView }>;
const base = all.vagabond.public; // the Marquise, the Eyrie, the Vagabond, the Alliance
const NAMES = ['Rita', 'Ada', 'Basil', 'Cleo', 'Dora', 'Egon'];
const t = { me: 2, name: (s: number) => NAMES[s] };

const sheets = (was: PublicView, now: PublicView): Sheet[] =>
	(storyFor(was, now, t)?.steps ?? []).flatMap((x) =>
		x.parts.flatMap((p) =>
			p.kind === 'board' && (p.data as Sheet).kind === 'battle' ? [p.data as Sheet] : []
		)
	);
const beat = (k: Beat) => {
	const { before, after } = beatViews(k, base);
	return sheets(before, after);
};

describe('who hits how hard', () => {
	test('the attacker takes the higher die, but the Alliance defending does', () => {
		expect(diceFor([1, 3], 'eyrie')).toEqual([3, 1]);
		expect(diceFor([1, 3], 'alliance')).toEqual([1, 3]);
	});

	test('no more rolled hits than warriors, and the sheet says so', () => {
		const dice = beat('raid').filter((s) => s.stage === 'dice');
		expect(dice[0].sides.map((x) => [x.die, x.got, x.hits])).toEqual([
			[1, 'lower', 1],
			[3, 'higher', 1]
		]);
		expect(dice[0].sides[1].notes).toEqual(['Only 1 can hit']);
		// then the Alliance has no warrior left: one extra hit
		expect(dice[1].sides[0]).toMatchObject({ die: 0, hits: 1, notes: ['+1 no defenders'] });
	});

	test('extra hits and armour, each with its reason', () => {
		const pub: PublicView = { ...base, eyrie: { ...base.eyrie!, lord: 'marshal' } };
		const g = { ...base.glades[9], warriors: [2, 2, 0, 0, 0, 0, 0, 0, 0] as never };
		const f = {
			...openFight({ type: 'battle', glade: 9, attacker: 1, defender: 0 }, pub),
			dice: [2, 1] as [number, number],
			rolled: [2, 1] as [number, number]
		};
		const c = countHits(f, pub, g, { ...NOTHING_USED, quarter: true, armour: [true, false] });
		expect(c.hits).toEqual([4, 0]);
		expect(c.notes).toEqual([['+1 the Marshal', '+1 No Quarter'], ['Bark Armour stops the die']]);
	});

	test('an ambush hits before the dice; a Vagabond’s items take the hits', () => {
		const a = beat('ambush');
		expect(a.map((s) => s.stage)).toEqual(['meet', 'ambush', 'loss', 'dice', 'loss']);
		expect(a[1].sides[1].hits).toBe(2);
		expect(a[2].sides[0].loss).toBe('Loses 2 warriors');
		const v = beat('vagabond').at(-1)!;
		expect(v.sides.map((x) => x.loss)).toEqual([
			'1 item damaged',
			'Loses 1 warrior and a workshop'
		]);
	});

	test('every beat is told in short captions', () => {
		for (const k of Object.keys(BEATS) as Beat[]) {
			const { before, after } = beatViews(k, base);
			for (const x of storyFor(before, after, t)!.steps)
				expect(x.title.length).toBeLessThanOrEqual(34);
		}
	});

	test('a battle waiting on a choice stays on its sheet until its hits are dealt', () => {
		expect(liveSheet(all.losses.public)).toMatchObject({ stage: 'dice', sides: [{ hits: 4 }, {}] });
		expect(liveSheet(all.damage.public)).toMatchObject({ stage: 'ambush' });
		expect(liveSheet(all.outcry.public)).toBeNull();
	});
});

describe('where the sheet stands', () => {
	const size = { w: 368, h: 230 };
	const over = (p: { x: number; y: number }, w: number, g: { x: number; y: number; w: number }) =>
		p.x < g.x + g.w && p.x + w > g.x && p.y < g.y + g.w && p.y + size.h > g.y;
	test('never over its glade, always inside the stage', () => {
		for (let x = 0; x <= 780; x += 60)
			for (let y = 0; y <= 440; y += 40) {
				const g = { x, y, w: 110, h: 110 };
				const p = placeSheet({ w: 890, h: 550 }, size, g, [], false);
				expect(over(p, size.w, g)).toBe(false);
				expect(p.x >= 0 && p.y >= 0 && p.x + size.w <= 890 && p.y + size.h <= 550).toBe(true);
			}
	});
	test('on the side that hides no pieces', () => {
		const g = { x: 400, y: 200, w: 100, h: 100 };
		const near = { box: { x: 560, y: 200, w: 100, h: 100 }, weight: 1 };
		expect(placeSheet({ w: 890, h: 550 }, size, g, [near], false).x).toBeLessThan(400);
	});
	test('on a phone, along the foot: the camera brings the glade above it', () => {
		const g = { x: 10, y: 20, w: 70, h: 70 };
		expect(placeSheet({ w: 390, h: 420 }, { w: 374, h: 200 }, g, [], true)).toEqual({
			x: 8,
			y: 212
		});
	});
});

/** A small seeded source, so the games are the same every run. */
function source(seed: number) {
	let h = seed;
	return () => {
		h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
		return h / 2 ** 32;
	};
}

describe('on the real engine', () => {
	initSync({
		module: readFileSync(
			resolve(import.meta.dir, '../../engine/pkg/briarwood/briarwood_wasm_bg.wasm')
		)
	});
	const GAMES = [
		{ seats: 4, board: 'standard', riverfolk: false, underworld: false },
		{ seats: 5, board: 'frost', riverfolk: true, underworld: true },
		{ seats: 5, board: 'mountain', riverfolk: true, underworld: true },
		{ seats: 4, board: 'lake', riverfolk: true, underworld: true }
	];
	test.each(GAMES)('every loss is the hits the sheet said: %p', ({ seats, ...config }) => {
		const rnd = source(seats * 31 + config.board.length);
		const pick = <T>(xs: T[]) => xs[Math.floor(rnd() * xs.length)];
		const table = new ScriptedTable(
			JSON.stringify({ seats, config: { ...config, advanced: false, mech: 'off' } }),
			JSON.stringify({
				shuffles: [],
				randoms: Array.from({ length: 3000 }, () => Math.floor(rnd() * 4))
			})
		);
		const view = (seat: number) =>
			JSON.parse(table.snapshot(seat)) as { public: PublicView; legal: { type: string }[] };
		let was = view(0).public;
		let fought = 0;
		for (let n = 0; n < 700 && was.phase.type !== 'over'; n++) {
			const seat = [...Array(seats).keys()].find((s) => view(s).legal.length)!;
			const legal = view(seat).legal;
			const kinds = [...new Set(legal.map((a) => a.type))];
			const hot = kinds.filter((k) => /battle|ambush|effects/i.test(k));
			const kind = pick(hot.length && rnd() < 0.6 ? hot : kinds);
			table.act(seat, JSON.stringify(pick(legal.filter((a) => a.type === kind))));
			const now = view(0).public;
			for (const x of sheets(was, now)) if (x.stage === 'loss') fought += check(x);
			for (const x of storyFor(was, now, t)?.steps ?? [])
				for (const p of x.parts) if (p.kind === 'tag') expect(p.why).toBeTruthy();
			was = now;
		}
		expect(fought).toBeGreaterThan(5);
		table.free();
	});

	function check(x: Sheet): number {
		x.sides.forEach((side, k) => {
			expect(new Set(side.units.map((u) => u.id)).size).toBe(side.units.length);
			const hits = x.sides[1 - k].hits;
			if (hits === null) return;
			const lost = side.units.reduce((n, u) => n + u.lost, 0);
			const items = Number(/(\d+) item/.exec(side.loss ?? '')?.[1] ?? 0);
			if (side.faction.startsWith('vagabond')) expect(items + lost).toBeLessThanOrEqual(hits);
			else
				expect(lost).toBe(
					Math.min(
						hits,
						side.units.reduce((n, u) => n + u.n, 0)
					)
				);
		});
		return 1;
	}
});
