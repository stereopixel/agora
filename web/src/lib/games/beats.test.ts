import { describe, expect, test } from 'bun:test';
import { BEHIND, BeatQueue, FAR_BEHIND, since, type Clock } from './beats.js';

/** A clock the test winds by hand. */
function fake() {
	let now = 0;
	let n = 0;
	const timers = new Map<number, { at: number; f: () => void }>();
	const clock: Clock = {
		set: (f, ms) => {
			timers.set(++n, { at: now + ms, f });
			return n;
		},
		clear: (t) => void timers.delete(t as number)
	};
	const advance = (ms: number) => {
		const end = now + ms;
		for (;;) {
			const next = [...timers.entries()]
				.filter(([, t]) => t.at <= end)
				.sort((a, b) => a[1].at - b[1].at)[0];
			if (!next) break;
			timers.delete(next[0]);
			now = next[1].at;
			next[1].f();
		}
		now = end;
	};
	return { clock, advance };
}

const view = (seq: number, n = seq) => ({ seq, events: Array.from({ length: n }, (_, i) => i) });

describe('BeatQueue', () => {
	test('since: the new events, never more than the view carries', () => {
		const v = view(10, 4);
		expect(since(v, 10)).toEqual([]);
		expect(since(v, 8)).toEqual([2, 3]);
		expect(since(v, -100)).toEqual([0, 1, 2, 3]);
	});

	test('the first view sets where new starts; a game going back resets', () => {
		const q = new BeatQueue<number>({ play: () => 0 });
		expect(q.take(view(5))).toEqual({ reset: true, fresh: [] });
		expect(q.take(view(7)).fresh).toEqual([3, 4, 5, 6].slice(-2));
		expect(q.take(view(2)).reset).toBe(true);
	});

	test('beats play in order, one at a time, with a gap', () => {
		const f = fake();
		const shown: number[] = [];
		const q = new BeatQueue<number>({
			clock: f.clock,
			gap: 100,
			play: (b) => (shown.push(b), 1000)
		});
		q.push([1, 2, 3]);
		expect(shown).toEqual([1]);
		f.advance(1099);
		expect(shown).toEqual([1]);
		f.advance(1);
		expect(shown).toEqual([1, 2]);
		f.advance(1100);
		expect(shown).toEqual([1, 2, 3]);
	});

	test('behind: faster; far behind: only the last few', () => {
		const f = fake();
		const speeds: number[] = [];
		const shown: number[] = [];
		const q = new BeatQueue<number>({
			clock: f.clock,
			play: (b, s) => (shown.push(b), speeds.push(s), 10)
		});
		q.push(Array.from({ length: BEHIND + 1 }, (_, i) => i));
		expect(speeds).toEqual([0.5]);
		const g = new BeatQueue<number>({ clock: f.clock, play: (b) => (shown.push(b), 10) });
		shown.length = 0;
		g.push(Array.from({ length: FAR_BEHIND + 2 }, (_, i) => i));
		// the first is already playing when the rest are cut to the last BEHIND
		expect(shown.length).toBe(1);
		expect(g.waiting).toBe(BEHIND - 1);
	});

	test('beats skipped to catch up are handed over, oldest first', () => {
		const f = fake();
		const missed: number[] = [];
		const q = new BeatQueue<number>({
			clock: f.clock,
			play: () => 10,
			skipped: (b) => missed.push(...b)
		});
		q.push(Array.from({ length: FAR_BEHIND + 2 }, (_, i) => i));
		expect(missed).toEqual(Array.from({ length: FAR_BEHIND + 2 - BEHIND }, (_, i) => i));
	});

	test('a gated beat waits, then plays when released or when time runs out', () => {
		const f = fake();
		const shown: string[] = [];
		let held = true;
		let expired = 0;
		const q = new BeatQueue<string>({
			clock: f.clock,
			play: (b) => (shown.push(b), 10),
			gate: (b) =>
				b === 'a' && held
					? {
							ms: 500,
							expire: () => {
								expired++;
								held = false;
							}
						}
					: null
		});
		q.push(['a', 'b']);
		f.advance(499);
		expect(shown).toEqual([]);
		f.advance(1);
		expect(expired).toBe(1);
		expect(shown).toEqual(['a']);
		// released early
		held = true;
		q.push(['a']);
		q.release();
		expect(expired).toBe(1);
	});

	test('stop clears everything', () => {
		const f = fake();
		const shown: number[] = [];
		const q = new BeatQueue<number>({ clock: f.clock, play: (b) => (shown.push(b), 100) });
		q.push([1, 2]);
		q.stop();
		f.advance(1000);
		expect(shown).toEqual([1]);
		expect(q.waiting).toBe(0);
	});

	test('paced beats are never skipped or hurried', () => {
		const f = fake();
		const played: [number, number][] = [];
		const skipped: number[] = [];
		const q = new BeatQueue<number>({
			play: (b, speed) => (played.push([b, speed]), 100),
			clock: f.clock,
			paced: (b) => b >= 100,
			skipped: (m) => skipped.push(...m)
		});
		q.push([100, 101, 102, 103, 104, 105, 106, 107, 108, 109]);
		f.advance(5000);
		expect(played.map((p) => p[0])).toEqual([100, 101, 102, 103, 104, 105, 106, 107, 108, 109]);
		expect(played.every((p) => p[1] === 1)).toBe(true);
		expect(skipped).toEqual([]);
		q.push([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
		expect(skipped.length).toBeGreaterThan(0);
	});
});
