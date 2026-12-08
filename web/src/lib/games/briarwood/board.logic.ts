import type { Building, Faction, Move, PublicView, Spot } from '#lib/engine/briarwood.js';
import {
	FACTION_SHORT,
	SUIT_NAME,
	WARRIOR_FACTIONS,
	pieceName,
	type Board,
	type BuildKind
} from './data.js';
import { forestOutline, lerp } from './model.js';

/** Radius of a glade's ring, in board units. */
export const R = 110;
/** Width of a building slot. */
export const SLOT = 40;

export { WARRIOR_FACTIONS };
export const OWNER: Record<BuildKind, Faction | null> = {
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
/** Building pictures on a 24 grid, drawn in the owner's text colour on its seat colour. */
export const ART: Record<BuildKind, string> = {
	mill: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 1v4M12 19v4M1 12h4M19 12h4M4.2 4.2l2.8 2.8M17 17l2.8 2.8M4.2 19.8 7 17M17 7l2.8-2.8',
	workshop: 'M4 20l9-9M11 5l4-2 6 6-2 4-3-1-5 5-4-4 5-5z',
	lodge: 'M3 12l9-8 9 8M6 10v10h12V10M10 20v-5h4v5',
	eyrie: 'M5 20c2-6 6-9 11-9l4-5-6 2c-6 0-9 5-9 12zM16 11l-2 9',
	den: 'M3 19c0-6 4-11 9-11s9 5 9 11zM9 19c0-2 1.5-4 3-4s3 2 3 4',
	garden: 'M12 21V11M12 11c-5 0-7-3-7-7 5 0 7 3 7 7zM12 14c5 0 7-3 7-7-5 0-7 3-7 7zM6 21h12',
	citadel: 'M4 21V8l3 2 2-4 3 3 3-3 2 4 3-2v13zM10 21v-5h4v5',
	market:
		'M3 9l2-5h14l2 5zM3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0M5 12v9h14v-9M10 21v-5h4v5',
	ruin: 'M4 21V9l4-4 3 3M14 6l3-2 3 4v13M4 21h16M10 21v-6h4v6'
};

/** Where the pawn is drawn: at the left of a glade, below a forest's trees. */
export function pawnAt(board: Board, p: Spot) {
	if ('glade' in p) {
		const g = board.glades[p.glade];
		return { x: g.x - R * 0.98, y: g.y - 4 };
	}
	const f = board.forests[p.forest];
	return { x: f.x, y: f.y + 38 };
}
export const forestLabel = (board: Board, f: number) =>
	`Forest beside glades ${board.forests[f].glades.map((g) => g + 1).join(', ')}`;

export function slotsOf(pub: PublicView, board: Board, i: number): (Building | null)[] {
	const b = pub.glades[i].buildings;
	return Array.from({ length: board.glades[i]?.slots ?? 0 }, (_, k) => b[k] ?? null);
}
export const pathD = (board: Board, a: number, b: number) =>
	`M${board.glades[a].x} ${board.glades[a].y}L${board.glades[b].x} ${board.glades[b].y}`;
/** Rivers bend a little, so they read as water, not as a path. */
export function riverD(board: Board, a: number, b: number) {
	const p = board.glades[a];
	const q = board.glades[b];
	const m = lerp(p, q, 0.5);
	const dx = q.x - p.x;
	const dy = q.y - p.y;
	const n = Math.hypot(dx, dy) || 1;
	const k = 40;
	return `M${p.x} ${p.y}Q${m.x - (dy / n) * k} ${m.y + (dx / n) * k} ${q.x} ${q.y}`;
}
export function outline(board: Board, f: number) {
	return (
		forestOutline(board, f)
			.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`)
			.join('') + 'Z'
	);
}
export function arrow(board: Board, m: Move) {
	const a = board.glades[m.from];
	const b = board.glades[m.to];
	const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
	const s = lerp(a, b, (R * 0.6) / d);
	const e = lerp(a, b, 1 - (R + 12) / d);
	return {
		s,
		e,
		mid: lerp(a, b, 0.5),
		angle: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI
	};
}
export function gladeLabel(pub: PublicView, i: number): string {
	const g = pub.glades[i];
	const parts = [`Glade ${i + 1}, ${SUIT_NAME[g.suit]}`];
	for (const f of WARRIOR_FACTIONS) {
		const w = g.warriors[WARRIOR_FACTIONS.indexOf(f)];
		if (w) parts.push(`${w} ${FACTION_SHORT[f]} warriors`);
	}
	const b = g.buildings.filter((x) => x !== 'ruin').map(pieceName);
	for (const w of [pub.vagabond, pub.vagabond2]) {
		const at = w?.place;
		if (at && 'glade' in at && at.glade === i) parts.push('a Vagabond');
	}
	if (b.length) parts.push(b.join(', '));
	if (g.tokens.length) parts.push(g.tokens.map(pieceName).join(', '));
	if (g.ruler) parts.push(`ruled by ${FACTION_SHORT[g.ruler]}`);
	return parts.join('; ');
}
