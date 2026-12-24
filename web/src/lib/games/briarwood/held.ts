/**
 * What the story hasn't told yet, held back: the woods and the points as each event left them. A
 * glade that changes twice in one update (warriors march in, then fall) shows every state in turn,
 * so each change of a glade, and of a player's points, has a key of its own (`gladeKey`,
 * `scoreKey`) holding what stood before it; the earliest one still held is what shows. Pure.
 */
import type { Building, Event, GladeView, PublicView, Token } from '#lib/engine/briarwood.js';
import { WARRIOR_FACTIONS } from './data.js';

export const gladeKey = (g: number, nth = 0) => `glade:${g}@${nth}`;
export const scoreKey = (seat: number, nth = 0) => `score:${seat}@${nth}`;

/** The glades an event changes. */
export function touched(e: Event, pub: PublicView): number[] {
	switch (e.type) {
		case 'mended':
			// the saved warriors stand at the dam again
			return pub.marquise && pub.marquise.dam !== null ? [pub.marquise.dam] : [];
		case 'moved':
			return [e.from, e.to];
		case 'placed':
		case 'removed':
		case 'uprising':
		case 'explored':
		case 'scorched':
		case 'flipped':
		case 'exposed':
			return [e.glade];
		default:
			return [];
	}
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
function without<T extends Building | Token>(have: T[], gone: T[]): T[] {
	const left = [...have];
	for (const p of gone) {
		const i = left.findIndex((x) => same(x, p));
		if (i >= 0) left.splice(i, 1);
	}
	return left;
}

/** A glade after an event there. */
function changed(g: GladeView, at: number, e: Event, pub: PublicView): GladeView {
	const warriors = [...g.warriors] as GladeView['warriors'];
	const add = (f: number, n: number) => {
		if (f >= 0) warriors[f] = Math.max(0, warriors[f] + n);
	};
	const of = (seat: number) => {
		const f = pub.players[seat]?.faction;
		return f ? WARRIOR_FACTIONS.indexOf(f) : -1;
	};
	switch (e.type) {
		case 'moved':
			add(of(e.seat), e.to === at ? e.count : -e.count);
			return { ...g, warriors };
		case 'placed':
			add(of(e.seat), e.warriors);
			return {
				...g,
				warriors,
				buildings: e.building ? [...g.buildings, e.building] : g.buildings,
				tokens: e.token ? [...g.tokens, e.token] : g.tokens
			};
		case 'mended':
			add(WARRIOR_FACTIONS.indexOf('marquise'), e.count);
			return { ...g, warriors };
		case 'removed':
			add(WARRIOR_FACTIONS.indexOf(e.faction), -e.warriors);
			return {
				...g,
				warriors,
				buildings: without(g.buildings, e.buildings),
				tokens: without(g.tokens, e.tokens)
			};
		default:
			return g;
	}
}

/** The woods after `events`, for the made-up moments of `/design`. */
export const woodsAfter = (pub: PublicView, events: Event[]): GladeView[] =>
	events.reduce((woods, e) => {
		const next = [...woods];
		for (const g of touched(e, pub)) next[g] = changed(woods[g], g, e, pub);
		return next;
	}, pub.glades);

export interface Change {
	key: string;
	/** What stood before it. */
	before: GladeView;
}

export interface Past {
	/** What event `i` changed. */
	changes: Change[][];
	/** The woods as event `i` found them. */
	found: GladeView[][];
	/** A player's points before event `i` (a `scored` one), and its key. */
	scores: ({ key: string; before: number } | null)[];
}

/** The woods and the points from `was` to `now`, event by event. A glade's last state is `now`'s. */
export function pastOf(was: PublicView, now: PublicView, events: Event[]): Past {
	const last = new Map<number, number>();
	events.forEach((e, i) => touched(e, now).forEach((g) => last.set(g, i)));
	const nth = new Map<string, number>();
	const count = (k: string) => {
		const n = nth.get(k) ?? 0;
		nth.set(k, n + 1);
		return n;
	};
	let woods = was.glades;
	const changes: Change[][] = [];
	const found: GladeView[][] = [];
	events.forEach((e, i) => {
		found.push(woods);
		const next = [...woods];
		changes.push(
			touched(e, now)
				.filter((g) => woods[g] && now.glades[g])
				.map((g) => {
					next[g] = last.get(g) === i ? now.glades[g] : changed(woods[g], g, e, now);
					return { key: gladeKey(g, count(`g${g}`)), before: woods[g] };
				})
		);
		woods = next;
	});
	// points are counted back from the latest, so they always end on it
	const total = now.players.map((p) => p.score);
	const scores: Past['scores'] = events.map(() => null);
	for (let i = events.length - 1; i >= 0; i--) {
		const e = events[i];
		if (e.type !== 'scored') continue;
		total[e.seat] -= e.points;
		scores[i] = { key: '', before: total[e.seat] };
	}
	events.forEach((e, i) => {
		if (e.type === 'scored') scores[i]!.key = scoreKey(e.seat, count(`s${e.seat}`));
	});
	return { changes, found, scores };
}

/** The view as the story has told it: glades and points it hasn't reached stay as they were. */
export function heldView(pub: PublicView, held: ReadonlyMap<string, unknown>): PublicView {
	if (!held.size) return pub;
	const first = new Map<string, unknown>();
	for (const [k, v] of held) {
		const at = k.split('@')[0];
		if (!first.has(at)) first.set(at, v);
	}
	return {
		...pub,
		glades: pub.glades.map((g, i) => (first.get(`glade:${i}`) as GladeView | undefined) ?? g),
		players: pub.players.map((p, i) => {
			const score = first.get(`score:${i}`) as number | undefined;
			return score === undefined ? p : { ...p, score };
		})
	};
}
