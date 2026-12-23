import { describe, expect, test } from 'bun:test';
import views from '#lib/design/mainline-views.json';
import type { Action, HandCard, PrivateView, PublicView } from '#lib/engine/mainline.js';
import { around, focusOf } from './camera.js';
import { LAYOUT, payText, RULES, routeText } from './data.js';
import { claimable } from './marks.js';
import { grouped, ways, waysFor, waysForTunnel } from './pay.js';
import { barred, needFor, tunnelRisk } from './need.js';
import { endRace, lines } from './race.js';
import { breakdownOf, trendOf } from './trend.js';
import { headline, hint } from './words.js';

type State = { public: PublicView; private: PrivateView; legal: Action[] };
const all = views as unknown as Record<string, State>;
const hand = (...cs: (string | null)[]): HandCard[] =>
	cs.map((colour, card) => ({ card, colour: colour as HandCard['colour'] }));

describe('the map', () => {
	test('every city and every space of every route has its place', () => {
		expect(LAYOUT.cities.length).toBe(RULES.cities.length);
		expect(LAYOUT.routes.map((r) => r.spaces.length)).toEqual(RULES.routes.map((r) => r.len));
	});
	test('no two spaces of different routes overlap', () => {
		const at = LAYOUT.routes.flatMap((r, i) => r.spaces.map(([x, y]) => ({ i, x, y })));
		for (const p of at)
			for (const q of at)
				if (p.i < q.i) expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeGreaterThan(11);
	});
	test('no space lies on a city it does not lead to', () => {
		LAYOUT.routes.forEach((r, i) =>
			LAYOUT.cities.forEach((c, k) => {
				if (k === RULES.routes[i].a || k === RULES.routes[i].b) return;
				for (const [x, y] of r.spaces) expect(Math.hypot(x - c.x, y - c.y)).toBeGreaterThan(11);
			})
		);
	});
});

describe('names on the map', () => {
	const F = 13.4;
	/** About how wide the table's font sets a name. */
	const wide = (s: string) =>
		[...s].reduce((n, c) => n + (/[A-Z]/.test(c) ? 0.62 : /[iljtrf]/.test(c) ? 0.3 : 0.55), 0) * F;
	const boxes = LAYOUT.cities.map((c, i) => {
		const [dx, dy, anchor] = c.label;
		const w = wide(RULES.cities[i]);
		const x = c.x + dx - (anchor === 'end' ? w : anchor === 'middle' ? w / 2 : 0);
		return { x0: x, x1: x + w, y0: c.y + dy - F * 0.7, y1: c.y + dy };
	});
	test('none lies over a track', () => {
		LAYOUT.routes.forEach((r, i) =>
			r.spaces.forEach(([x, y, turn]) => {
				const a = (turn * Math.PI) / 180;
				for (const u of [-0.5, -0.25, 0, 0.25, 0.5])
					for (const v of [-5.5, 0, 5.5]) {
						const p = x + u * r.size * Math.cos(a) - v * Math.sin(a);
						const q = y + u * r.size * Math.sin(a) + v * Math.cos(a);
						boxes.forEach((b, k) =>
							expect([i, k, p > b.x0 && p < b.x1 && q > b.y0 && q < b.y1]).toEqual([i, k, false])
						);
					}
			})
		);
	});
	test('none lies over another, or runs off the map', () => {
		boxes.forEach((a, i) => {
			expect(a.x0 > 0 && a.x1 < LAYOUT.width + 6 && a.y0 > 0).toBe(true);
			boxes.forEach((b, k) => {
				if (i < k) expect(a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1).toBe(false);
			});
		});
	});
});

describe('what a route still needs', () => {
	const red = RULES.routes.findIndex((r) => r.colour === 'red' && r.len === 3 && !r.ferry);
	const ferry = RULES.routes.findIndex((r) => r.ferry === 2 && r.len === 2);
	const grey = RULES.routes.findIndex((r) => !r.colour && !r.ferry && r.len === 3);
	test('the cards you hold, then the ones you lack', () => {
		const n = needFor(hand('red', null, 'blue'), red);
		expect(n.spaces.map((s) => [s.colour, s.held])).toEqual([
			['red', true],
			[null, true],
			['red', false]
		]);
		expect(n.short).toBe('1 red card');
	});
	test('a ferry asks for its locomotives', () =>
		expect(needFor(hand('red', 'red', null), ferry).short).toBe('1 locomotive'));
	test('a grey one counts with the colour you have most of', () => {
		expect(needFor(hand('blue', 'blue', 'red'), grey).short).toBe('1 blue card');
		expect(needFor([], grey).short).toBe('3 of one colour');
	});
	test('it is empty exactly when you can pay', () => {
		for (const s of Object.values(all))
			RULES.routes.forEach((_, i) =>
				expect(needFor(s.private.hand, i).short === '').toBe(waysFor(s.private.hand, i).length > 0)
			);
	});
	test('what no card would solve is said', () => {
		const pub = all.turn.public;
		const taken = pub.owners.findIndex((o) => o === 1);
		expect(barred(pub, 0, taken, () => 'Ada')).toBe('Ada built it.');
	});
	test('a tunnel says what you would have left', () => {
		expect(tunnelRisk(hand('red', 'red', 'blue'), [0])).toContain('red or locomotive');
		expect(tunnelRisk(hand('red', 'red', 'blue'), [0])).toContain('have 1 left');
		expect(tunnelRisk(hand('red', 'blue'), [0])).toContain('have none left');
	});
});

describe('the races', () => {
	test('how far the last round is', () => {
		const { public: pub } = all.turn;
		const least = Math.min(...pub.players.map((p) => p.trains));
		const e = endRace(pub);
		expect(e.away).toBe(least - 2);
		expect(pub.players[e.seats[0]].trains).toBe(least);
		expect(endRace(all.last.public).turns).toBe(all.last.public.last);
	});
	test('the longest line leads', () => {
		const l = lines(all.five.public);
		expect(l[0].leads).toBe(true);
		expect(l.map((x) => x.length)).toEqual(l.map((x) => x.length).sort((a, b) => b - a));
	});
});

describe('paying', () => {
	test('the fewest locomotives come first', () => {
		const w = ways(hand('red', 'red', 'red', null), 3, ['red']);
		expect(w.map((x) => x.locos)).toEqual([0, 1]);
		expect(w[0].cards).toEqual([0, 1, 2]);
	});
	test('locomotives alone pay for anything', () =>
		expect(ways(hand(null, null), 2, ['blue']).map((x) => x.faces)).toEqual([[null, null]]));
	test('a tunnel dug with locomotives only takes locomotives', () => {
		expect(waysForTunnel(hand('red', null), null, 1).map((x) => x.cards)).toEqual([[1]]);
		expect(waysForTunnel(hand('red', null), 'red', 1).length).toBe(2);
	});
	test('a ferry needs its locomotives', () => {
		const ferry = RULES.routes.findIndex((r) => r.ferry === 1 && r.len === 2);
		expect(waysFor(hand('red', 'red'), ferry)).toEqual([]);
		expect(waysFor(hand('red', null), ferry)[0].locos).toBe(1);
	});
	test('what the table offers is exactly what the engine allows', () => {
		for (const [name, s] of Object.entries(all)) {
			const can = claimable(s.legal);
			if (!can.size) continue;
			const mine = s.public.players[s.private.seat];
			RULES.routes.forEach((r, i) => {
				if (s.public.owners[i] !== null || s.public.closed.includes(i)) return;
				if (r.twin !== null && s.public.owners[r.twin] === s.private.seat) return;
				if (mine.trains < r.len) return;
				expect([name, i, waysFor(s.private.hand, i).length > 0]).toEqual([name, i, can.has(i)]);
			});
		}
	});
	test('the hand by colour, locomotives last', () =>
		expect(grouped(hand(null, 'red', 'blue', 'red'))).toEqual([
			{ colour: 'red', n: 2 },
			{ colour: 'blue', n: 1 },
			{ colour: null, n: 1 }
		]));
	test('in words', () => {
		expect(payText(['red', 'red', null])).toBe('2 red and 1 locomotive');
		expect(payText([null, null])).toBe('2 locomotives');
	});
});

describe('words', () => {
	const say = (s: State) => {
		const c = {
			pub: s.public,
			me: s.private.seat,
			legal: s.legal,
			mode: 'look' as const,
			route: null,
			city: null,
			picked: 0,
			least: 1
		};
		return [headline(c), hint(c)];
	};
	test('each moment has its own', () => {
		expect(say(all.turn)[0]).toBe('Your turn: choose one action');
		expect(say(all.second)[0]).toBe('Take one more card');
		expect(say(all.first)[0]).toBe('Keep at least 2 tickets');
		expect(say(all.tunnel)[0]).toMatch(/more cards? to get through/);
		expect(say(all.tunnelStuck)[0]).toBe('You can’t get through');
	});
	test('a route says what is special about it', () => {
		expect(routeText(RULES.routes.findIndex((r) => r.tunnel))).toContain('A tunnel');
		expect(routeText(RULES.routes.findIndex((r) => r.ferry === 2))).toContain('2 locomotives');
	});
});

describe('results', () => {
	const pub = all.finished.public;
	test('the parts add up to the total', () => {
		const rows = breakdownOf(pub);
		pub.finals.forEach((f, s) =>
			expect(rows.reduce((n, r) => n + Number(r.points[s]), 0)).toBe(f.total)
		);
	});
	test('the chart ends on the final scores', () => {
		const tr = trendOf(pub)!;
		tr.values.forEach((v, s) => {
			expect(v.length).toBe(tr.labels.length);
			expect(v.at(-1)).toBe(pub.finals[s].total);
		});
	});
});

describe('a phone’s camera', () => {
	const base = { step: null, route: null, city: null, tickets: [], under: 0 };
	test('nothing to look at leaves it alone', () => expect(focusOf(base)).toBeNull());
	test('a story comes before what you are doing', () => {
		expect(focusOf({ ...base, step: ['[data-route="7"]'], route: 2 })?.box).toEqual(
			around([7], [])!
		);
		expect(focusOf({ ...base, route: 2, tickets: [1], under: 90 })).toEqual({
			box: around([2], [])!,
			bottom: 90
		});
	});
});

describe('a ticket’s picture', () => {
	test('shows both its cities, inside the painting', async () => {
		const { cropOf } = await import('./ticket-view.js');
		const { MAP_AT } = await import('./paint.js');
		RULES.tickets.forEach((t, i) => {
			const c = cropOf(i, 1.6);
			expect(c.w / c.h).toBeCloseTo(1.6, 5);
			expect(c.x).toBeGreaterThanOrEqual(MAP_AT.x);
			expect(c.y).toBeGreaterThanOrEqual(MAP_AT.y);
			expect(c.x + c.w).toBeLessThanOrEqual(MAP_AT.x + MAP_AT.w + 0.01);
			expect(c.y + c.h).toBeLessThanOrEqual(MAP_AT.y + MAP_AT.h + 0.01);
			for (const at of [LAYOUT.cities[t.a], LAYOUT.cities[t.b]]) {
				expect(at.x).toBeGreaterThan(c.x);
				expect(at.x).toBeLessThan(c.x + c.w);
				expect(at.y).toBeGreaterThan(c.y);
				expect(at.y).toBeLessThan(c.y + c.h);
			}
		});
	});
});
