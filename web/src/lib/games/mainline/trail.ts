/**
 * The way through the map that earned a score: the routes a ticket's two cities are joined by, or
 * the longest line, city by city, so the end of the game can draw it. The engine says what counts
 * and which routes the stations borrowed; this only finds the way it goes. Pure.
 */
import type { PublicView } from '#lib/engine/mainline.js';
import { LAYOUT, RULES } from './data.js';

export interface Trail {
	/** In the order they are travelled. */
	routes: number[];
	/** From the first city to the last: one more than the routes. */
	cities: number[];
}

/** The way from `a` to `b` over `routes` with the fewest trains; null: they are not joined. */
function way(a: number, b: number, routes: readonly number[]): Trail | null {
	const far = new Map<number, { cost: number; trail: Trail }>([
		[a, { cost: 0, trail: { routes: [], cities: [a] } }]
	]);
	const left = new Set([a]);
	const done = new Set<number>();
	while (left.size) {
		const at = [...left].reduce((x, y) => (far.get(y)!.cost < far.get(x)!.cost ? y : x));
		const { cost, trail } = far.get(at)!;
		if (at === b) return trail;
		left.delete(at);
		done.add(at);
		for (const r of routes) {
			const { a: p, b: q, len } = RULES.routes[r];
			if (p !== at && q !== at) continue;
			const next = p === at ? q : p;
			if (done.has(next) || cost + len >= (far.get(next)?.cost ?? Infinity)) continue;
			far.set(next, {
				cost: cost + len,
				trail: { routes: [...trail.routes, r], cities: [...trail.cities, next] }
			});
			left.add(next);
		}
	}
	return null;
}

const ownedBy = (pub: PublicView, seat: number) =>
	pub.owners.flatMap((o, i) => (o === seat ? [i] : []));

/** How a finished ticket is joined: over the player's own routes if they do, else with borrowed ones. */
export function ticketTrail(pub: PublicView, seat: number, ticket: number): Trail | null {
	const { a, b } = RULES.tickets[ticket];
	const own = ownedBy(pub, seat);
	const lent = pub.finals[seat]?.tickets.borrowed.map(([, route]) => route) ?? [];
	return way(a, b, own) ?? way(a, b, [...own, ...lent]);
}

/** The borrowed routes a trail uses, with the station's city each came through. */
export const lentOn = (pub: PublicView, seat: number, trail: Trail | null) =>
	(pub.finals[seat]?.tickets.borrowed ?? []).filter(([, r]) => trail?.routes.includes(r));

/** A longest line in the order it runs (`PlayerView.line`). */
export function lineTrail(line: readonly number[]): Trail | null {
	if (!line.length) return null;
	const { a, b } = RULES.routes[line[0]];
	for (const start of [a, b]) {
		const cities = [start];
		for (const r of line) {
			const at = cities.at(-1);
			const { a: p, b: q } = RULES.routes[r];
			if (p !== at && q !== at) break;
			cities.push(p === at ? q : p);
		}
		if (cities.length === line.length + 1) return { routes: [...line], cities };
	}
	return null;
}

/** The trains on it. */
export const spacesOn = (t: Trail) => t.routes.reduce((n, r) => n + RULES.routes[r].len, 0);

/** The line to draw: through every city and every train between them. */
export function trailPath(t: Trail): string {
	const at = (c: number) => `${LAYOUT.cities[c].x} ${LAYOUT.cities[c].y}`;
	return t.routes.reduce(
		(d, r, i) => {
			const on = LAYOUT.routes[r].spaces.map(([x, y]) => `${x} ${y}`);
			if (RULES.routes[r].a !== t.cities[i]) on.reverse();
			return `${d}L${on.join('L')}L${at(t.cities[i + 1])}`;
		},
		`M${at(t.cities[0])}`
	);
}
