/** Pure geometry and wording for the island board, from the map's data. */
import {
	TERRAIN_NAMES,
	type Building,
	type IslandMap,
	type Terrain
} from '#lib/engine/emberholm.js';
import type { Spot } from '../fit.js';

/** Each landing stands off its side's midpoint, clear of the surf. */
const OUT = 0.78;
const PAD = 0.55;

/** Land: not sea and not mist (T1.1). */
export const isLand = (terrain: Terrain[], h: number) => {
	const t = terrain[h];
	return t !== 'sea' && t !== 'mist';
};

/** Each landing's sign position, with a jetty from each of its side's two corners. */
export function piersOf(map: IslandMap, terrain: Terrain[]) {
	return map.landings.map((l) => {
		const side = map.sides[l.side];
		const a = map.corners[side.a];
		const b = map.corners[side.b];
		const hex = map.hexes[side.hexes.find((h) => isLand(terrain, h)) ?? side.hexes[0]];
		const mx = (a.x + b.x) / 2;
		const my = (a.y + b.y) / 2;
		const len = Math.hypot(mx - hex.x, my - hex.y);
		const nx = (mx - hex.x) / len;
		const ny = (my - hex.y) / len;
		const x = mx + nx * OUT;
		const y = my + ny * OUT;
		const jetty = (p: { x: number; y: number }) => ({
			x1: p.x + nx * 0.1,
			y1: p.y + ny * 0.1,
			x2: x + (p.x - mx) * 0.4 - nx * 0.2,
			y2: y + (p.y - my) * 0.4 - ny * 0.2
		});
		return { x, y, jetties: [jetty(a), jetty(b)] };
	});
}

/** The drawing's box: every corner and landing, padded. */
export function boxOf(map: IslandMap, piers: { x: number; y: number }[]) {
	const xs = [...map.corners.map((c) => c.x), ...piers.map((p) => p.x)];
	const ys = [...map.corners.map((c) => c.y), ...piers.map((p) => p.y)];
	return {
		x: Math.min(...xs) - PAD,
		y: Math.min(...ys) - PAD,
		w: Math.max(...xs) - Math.min(...xs) + 2 * PAD,
		h: Math.max(...ys) - Math.min(...ys) + 2 * PAD
	};
}

/** A disc of the drawing nothing may cover (board units). */
/** What of the island must stay in sight: its hexes, their corners and the landings. */
export function spotsOf(map: IslandMap, piers: { x: number; y: number }[]): Spot[] {
	return [
		...map.hexes.map((h) => ({ x: h.x, y: h.y, r: 0.87 })),
		...map.corners.map((c) => ({ x: c.x, y: c.y, r: 0.3 })),
		...piers.map((p) => ({ x: p.x, y: p.y, r: 0.45 }))
	];
}

/** A hex's outline as SVG points, scaled about its centre. */
export function polyOf(map: IslandMap, h: number, scale: number): string {
	const hex = map.hexes[h];
	return hex.corners
		.map((c) => {
			const p = map.corners[c];
			return `${hex.x + (p.x - hex.x) * scale},${hex.y + (p.y - hex.y) * scale}`;
		})
		.join(' ');
}

/** A side's ends, trimmed by `trim` of its length at each end. */
export function endsOf(map: IslandMap, s: number, trim: number) {
	const side = map.sides[s];
	const a = map.corners[side.a];
	const b = map.corners[side.b];
	const dx = b.x - a.x;
	const dy = b.y - a.y;
	return {
		x1: a.x + dx * trim,
		y1: a.y + dy * trim,
		x2: b.x - dx * trim,
		y2: b.y - dy * trim
	};
}

export const TERRAIN_FILLS: Record<Terrain, string> = {
	forest: 'var(--eh-forest)',
	hills: 'var(--eh-hills)',
	pasture: 'var(--eh-pasture)',
	fields: 'var(--eh-fields)',
	mountain: 'var(--eh-mountain)',
	desert: 'var(--eh-desert)',
	sea: 'transparent',
	vein: 'var(--eh-vein)',
	mist: 'var(--eh-mist)'
};

/** What a screen reader hears for a hex. */
export function hexDescription(
	terrain: Terrain[],
	tokens: (number | null)[],
	robber: number,
	h: number
): string {
	const t = terrain[h];
	if (!t) return 'Hex';
	const tok = tokens[h];
	return `${TERRAIN_NAMES[t]}${tok ? `, ${tok}` : ''}${h === robber ? ', under the robber' : ''}`;
}

/** What a screen reader hears for a corner: its building (and an expansion's note), and its hexes. */
export function cornerDescription(
	map: IslandMap,
	c: number,
	building: Building | null,
	note: string,
	name: (seat: number) => string,
	hexText: (h: number) => string
): string {
	const around = map.corners[c].hexes.map(hexText).join('; ');
	const what = building
		? `${name(building.owner)}'s ${building.city ? 'city' : 'settlement'}${note ? ` ${note}` : ''}`
		: note || 'Empty corner';
	return `${what} by ${around}`;
}

/** What a screen reader hears for a side. */
export const sideDescription = (map: IslandMap, s: number, hexText: (h: number) => string) =>
	`Side by ${map.sides[s].hexes.map(hexText).join(' and ')}`;
