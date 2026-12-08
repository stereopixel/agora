/**
 * Pure helpers over the public view: who rules a glade (RULES.md R2.5, R7.2.2), whether a move is
 * allowed (R4.2.1), and how the board's forests are drawn. The engine decides every move; these
 * only say which glades to offer for a move still being planned (a march's second move, after
 * the first one changes who rules).
 */
import type { Faction, GladeView, Item, Move, PublicView, WItem } from '#lib/engine/briarwood.js';
import { type Board, ITEM_LIMIT, TRACK, WARRIOR_IDX, buildKind } from './data.js';

const TRACKED: Item[] = ['kettle', 'coins', 'bag'];

const FACTIONS: Faction[] = ['marquise', 'eyrie', 'alliance', 'cult', 'company', 'corvid', 'duchy'];
const OWNER: Record<string, Faction | null> = {
	mill: 'marquise',
	workshop: 'marquise',
	lodge: 'marquise',
	eyrie: 'eyrie',
	den: 'alliance',
	garden: 'cult',
	citadel: 'duchy',
	market: 'duchy',
	ruin: null
};

/** Warriors plus buildings of `f` in a glade. */
export function power(g: GladeView, f: Faction): number {
	const i = WARRIOR_IDX[f];
	const w = i === undefined ? 0 : g.warriors[i];
	return w + g.buildings.filter((b) => OWNER[buildKind(b)] === f).length;
}

/** R2.5 with the Eyrie's old right (R7.2.2). */
export function ruler(g: GladeView): Faction | null {
	const p = FACTIONS.map((f) => power(g, f));
	const best = Math.max(...p);
	if (best === 0) return null;
	const top = FACTIONS.filter((_, i) => p[i] === best);
	if (top.length === 1) return top[0];
	return top.includes('eyrie') ? 'eyrie' : null;
}

/** The glades `f` rules that join `from` through glades it rules (R6.5.4.II). */
export function ruledRegion(board: Board, glades: GladeView[], f: Faction, from: number): number[] {
	const seen = new Set<number>();
	const left = [from];
	while (left.length) {
		const x = left.pop()!;
		if (seen.has(x) || ruler(glades[x]) !== f) continue;
		seen.add(x);
		left.push(...(board.glades[x]?.neighbours ?? []));
	}
	return [...seen].sort((a, b) => a - b);
}

export function adjacent(board: Board, a: number, b: number): boolean {
	return !!board.glades[a]?.neighbours.includes(b);
}

/** The glades after `f` makes `moves`. */
export function afterMoves(glades: GladeView[], f: Faction, moves: Move[]): GladeView[] {
	const i = WARRIOR_IDX[f];
	if (i === undefined) return glades;
	const out = glades.map((g) => ({ ...g, warriors: [...g.warriors] as GladeView['warriors'] }));
	for (const m of moves) {
		out[m.from].warriors[i] -= m.count;
		out[m.to].warriors[i] += m.count;
	}
	return out;
}

/** Moves `f` could make from these glades (R4.2): one per origin and destination, all warriors. */
export function movesFrom(board: Board, glades: GladeView[], f: Faction): Move[] {
	const i = WARRIOR_IDX[f];
	if (i === undefined) return [];
	const out: Move[] = [];
	for (const [x, g] of glades.entries()) {
		const w = g.warriors[i];
		if (!w) continue;
		for (const y of board.glades[x]?.neighbours ?? []) {
			if (ruler(g) === f || ruler(glades[y]) === f) out.push({ from: x, to: y, count: w });
		}
	}
	return out;
}

/** Warriors of `f` in a glade. */
export function warriorsOf(pub: PublicView, f: Faction, glade: number): number {
	const i = WARRIOR_IDX[f];
	return i === undefined ? 0 : pub.glades[glade].warriors[i];
}

/** A forest's outline: its glades' centres, in order around it. */
export function forestOutline(board: Board, forest: number): { x: number; y: number }[] {
	const f = board.forests[forest];
	const pts = f.glades.map((g) => board.glades[g]);
	return pts
		.map((p) => ({ x: p.x, y: p.y, a: Math.atan2(p.y - f.y, p.x - f.x) }))
		.sort((a, b) => a.a - b.a)
		.map(({ x, y }) => ({ x, y }));
}

/** The point `t` of the way from a to b. */
export function lerp(a: { x: number; y: number }, b: { x: number; y: number }, t: number) {
	return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

/** Items on the kettle, coin and bag tracks: ready, undamaged, three of a kind at most (R9.2.5). */
export function track(items: WItem[], kind: Item): number {
	if (!TRACKED.includes(kind)) return 0;
	return Math.min(TRACK, items.filter((i) => i.item === kind && i.up && !i.damaged).length);
}

/** Items in the pack and the damaged box, and how many it holds (R9.6.4). */
export function pack(items: WItem[]): { held: number; limit: number } {
	const onTracks = TRACKED.reduce((n, k) => n + track(items, k), 0);
	return { held: items.length - onTracks, limit: ITEM_LIMIT + 2 * track(items, 'bag') };
}

/** Whether removing these items settles an over-full pack without taking from a track (R9.6.4). */
export function settlesPack(items: WItem[], remove: number[]): boolean {
	const after = items.filter((_, i) => !remove.includes(i));
	const p = pack(after);
	return p.held === p.limit && TRACKED.every((k) => track(after, k) === track(items, k));
}
