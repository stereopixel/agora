import { describe, expect, test } from 'bun:test';
import views from '#lib/design/mainline-views.json';
import type { Action, PrivateView, PublicView } from '#lib/engine/mainline.js';
import { RULES } from './data.js';
import { matFor } from './mat.js';
import type { ScoreScene } from './closing.js';
import { eventsSince, storyFor } from './story.js';
import { lineTrail, spacesOn, ticketTrail, type Trail } from './trail.js';

const all = views as unknown as Record<
	string,
	{ public: PublicView; private: PrivateView; legal: Action[] }
>;

describe('stories', () => {
	const t = { me: 0, who: (s: number) => (s ? `P${s}` : 'You'), root: '/art/mainline/storybook' };
	const now = all.finished.public;
	const was = (back: number, o: Partial<PublicView> = {}): PublicView => ({
		...now,
		eventCount: now.eventCount - back,
		...o
	});
	test('only what is new', () => {
		expect(eventsSince(was(2), now)).toEqual(now.events.slice(-2));
		expect(eventsSince(now, now)).toEqual([]);
		expect(eventsSince(null, now)).toEqual([]);
	});
	test('a story for every kind of event, each step with a title and time to read it', () => {
		const base = { ...now, finals: [], events: [], eventCount: 0 };
		const event = (e: unknown) =>
			storyFor(base, { ...base, events: [e as never], eventCount: 1 }, t)!.steps[0];
		for (const e of [
			{ type: 'tookRow', seat: 1, slot: 0, card: 'red' },
			{ type: 'tookDeck', seat: 0 },
			{ type: 'rowCleared', cards: [] },
			{ type: 'claimed', seat: 1, route: 3, cards: ['red', null], points: 2 },
			{ type: 'dug', seat: 1, route: 3, cards: ['red'], turned: ['red', null, 'blue'], extra: 2 },
			{ type: 'leftTunnel', seat: 1, route: 3 },
			{ type: 'built', seat: 1, city: 4, cards: ['red'] },
			{ type: 'drewTickets', seat: 1, count: 3 },
			{ type: 'keptTickets', seat: 1, count: 1 },
			{ type: 'passed', seat: 1 },
			{ type: 'lastRound', seat: 1 }
		]) {
			const s = event(e);
			expect(s.title.length).toBeGreaterThan(3);
			expect(s.ms).toBeGreaterThanOrEqual(700);
		}
	});
	describe('the end', () => {
		const s = storyFor(was(0, { finals: [] }), now, t)!;
		const scenes = s.steps.map((x) =>
			x.parts.flatMap((p) => (p.kind === 'board' ? [p.data as ScoreScene] : []))
		);
		const last = scenes.map((x) => x.at(-1)!);
		test('counts every score by itself, and the sums come to the final totals', () => {
			expect(s.aside).toBe(false);
			for (const x of scenes) expect(x.map((y) => y.counted)).toEqual([false, true]);
			now.finals.forEach((f, seat) => {
				const mine = last.filter((x) => x.seat === seat);
				expect(mine.reduce((n, x) => n + x.points, 0)).toBe(f.total);
				expect(last.at(-1)!.totals[seat]).toBe(f.total);
			});
		});
		test('reads out exactly the tickets held, joined over a borrowed route too', () => {
			expect(now.finals.some((f) => f.tickets.borrowed.length)).toBe(true);
			now.finals.forEach((f, seat) => {
				const read = last.flatMap((x) =>
					x.seat === seat && x.what.of === 'ticket' ? [[x.what.ticket, x.what.ok]] : []
				);
				expect(read).toEqual([
					...f.tickets.missed.map((k) => [k, false]),
					...f.tickets.done.map((k) => [k, true])
				]);
				expect(read.length).toBe(now.players[seat].tickets);
			});
		});
		test('a joined ticket shows its way, a lost one none', () => {
			for (const x of last) if (x.what.of === 'ticket') expect(x.trail !== null).toBe(x.what.ok);
		});
		test('nothing is left blank between two scores', () => {
			for (const step of s.steps) {
				const parts = step.parts.filter((p) => p.kind === 'board');
				expect(parts[0].at + parts[0].ms).toBeGreaterThan(parts[1].at);
				expect(parts[1].at + parts[1].ms).toBeGreaterThan(step.ms);
			}
		});
		test('the winner is counted last, then the longest line', () => {
			const seats = [...new Set(last.map((x) => x.seat))];
			expect(seats.map((x) => now.finals[x].total)).toEqual(
				now.finals.map((f) => f.total).sort((a, b) => a - b)
			);
			expect(last.at(-1)!.what.of).toBe('line');
		});
	});

	describe('trails', () => {
		const walks = (x: Trail) =>
			x.routes.forEach((r, i) => {
				const { a, b } = RULES.routes[r];
				expect([a, b].sort()).toEqual([x.cities[i], x.cities[i + 1]].sort());
			});
		test('a ticket’s way runs from one city to the other over its player’s or borrowed routes', () => {
			now.finals.forEach((f, seat) => {
				const lent = f.tickets.borrowed.map(([, r]) => r);
				for (const k of f.tickets.done) {
					const x = ticketTrail(now, seat, k)!;
					expect([x.cities[0], x.cities.at(-1)]).toEqual([RULES.tickets[k].a, RULES.tickets[k].b]);
					walks(x);
					for (const r of x.routes) expect(now.owners[r] === seat || lent.includes(r)).toBe(true);
				}
				for (const k of f.tickets.missed) expect(ticketTrail(now, seat, k)).toBeNull();
			});
		});
		test('the longest line runs through all its routes', () => {
			for (const p of now.players) {
				const x = lineTrail(p.line)!;
				walks(x);
				expect(spacesOn(x)).toBe(p.longest);
			}
		});
	});
	test('the final score waits for the story', () => {
		expect(matFor(now, 1).score).toBe(now.finals[1].total);
		expect(matFor(now, 1, false).score).toBe(now.players[1].points);
	});
});
