import type { IslandMap } from '#lib/engine/emberholm.js';

/**
 * A staged move's piece: a road on a side, a settlement or city on a corner, or the robber on a
 * hex. `piece` names an expansion's piece instead, which its layer draws.
 */
export interface Ghost {
	seat: number;
	side?: number;
	corner?: number;
	city?: boolean;
	hex?: number;
	piece?: string;
}

/** What a layer draws with. */
export interface Geometry {
	map: IslandMap;
	/** A hex's outline, scaled about its centre. */
	poly: (h: number, scale: number) => string;
	/** A side's ends, trimmed by `trim` of its length at each end. */
	ends: (s: number, trim: number) => { x1: number; y1: number; x2: number; y2: number };
}
