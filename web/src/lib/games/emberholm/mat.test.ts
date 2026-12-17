import { describe, expect, test } from 'bun:test';
import views from '#lib/design/emberholm-views.json';
import { PIECES, WIN_POINTS, type PrivateView, type PublicView } from '#lib/engine/emberholm.js';
import { ASH_WIN_POINTS, HELD_LIMIT } from '#lib/engine/ashfleet.js';
import { SHIPS } from '#lib/engine/tidewild.js';
import { panelOf } from '#lib/design/table/panel.js';
import { goalOf, handLimitOf, matFor, pointsOf } from './mat.js';

type View = { public: PublicView; private: PrivateView };
const all = views as unknown as Record<string, View>;
const view = (k: string) => all[k];
/** The seat a design view was dumped for: the one whose hand the private view holds. */
const me = (v: View) => v.public.players.findIndex((p) => p.cards === v.private.hand.length);
const stat = (m: ReturnType<typeof matFor>, id: string) => m.stats.find((s) => s.id === id);

describe('Emberholm mats', () => {
	test('every seat of every state: score, pieces against the supply, cards held', () => {
		for (const [k, v] of Object.entries(all)) {
			const pub = v.public;
			for (let s = 0; s < pub.seats; s++) {
				const m = matFor(pub, s);
				const p = pub.players[s];
				expect(m.seat).toBe(s);
				expect(m.score, k).toBe(pub.finalPoints?.[s] ?? p.points);
				expect(m.goal).toBe(goalOf(pub));
				expect(m.hidden).toBeUndefined();
				expect(stat(m, 'settlement')).toMatchObject({
					value: p.settlements,
					max: PIECES.settlement
				});
				expect(stat(m, 'city')).toMatchObject({ value: p.cities, max: PIECES.city });
				expect(stat(m, 'road')?.value).toBe(p.roadLen);
				expect(m.piles[0]).toMatchObject({ id: 'cards', count: p.cards });
			}
		}
	});

	test('your own mat counts the points only you can see', () => {
		const v = view('main');
		const s = me(v);
		expect(s).toBeGreaterThanOrEqual(0);
		const m = matFor(v.public, s, v.private);
		expect(m.score).toBe(v.private.points);
		const hidden = v.private.points - v.public.players[s].points;
		expect(m.hidden).toBe(hidden > 0 ? hidden : undefined);
		// nobody else's mat shows your hidden points
		expect(matFor(v.public, (s + 1) % v.public.seats).hidden).toBeUndefined();
	});

	test('the goal follows the game: base, Ashfleet, a Tidewild scenario', () => {
		expect(goalOf(view('main').public)).toBe(WIN_POINTS);
		expect(goalOf(view('ashMain').public)).toBe(ASH_WIN_POINTS);
		const tide = view('tideMain').public;
		expect(goalOf(tide)).toBe(tide.tidewild!.winPoints);
	});

	test('the base game shows development cards and knights; Ashfleet progress, guards, tracks', () => {
		const base = matFor(view('main').public, 0);
		expect(base.piles.map((p) => p.id)).toEqual(['cards', 'devs']);
		expect(stat(base, 'knights')?.value).toBe(view('main').public.players[0].knights);
		expect(stat(base, 'guards')).toBeUndefined();

		const pub = view('ashMain').public;
		const ash = matFor(pub, 1);
		const a = pub.ashfleet!.players[1];
		expect(ash.piles[1]).toMatchObject({ id: 'progress', count: a.held });
		expect(stat(ash, 'guards')?.value).toBe(a.strength);
		expect(['trade', 'politics', 'science'].map((t) => stat(ash, t)?.value)).toEqual(a.levels);
		expect(stat(ash, 'knights')).toBeUndefined();
	});

	test('Tidewild: ships at sea, and a goal scenario tallies its goal', () => {
		for (const k of ['tideMain', 'tideSix', 'tideWeavers', 'tideKin', 'tideWorks', 'tideKeeps']) {
			const pub = view(k).public;
			const t = pub.tidewild!;
			for (let s = 0; s < pub.seats; s++) {
				const m = matFor(pub, s);
				expect(stat(m, 'ships')?.value, k).toBe(SHIPS - t.shipsLeft[s]);
				if (t.goal) expect(stat(m, 'goal')?.value, k).toBe(t.goal.tally[s]);
				else expect(stat(m, 'goal'), k).toBeUndefined();
			}
		}
	});

	test('honours go to their holder only', () => {
		for (const v of Object.values(all)) {
			const pub = v.public;
			for (let s = 0; s < pub.seats; s++) {
				const b = matFor(pub, s).badges;
				expect(b.some((x) => x.startsWith('Longest'))).toBe(pub.longest === s);
				expect(b.includes('Strongest watch +2')).toBe(pub.largest === s && !pub.ashfleet);
			}
		}
	});

	test('the points breakdown adds up to the score, for everyone and for you', () => {
		for (const [k, v] of Object.entries(all)) {
			const pub = v.public;
			const sum = (rows: { points: number }[]) => rows.reduce((a, r) => a + r.points, 0);
			for (let s = 0; s < pub.seats; s++) {
				const rows = pointsOf(pub, s);
				expect(sum(rows), `${k} seat ${s}`).toBe(matFor(pub, s).score as number);
				for (const r of rows) expect(r.points, `${k} ${r.label}`).toBeGreaterThanOrEqual(0);
			}
			const s = me(v);
			if (s >= 0)
				expect(sum(pointsOf(pub, s, v.private)), k).toBe(matFor(pub, s, v.private).score as number);
		}
	});

	test("the hand limit: 7, or each Ashfleet player's own", () => {
		for (const v of Object.values(all)) {
			const pub = v.public;
			for (let s = 0; s < pub.seats; s++) {
				const want = pub.ashfleet ? pub.ashfleet.players[s].handLimit : 7;
				expect(handLimitOf(pub, s)).toBe(want);
				expect(matFor(pub, s).piles[0].limit).toBe(want);
			}
		}
	});

	test('seat panels include progress cards in Ashfleet and dev cards in the base game', () => {
		const ashPub = view('ashMain').public;
		for (let s = 0; s < ashPub.seats; s++) {
			const stats = panelOf(matFor(ashPub, s)).stats;
			const prog = stats.find((x) => x.label === 'progress');
			expect(prog).toMatchObject({
				value: ashPub.ashfleet!.players[s].held,
				of: HELD_LIMIT
			});
		}

		const basePub = view('main').public;
		for (let s = 0; s < basePub.seats; s++) {
			const stats = panelOf(matFor(basePub, s)).stats;
			expect(stats.find((x) => x.label === 'devs')?.value).toBe(basePub.players[s].devs);
		}
	});
});
