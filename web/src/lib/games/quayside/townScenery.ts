/**
 * What stands in Quayside's town besides the lots, placed by rule so a layout is the same every
 * game: a tree or a flower bed in each garden, lindens down the lanes between blocks, a lamp at
 * each block's corner, bikes against the brick faces, the town square and the park, the quay's
 * lamps, benches, bollards and crane, and boats moored along the quay wall.
 *
 * Every prop has one size per kind (`SCALE`), so a tree is the same tree wherever it stands, and
 * only stands where it hides no lot: on its own garden, in a lane, on the quay or in the water.
 * Ids are the painted set's props (`art/kit/compose_quayside.py`).
 */
import type { Garden, Plinth, Rect, TownMode } from './town.js';
import { ART, UNIT } from './px.js';

/** A prop standing with its feet at (x, y), `scale` times its painted size. */
export interface Stamp {
	id: string;
	x: number;
	y: number;
	scale: number;
	/** Afloat: its shadow is the water's, long and soft. */
	afloat?: boolean;
}

interface Site {
	mode: TownMode;
	width: number;
	raise: number;
	sx: number;
	sy: number;
	plinths: Plinth[];
	gardens: Garden[];
	plaza: Rect | null;
	park: Rect | null;
	quayY: number;
	seaY: number;
	waterY: number;
}

/** One size per kind of prop, so the town keeps one scale everywhere. */
const SCALE: Record<string, number> = {
	linden: 0.74,
	blossom: 0.76,
	pollard: 0.82,
	poplar: 0.7,
	bush: 0.66,
	tulips: 0.9,
	lamp: 0.78,
	bench: 0.8,
	bicycle: 0.74,
	bollard: 0.9,
	crates: 0.85,
	barrels: 0.85,
	handcart: 0.8,
	'stall-red': 1.05,
	'stall-blue': 1.05,
	fountain: 0.82,
	crane: 0.8,
	barge: 0.92,
	'barge-red': 0.9,
	'barge-blue': 0.92,
	rowboat: 0.86
};

const put = (id: string, x: number, y: number, k = 1): Stamp => ({
	id,
	x,
	y,
	scale: (SCALE[id] ?? 1) * k
});

/** A prop's width in board units at its town size. */
const width = (id: string, k = 1) => (ART.get(id)?.w ?? 0) * UNIT * (SCALE[id] ?? 1) * k;

/** A small, stable hash of a spot, so choices vary across the town but never between games. */
const hash = (x: number, y: number) => {
	const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
	return n - Math.floor(n);
};

function gardens(list: Garden[], out: Stamp[]) {
	for (const g of list) {
		const h = hash(g.x, g.y);
		if (h < 0.62) {
			const tree = h < 0.28 ? 'linden' : h < 0.46 ? 'blossom' : 'pollard';
			out.push(put(tree, g.x + 0.5, g.y + 0.92));
			if (h > 0.18) out.push(put('bush', g.x + (h > 0.4 ? 0.2 : 0.8), g.y + 0.95, 0.8));
		} else {
			out.push(put('tulips', g.x + 0.5, g.y + 0.72));
			out.push(put('bush', g.x + 0.24, g.y + 0.94));
			out.push(put('bush', g.x + 0.76, g.y + 0.96, 0.9));
		}
	}
}

/** Lindens down every lane between two blocks of a row, and a lamp at each block's corner. */
function lanes(site: Site, out: Stamp[]) {
	const rows = new Map<number, Rect[]>();
	for (const p of site.plinths) {
		const key = Math.round(p.top.y * 100);
		rows.set(key, [...(rows.get(key) ?? []), p.top]);
	}
	for (const row of rows.values()) {
		row.sort((a, b) => a.x - b.x);
		// blocks in a row can differ in height: each stands on its own foot
		const footOf = (b: Rect) => b.y + b.h + site.raise;
		row.forEach((b, i) => {
			const foot = footOf(b);
			const next = row[i + 1];
			if (next) {
				const gap = next.x - (b.x + b.w);
				const cx = b.x + b.w + gap / 2;
				const k = Math.min(1, (gap - 0.24) / width('linden'));
				const tree = i % 2 ? 'pollard' : 'linden';
				const end = Math.min(foot, footOf(next)) - 0.2;
				for (let y = b.y + 1.05; y < end; y += 1.3) out.push(put(tree, cx, y, k * 0.84));
				out.push(put('lamp', b.x + b.w + 0.12, foot + 0.1));
			}
			// a bike against the brick face, somewhere along each block
			const h = hash(b.x, b.y);
			if (h > 0.25) out.push(put('bicycle', b.x + 0.6 + h * (b.w - 1.4), foot + 0.08));
		});
	}
}

/** Benches and carts in the street between two rows of blocks, low enough to hide nothing. */
function crossStreets(site: Site, out: Stamp[]) {
	for (const p of site.plinths) {
		const t = p.top;
		if (t.y < 1) continue; // the top row has no street above it
		const h = hash(t.x + 3, t.y);
		const y = t.y - 0.06;
		if (h < 0.5) out.push(put('bench', t.x + 0.7 + h * (t.w - 1.6), y));
		else out.push(put('handcart', t.x + t.w - 0.9, y));
	}
}

function plaza(r: Rect, out: Stamp[]) {
	const { x, y } = r;
	const cx = x + r.w / 2;
	out.push(
		put('linden', x + 0.6, y + 0.98),
		put('blossom', x + r.w - 0.6, y + 0.98),
		put('bench', cx - 0.5, y + 1.05),
		put('bench', cx + 0.5, y + 1.05),
		put('fountain', cx, y + 3.05),
		put('lamp', x + 0.55, y + 2.9),
		put('lamp', x + r.w - 0.55, y + 2.9),
		put('stall-red', x + 0.75, y + 4.15),
		put('crates', x + 1.6, y + 4.2),
		put('barrels', x + r.w - 1.6, y + 4.2),
		put('stall-blue', x + r.w - 0.75, y + 4.15),
		put('handcart', x + 1.2, y + 4.88),
		put('bicycle', x + r.w - 1.1, y + 4.88)
	);
}

function park(r: Rect, out: Stamp[]) {
	const { x, y } = r;
	const cx = x + r.w / 2;
	out.push(
		put('linden', x + 1, y + 1.35, 1.25),
		put('blossom', x + r.w - 1, y + 1.35, 1.2),
		put('pollard', x + 1, y + 4.55, 1.15),
		put('linden', x + r.w - 1, y + 4.55, 1.2),
		put('tulips', cx, y + 2.72, 1.1),
		put('bench', cx - 0.55, y + 1.7),
		put('bench', cx + 0.55, y + 3.95),
		put('lamp', cx + 0.34, y + 1.2),
		put('lamp', cx - 0.34, y + 4.3),
		put('poplar', x + 0.32, y + 2.35),
		put('poplar', x + r.w - 0.32, y + 2.35),
		put('bush', x + 0.35, y + 0.6),
		put('bush', x + r.w - 0.35, y + 0.6),
		put('bush', x + 0.35, y + 4.9),
		put('bush', x + r.w - 0.35, y + 4.9)
	);
}

/** The quay: lamps and benches along its back, bollards along its edge, one crane with its cargo. */
function quay(site: Site, out: Stamp[]) {
	const { width: w, quayY, seaY } = site;
	const crane = w * 0.62;
	const n = Math.max(3, Math.round(w / 2.4));
	for (let i = 0; i < n; i++) {
		const px = ((i + 0.5) * w) / n;
		if (Math.abs(px - crane) < 1) continue;
		out.push(put('lamp', px, quayY + 0.18), put('bench', px + 0.42, quayY + 0.46));
	}
	const m = Math.max(4, Math.round(w / 1.3));
	for (let i = 0; i < m; i++) {
		const px = ((i + 0.5) * w) / m;
		if (Math.abs(px - crane) > 0.5) out.push(put('bollard', px, seaY - 0.03));
	}
	out.push(
		put('crane', crane, seaY - 0.05),
		put('crates', crane - 0.78, seaY - 0.12),
		put('barrels', crane + 0.72, seaY - 0.1)
	);
}

/** Boats moored along the quay wall, spread evenly with a little give. */
function harbour(site: Site, out: Stamp[]) {
	const { width: w, waterY } = site;
	const fleet = ['barge', 'rowboat', 'barge-red', 'barge-blue', 'rowboat', 'barge'];
	const n = Math.max(2, Math.min(fleet.length, Math.floor(w / 2.9)));
	for (let i = 0; i < n; i++) {
		const id = fleet[i];
		const px = ((i + 0.5) * w) / n + (hash(i, 7) - 0.5) * 0.5;
		const py = waterY + (id === 'rowboat' ? 0.34 : 0.46) + hash(i, 3) * 0.08;
		out.push({ ...put(id, px, py), afloat: true });
	}
}

export function scenery(site: Site): Stamp[] {
	const out: Stamp[] = [];
	gardens(site.gardens, out);
	lanes(site, out);
	crossStreets(site, out);
	if (site.plaza) plaza(site.plaza, out);
	if (site.park) park(site.park, out);
	quay(site, out);
	harbour(site, out);
	return out.sort((a, b) => a.y - b.y);
}
