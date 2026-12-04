import { describe, expect, test } from 'bun:test';
import views from '#lib/design/emberholm-views.json';
import type { Event, PublicView } from '#lib/engine/emberholm.js';
import { beats, Happenings, since, TIMING, type Beat } from './events.svelte.js';

const Z = [0, 0, 0, 0, 0, 0, 0, 0];
const c = (...n: number[]) => [...n, ...Z].slice(0, 8);

describe('what just happened', () => {
	const produced: Event = {
		type: 'produced',
		gains: [
			[0, c(2, 0, 1)],
			[2, c(0, 1)]
		],
		from: [
			{ hex: 4, seat: 0, counts: c(2) },
			{ hex: 9, seat: 0, counts: c(0, 0, 1) },
			{ hex: 9, seat: 2, counts: c(0, 1) }
		]
	};

	test('a roll, then its production, seat by seat from the roller', () => {
		const b = beats([{ type: 'rolled', seat: 2, dice: [3, 5] }, produced], 0, 4);
		expect(b.map((x) => x.kind)).toEqual(['roll', 'produce']);
		const p = b[1] as Extract<Beat, { kind: 'produce' }>;
		// seat 2 rolled: seat 2 first, then round to seat 0
		expect(p.moves.map((m) => [m.seat, m.delta])).toEqual([
			[2, 1],
			[0, 3]
		]);
		expect(p.yields.map((y) => [y.hex, y.seat])).toEqual([
			[9, 2],
			[4, 0],
			[9, 0]
		]);
		expect(p.moves[1].parts).toEqual([
			{ n: 2, good: 0 },
			{ n: 1, good: 2 }
		]);
		expect(p.mine).toEqual(c(2, 0, 1));
		expect((beats([produced], 1, 4)[0] as typeof p).mine).toEqual(Z);
	});

	test('the event die joins its roll; a shortage joins its production', () => {
		const b = beats(
			[
				{ type: 'rolled', seat: 0, dice: [1, 4] },
				{ type: 'ash', event: { type: 'event', face: 3 } },
				produced,
				{ type: 'shortage', resource: 4 }
			],
			0,
			4
		);
		expect(b[0]).toMatchObject({ kind: 'roll', face: 3 });
		expect(b[1]).toMatchObject({ kind: 'produce', short: [4] });
	});

	test("cards: one beat each, hidden ones face down, one 7's discards together", () => {
		const b = beats(
			[
				{ type: 'took', seat: 1, from: 3, got: true },
				{ type: 'took', seat: 1, from: 2, got: false },
				{ type: 'discarded', seat: 3, cards: c(1, 1, 1) },
				{ type: 'discarded', seat: 0, cards: c(0, 0, 0, 4) },
				{ type: 'traded', from: 1, to: 2, gave: c(1), got: c(0, 2) },
				{ type: 'banked', seat: 2, gave: c(4), got: 3 },
				{ type: 'bought', seat: 0 },
				{ type: 'ash', event: { type: 'drew', seat: 1, track: 'science' } }
			],
			2,
			4
		) as Extract<Beat, { kind: 'cards' }>[];
		expect(b.map((x) => x.moves.map((m) => [m.seat, m.delta]))).toEqual([
			[
				[3, -1],
				[1, 1]
			],
			[
				[3, -3],
				[0, -4]
			],
			[
				[1, 1],
				[2, -1]
			],
			[[2, -3]],
			[[0, 1]],
			[[1, 1]]
		]);
		// a theft names no good, comes from the victim
		expect(b[0].moves[1].parts).toEqual([{ n: 1, card: 'hidden' }]);
		expect(b[0].from).toBe(3);
		expect(b[2].moves[1].parts).toEqual([
			{ n: -2, good: 1 },
			{ n: 1, good: 0 }
		]);
		// yours, gains and losses: seat 2 (you) gave the bank four of good 0 for one of good 3
		expect(b[3].mine).toEqual(c(-4, 0, 0, 1));
		expect(b[4].moves[0].parts).toEqual([{ n: 1, card: 'dev' }]);
		expect(b[5].moves[0].parts).toEqual([{ n: 1, card: 'science' }]);
	});

	/** A clock the test winds by hand. */
	function fake() {
		const timers: { at: number; f: () => void }[] = [];
		let now = 0;
		const clock = {
			set: (f: () => void, ms: number) => {
				const t = { at: now + ms, f };
				timers.push(t);
				return t;
			},
			clear: (t: unknown) => void timers.splice(timers.indexOf(t as never), 1)
		};
		const run = (ms: number) => {
			const end = now + ms;
			for (;;) {
				timers.sort((a, b) => a.at - b.at);
				const t = timers[0];
				if (!t || t.at > end) break;
				timers.shift();
				now = t.at;
				t.f();
			}
			now = end;
		};
		// runes aren't compiled under bun test: plain fields will do
		(globalThis as Record<string, unknown>).$state ??= <T>(v: T) => v;
		return { clock, run };
	}
	const view = (seq: number, events: Event[]) =>
		({ seq, seats: 4, events }) as unknown as PublicView;

	test('beats play one at a time, each held, and catch up when far behind', () => {
		const { clock, run } = fake();
		const h = new Happenings(clock);
		h.feed(view(0, []), 0);
		h.feed(view(2, [{ type: 'rolled', seat: 1, dice: [2, 2] }, produced]), 0);
		expect(h.rolling?.landed).toBe(false);
		expect(h.yields).toEqual([]);
		run(TIMING.tumble);
		expect(h.rolling?.landed).toBe(true);
		run(TIMING.roll - TIMING.tumble + TIMING.gap);
		expect(h.rolling).toBeNull();
		expect(h.yields.length).toBe(3);
		expect(Object.keys(h.gains)).toEqual(['0', '2']);
		expect(h.mine?.counts).toEqual(c(2, 0, 1));
		run(TIMING.produce + TIMING.gap);
		expect(h.yields).toEqual([]);
		expect(h.gains).toEqual({});

		// a burst of twelve: only the last few are played
		const burst: Event[] = Array.from({ length: 12 }, () => ({ type: 'bought', seat: 3 }));
		h.feed(view(14, burst), 0);
		expect(h.waiting).toBeLessThanOrEqual(3);
		run(60_000);
		expect(h.waiting).toBe(0);
	});

	test('a theft names the card only for the thief and the victim, from their own hand', () => {
		const took: Event = { type: 'took', seat: 1, from: 0, got: true };
		const plays = (me: number, before: number[] | null, after: number[] | null) => {
			const { clock, run } = fake();
			const h = new Happenings(clock);
			h.feed(view(0, []), me, before && c(...before));
			// the card is still being shown to you: the hand isn't known yet
			h.feed(view(1, [took]), me, null);
			const waited = h.gains;
			run(500);
			h.feed(view(1, [took]), me, after && c(...after));
			run(100);
			return { waited, gains: h.gains, flights: h.flights };
		};
		// the victim (seat 0) lost a brick; the thief (seat 1) got it
		const victim = plays(0, [2, 1], [2, 0]);
		expect(victim.waited).toEqual({});
		expect(victim.gains[0].parts).toEqual([{ n: -1, good: 1 }]);
		expect(victim.gains[1].parts).toEqual([{ n: 1, good: 1 }]);
		const thief = plays(1, [0, 0, 3], [0, 1, 3]);
		expect(thief.gains[1].parts).toEqual([{ n: 1, good: 1 }]);
		expect(thief.flights.map((f) => [f.from, f.to, f.part])).toEqual([
			[{ seat: 0 }, 1, { n: 1, good: 1 }]
		]);
		// anyone else: face down, at once
		const other = plays(2, [1], [1]);
		expect(other.gains[1].parts).toEqual([{ n: 1, card: 'hidden' }]);
		// a hand that doesn't say it plainly stays face down, after a short wait
		const { clock, run } = fake();
		const h = new Happenings(clock);
		h.feed(view(0, []), 0, c(2, 1));
		h.feed(view(1, [took]), 0, null);
		run(TIMING.secret + 10);
		expect(h.gains[0].parts).toEqual([{ n: -1, card: 'hidden' }]);
	});

	test('new events are told apart by seq, even once the log is trimmed', () => {
		const pub = (views as unknown as Record<string, { public: PublicView }>).main.public;
		expect(pub.seq).toBeGreaterThanOrEqual(pub.events.length);
		expect(since(pub, pub.seq)).toEqual([]);
		expect(since(pub, pub.seq - 2)).toEqual(pub.events.slice(-2));
		expect(since(pub, -1_000)).toEqual(pub.events);
	});

	test("every design state's productions add up, hex by hex", () => {
		for (const [k, v] of Object.entries(
			views as unknown as Record<string, { public: PublicView }>
		)) {
			for (const e of v.public.events) {
				if (e.type !== 'produced') continue;
				for (const [seat, gains] of e.gains) {
					const total = Z.slice();
					for (const s of e.from.filter((s) => s.seat === seat))
						s.counts.forEach((n, g) => (total[g] += n));
					expect(total, k).toEqual(gains);
				}
			}
		}
	});

	describe('the fleet lands (Ashfleet A6)', () => {
		const ash = (event: Extract<Event, { type: 'ash' }>['event']): Event => ({
			type: 'ash',
			event
		});
		// seat 0 strength 3, seat 1 strength 1, seat 2 none; seat 2's only cities are metropolises
		const was = { strength: [3, 1, 0, 0], cities: [1, 2, 0, 1] };

		test('the island holds: the one strongest takes a Shield, which flies to them', () => {
			const b = beats(
				[
					ash({ type: 'attack', fleet: 3, island: 4, held: true }),
					ash({ type: 'shield', seat: 0 })
				],
				0,
				4,
				was
			);
			expect(b.map((x) => x.kind)).toEqual(['landing', 'cards']);
			expect(b[0]).toMatchObject({
				held: true,
				winners: [0],
				losers: [],
				outcome: 'shield',
				shield: 0
			});
			expect((b[0] as Extract<Beat, { kind: 'landing' }>).defenders).toEqual([
				{ seat: 0, strength: 3 },
				{ seat: 1, strength: 1 },
				{ seat: 2, strength: 0 },
				{ seat: 3, strength: 0 }
			]);
			expect((b[1] as Extract<Beat, { kind: 'cards' }>).moves).toEqual([
				{ seat: 0, delta: 1, parts: [{ n: 1, card: 'shield' }] }
			]);
		});

		test('tied for strongest: a progress card each', () => {
			const b = beats([ash({ type: 'attack', fleet: 2, island: 4, held: true })], 0, 4, {
				...was,
				strength: [2, 2, 0, 0]
			});
			expect(b[0]).toMatchObject({ winners: [0, 1], outcome: 'draw' });
		});

		test('the fleet wins: the weakest with a city to lose, then each burns where it falls', () => {
			const b = beats(
				[
					ash({ type: 'attack', fleet: 5, island: 4, held: false }),
					ash({ type: 'pillaged', seat: 3, at: 17 })
				],
				0,
				4,
				was
			);
			// seat 2 is weaker but has only metropolises; seat 3 has a city
			expect(b[0]).toMatchObject({ held: false, losers: [3], winners: [], outcome: 'pillage' });
			expect(b[1]).toEqual({ kind: 'pillage', seat: 3, corner: 17 });
		});

		test('after a reload nobody is known, but the result still shows', () => {
			const b = beats([ash({ type: 'attack', fleet: 5, island: 0, held: false })], 0, 4);
			expect(b[0]).toMatchObject({ defenders: [], losers: [], outcome: 'pillage' });
		});

		test('Happenings shows the landing, then the burn, each for its beat', () => {
			const timers: { at: number; f: () => void }[] = [];
			let now = 0;
			const clock = {
				set: (f: () => void, ms: number) => timers.push({ at: now + ms, f }),
				clear: () => {}
			};
			const run = (ms: number) => {
				const end = now + ms;
				for (;;) {
					timers.sort((a, b) => a.at - b.at);
					const t = timers[0];
					if (!t || t.at > end) break;
					timers.shift();
					now = t.at;
					t.f();
				}
				now = end;
			};
			const base = (views as unknown as Record<string, { public: PublicView }>).ashNear.public;
			const at = (seq: number, events: Event[], strength: number[]): PublicView => ({
				...base,
				seq,
				events,
				ashfleet: {
					...base.ashfleet!,
					players: base.ashfleet!.players.map((p, i) => ({ ...p, strength: strength[i] ?? 0 }))
				}
			});
			const h = new Happenings(clock);
			h.feed(at(10, [], [2, 0, 0, 0]), 0);
			h.feed(at(11, [ash({ type: 'attack', fleet: 1, island: 2, held: true })], [0, 0, 0, 0]), 0);
			run(1);
			expect(h.landing?.beat).toMatchObject({ held: true, winners: [0] });
			run(TIMING.landing + TIMING.gap + 10);
			expect(h.landing).toBeNull();
			h.feed(at(12, [ash({ type: 'pillaged', seat: 1, at: 5 })], [0, 0, 0, 0]), 0);
			run(1);
			expect(h.burning.map((b) => [b.seat, b.corner])).toEqual([[1, 5]]);
			run(TIMING.pillage + 10);
			expect(h.burning).toEqual([]);
		});
	});
});
