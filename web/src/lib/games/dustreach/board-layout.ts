/**
 * Where each thing on a hex goes, so nothing ever overlaps: Sleeper tiles in an upper row (or
 * centred when alone), mines, farms and Ports in a lower row. Pure and in hex units (a hex has
 * circumradius 1, pointy top), so the board draws it and a test checks it against the real map.
 */
export interface Box {
	/** Centre, relative to the hex centre. */
	x: number;
	y: number;
	/** Side of the (square) box. */
	s: number;
}

export type ItemKind = 'mine' | 'farm' | 'port';
export interface Item extends Box {
	kind: ItemKind;
	/** Index in the hex's own list (which good for a mine). */
	of: number;
}

export interface Contents {
	/** Number of Sleeper tiles here. */
	tiles: number;
	/** What else stands here, in drawing order. */
	items: { kind: ItemKind; of: number }[];
}

export interface Slots {
	tiles: Box[];
	items: Item[];
}

const ROW = (n: number, y: number, s: number, gap: number): { x: number; y: number; s: number }[] =>
	Array.from({ length: n }, (_, i) => ({ x: (i - (n - 1) / 2) * (s + gap), y, s }));

/** The boxes for what stands on one hex. */
export function slots(c: Contents): Slots {
	const t = Math.min(c.tiles, 3);
	const shared = t > 0 && c.items.length > 0;
	let tiles: Box[] = [];
	if (t > 0) {
		if (shared) tiles = ROW(t, -0.32, [0, 0.5, 0.46, 0.4][t], 0.05);
		else if (t === 1) tiles = [{ x: 0, y: 0, s: 0.8 }];
		else if (t === 2) tiles = ROW(2, 0, 0.7, 0.06);
		else
			tiles = [
				{ x: 0, y: -0.34, s: 0.58 },
				{ x: -0.42, y: 0.28, s: 0.58 },
				{ x: 0.42, y: 0.28, s: 0.58 }
			];
	}
	const n = Math.min(c.items.length, 3);
	const s = shared ? [0, 0.5, 0.42, 0.36][n] : [0, 0.8, 0.62, 0.5][n];
	const row = n ? ROW(n, shared ? 0.42 : 0, s, 0.06) : [];
	const items = row.map((b, i) => ({ ...b, ...c.items[i] }));
	return { tiles, items };
}

/** The six corners of a pointy-top hex of circumradius 1 (the board draws the same shape). */
export const CORNERS = Array.from({ length: 6 }, (_, k) => {
	const a = (Math.PI / 180) * (60 * k - 30);
	return [Math.cos(a), Math.sin(a)] as const;
});

/** Whether a point lies inside the hex (circumradius 1), within `margin` of its edge. */
export function insideHex(x: number, y: number, margin = 0): boolean {
	const inradius = Math.sqrt(3) / 2 - margin;
	for (let k = 0; k < 6; k++) {
		const a = (Math.PI / 180) * (60 * k);
		if (x * Math.cos(a) + y * Math.sin(a) > inradius) return false;
	}
	return true;
}

/** Whether two boxes overlap (touching is fine). */
export function overlap(a: Box, b: Box): boolean {
	const h = (a.s + b.s) / 2;
	return Math.abs(a.x - b.x) < h - 1e-9 && Math.abs(a.y - b.y) < h - 1e-9;
}
