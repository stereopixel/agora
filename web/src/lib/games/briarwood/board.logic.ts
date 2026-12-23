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
