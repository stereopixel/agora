/**
 * Responsive, aspect-driven SVG harbour town geometry builder for Quayside.
 *
 * Reflows the 6 independent buildable quarters cleanly across 3 topologies based on the usable
 * viewport aspect ratio (works on any desktop resize, split-screen, tablet, or phone):
 * - `'wide'`   (`4×2`, aspect ≥ 1.24): 4×2 quarters + Civic Plaza + Fountain Park + Harbour
 * - `'medium'` (`3×2`, 0.78 ≤ aspect < 1.24): 3×2 buildable quarters (`[Q0,Q1,Q2]` over `[Q3,Q4,Q5]`) + Harbour
 * - `'tall'`   (`2×3`, aspect < 0.78): 2×3 buildable quarters along a central avenue + Harbour
 *
 * Also adapts street widths & side margins continuously within each topology so the town fills
 * the stage edge-to-edge with minimal dead space.
 */
import { MAP } from '#lib/engine/quayside.js';
import { clamp, mulberry32 } from '#lib/games/svg.js';
import { PROP_ROOT } from './px.js';

export type TownMode = 'wide' | 'medium' | 'tall';

export interface Stamp {
	href: string;
	x: number;
	y: number;
	w: number;
	h: number;
	sortY: number;
}

export interface RectItem {
	x: number;
	y: number;
	w: number;
	h: number;
	fill?: string;
}

export interface LineSeg {
	x1: number;
	y1: number;
	x2: number;
	y2: number;
}

export interface BrickRow {
	x: number;
	y: number;
	w: number;
	h: number;
	bricks: { x: number; y: number; w: number; h: number; fill: string }[];
}

export interface GrassPatch {
	cx: number;
	cy: number;
	rx: number;
	ry: number;
	fill: string;
}

export interface GrassFlower {
	cx: number;
	cy: number;
	fill: string;
}

export interface PlazaBlock {
	x: number;
	y: number;
	w: number;
	h: number;
	pavers: { x: number; y: number; w: number; h: number; fill: string }[];
	ringCx: number;
	ringCy: number;
}

export interface ParkBlock {
	x: number;
	y: number;
	w: number;
	h: number;
}

export interface PierGeom {
	x: number;
	y: number;
	w: number;
	h: number;
	planks: { y: number; fill: string }[];
	bollards: { x: number; y: number }[];
}

export interface TownLayout {
	mode: TownMode;
	width: number;
	height: number;
	quayY: number;
	seaY: number;
	seaH: number;
	raise: number;
	/** Raised top-left board coordinate for every lot in `MAP.lots`. */
	lotAt: { x: number; y: number }[];
	curbs: RectItem[];
	roadLines: LineSeg[];
	crosswalks: RectItem[];
	gardenRects: RectItem[];
	gardenPatches: GrassPatch[];
	gardenFlowers: GrassFlower[];
	/** Ground-level garden trees & bushes (drawn BEFORE raised lots so they never occlude tiles). */
	groundStamps: Stamp[];
	brickWalls: BrickRow[];
	lotSlabs: { x: number; y: number; speckles: GrassPatch[] }[];
	plaza: PlazaBlock | null;
	park: ParkBlock | null;
	promenadeStones: { x: number; y: number; w: number; h: number; fill: string }[];
	piers: PierGeom[];
	seaBands: { d: string; fill: string; opacity: number }[];
	seaWaves: { d: string; opacity: number }[];
	sceneStamps: Stamp[];
}

const PROP_ASPECT: Record<string, number> = {
	'car-coral': 252 / 144,
	'car-mustard': 252 / 144,
	'car-teal': 252 / 144,
	'car-cream': 252 / 144,
	'boat-teal': 216 / 336,
	'boat-coral': 216 / 336,
	'boat-mustard': 216 / 336,
	'boat-green': 216 / 336,
	fountain: 1,
	kiosk: 1,
	'parasol-coral': 1,
	'parasol-mustard': 1,
	'parasol-teal': 1,
	planter: 144 / 480,
	phonebox: 192 / 132,
	bench: 156 / 252,
	lamp: 216 / 132,
	tree_oak_green: 1.05,
	tree_autumn_maple: 1.05,
	tree_blossom: 1.04,
	tree_spruce: 1.24,
	bush_meadow: 0.72,
	bush_sunlit: 0.72
};

function makeStamp(key: string, cx: number, cy: number, w: number, bottomAnchor = false): Stamp {
	const h = w * (PROP_ASPECT[key] ?? 1);
	return {
		href: `${PROP_ROOT}/${key}.webp`,
		x: cx - w * 0.5,
		y: cy - (bottomAnchor ? h * 0.86 : h * 0.5),
		w,
		h,
		sortY: cy
	};
}

function buildBrickWall(x: number, y: number, w: number, h: number, seed: number): BrickRow {
	const rng = mulberry32(seed);
	const tones = ['#a64d36', '#bb5c42', '#8f3f2a', '#a64d36', '#c6684c', '#8f3f2a', '#743120'];
	const rows = 4;
	const rh = h / rows;
	const bw = 0.17;
	const bricks: BrickRow['bricks'] = [];
	for (let r = 0; r < rows; r++) {
		const ry = y + r * rh;
		const off = r % 2 === 1 ? bw * 0.5 : 0;
		for (let bx = x - off; bx < x + w; bx += bw) {
			const x0 = Math.max(x + 0.008, bx + 0.008);
			const x1 = Math.min(x + w - 0.008, bx + bw - 0.008);
			if (x1 - x0 > 0.02) {
				bricks.push({
					x: x0,
					y: ry + 0.008,
					w: x1 - x0,
					h: rh - 0.016,
					fill: tones[Math.floor(rng() * tones.length)]
				});
			}
		}
	}
	return { x, y, w, h, bricks };
}

function addCrosswalk(
	out: RectItem[],
	cx: number,
	cy: number,
	vertical: boolean,
	length: number,
	width = 0.22
) {
	const n = 6;
	const step = length / n;
	const barT = step * 0.52;
	if (vertical) {
		const x0 = cx - length * 0.5;
		for (let i = 0; i < n; i++) {
			out.push({
				x: x0 + i * step + (step - barT) * 0.5,
				y: cy - width * 0.5,
				w: barT,
				h: width
			});
		}
	} else {
		const y0 = cy - length * 0.5;
		for (let i = 0; i < n; i++) {
			out.push({
				x: cx - width * 0.5,
				y: y0 + i * step + (step - barT) * 0.5,
				w: width,
				h: barT
			});
		}
	}
}

export function pickTownMode(usableAspect: number): TownMode {
	if (usableAspect >= 1.24) return 'wide';
	if (usableAspect >= 0.78) return 'medium';
	return 'tall';
}

function buildTownLayout(mode: TownMode, targetAspect: number): TownLayout {
	const raise = 0.354;
	const marginTop = 0.44;
	const qdims = MAP.quarters.map((q) => ({ w: q.w, h: q.h }));

	// Continuously tune street widths & side margins to match the viewport aspect cleanly
	let sx = 0.96;
	let sy = 0.96;
	let marginX = 0.34;

	if (mode === 'wide') {
		// Base blocks: 15 wide (4+3+4+4) + 3*sx, 10 tall + sy + ~2.45 harbour/margins
		const baseH = 10 + sy + 2.45;
		const wantW = targetAspect * baseH;
		sx = clamp((wantW - 15 - 0.6) / 3, 0.82, 1.32);
		marginX = clamp((wantW - (15 + 3 * sx)) * 0.5, 0.26, 0.58);
	} else if (mode === 'medium') {
		// Base blocks: 11 wide (4+3+4) + 2*sx, 10 tall + sy + ~2.45 harbour/margins
		const baseH = 10 + sy + 2.45;
		const wantW = targetAspect * baseH;
		sx = clamp((wantW - 11 - 0.56) / 2, 0.84, 1.38);
		marginX = clamp((wantW - (11 + 2 * sx)) * 0.5, 0.26, 0.56);
	} else {
		// Tall 2x3: 8 wide (4+4) + sx, 15 tall + 2*sy + ~2.55 harbour/margins
		const baseH = 15 + 2 * sy + 2.55;
		const wantW = targetAspect * baseH;
		sx = clamp(wantW - 8 - 0.52, 0.82, 1.32);
		marginX = clamp((wantW - (8 + sx)) * 0.5, 0.24, 0.54);
	}

	type BlockSpec = {
		kind: 'quarter' | 'plaza' | 'park';
		qi: number;
		gx: number;
		gy: number;
		gw: number;
		gh: number;
	};

	let blocks: BlockSpec[];
	let boardW: number;
	let boardH: number;
	let vRoads: number[];
	let hRoads: number[];

	if (mode === 'wide') {
		const c0 = 0;
		const c1 = 4 + sx;
		const c2 = 7 + 2 * sx;
		const c3 = 11 + 3 * sx;
		const r1 = 5 + sy;
		blocks = [
			{ kind: 'quarter', qi: 0, gx: c0, gy: 0, gw: qdims[0].w, gh: qdims[0].h },
			{ kind: 'quarter', qi: 1, gx: c1, gy: 0, gw: qdims[1].w, gh: qdims[1].h },
			{ kind: 'quarter', qi: 2, gx: c2, gy: 0, gw: qdims[2].w, gh: qdims[2].h },
			{ kind: 'quarter', qi: 3, gx: c3, gy: 0, gw: qdims[3].w, gh: qdims[3].h },
			{ kind: 'plaza', qi: -1, gx: c0, gy: r1, gw: 4, gh: 5 },
			{ kind: 'quarter', qi: 4, gx: c1, gy: r1, gw: qdims[4].w, gh: qdims[4].h },
			{ kind: 'quarter', qi: 5, gx: c2, gy: r1, gw: qdims[5].w, gh: qdims[5].h },
			{ kind: 'park', qi: -2, gx: c3, gy: r1, gw: 4, gh: 5 }
		];
		boardW = 15 + 3 * sx;
		boardH = 10 + sy;
		vRoads = [marginX + 4 + sx * 0.5, marginX + 7 + sx * 1.5, marginX + 11 + sx * 2.5];
		hRoads = [marginTop + 5 + sy * 0.5];
	} else if (mode === 'medium') {
		// Perfect 3x2 grid: Col 0 (Q0/Q3 w=4), Col 1 (Q1/Q4 w=3), Col 2 (Q2/Q5 w=4)
		const c0 = 0;
		const c1 = 4 + sx;
		const c2 = 7 + 2 * sx;
		const r1 = 5 + sy;
		blocks = [
			{ kind: 'quarter', qi: 0, gx: c0, gy: 0, gw: qdims[0].w, gh: qdims[0].h },
			{ kind: 'quarter', qi: 1, gx: c1, gy: 0, gw: qdims[1].w, gh: qdims[1].h },
			{ kind: 'quarter', qi: 2, gx: c2, gy: 0, gw: qdims[2].w, gh: qdims[2].h },
			{ kind: 'quarter', qi: 3, gx: c0, gy: r1, gw: qdims[3].w, gh: qdims[3].h },
			{ kind: 'quarter', qi: 4, gx: c1, gy: r1, gw: qdims[4].w, gh: qdims[4].h },
			{ kind: 'quarter', qi: 5, gx: c2, gy: r1, gw: qdims[5].w, gh: qdims[5].h }
		];
		boardW = 11 + 2 * sx;
		boardH = 10 + sy;
		vRoads = [marginX + 4 + sx * 0.5, marginX + 7 + sx * 1.5];
		hRoads = [marginTop + 5 + sy * 0.5];
	} else {
		// Tall 2x3 grid along one central avenue at x = 4 + sx/2
		const c1 = 4 + sx;
		const r1 = 5 + sy;
		const r2 = 10 + 2 * sy;
		blocks = [
			{ kind: 'quarter', qi: 0, gx: 0, gy: 0, gw: qdims[0].w, gh: qdims[0].h },
			{ kind: 'quarter', qi: 1, gx: c1, gy: 0, gw: qdims[1].w, gh: qdims[1].h },
			{ kind: 'quarter', qi: 2, gx: 0, gy: r1, gw: qdims[2].w, gh: qdims[2].h },
			{ kind: 'quarter', qi: 3, gx: c1, gy: r1, gw: qdims[3].w, gh: qdims[3].h },
			{ kind: 'quarter', qi: 4, gx: 1, gy: r2, gw: qdims[4].w, gh: qdims[4].h },
			{ kind: 'quarter', qi: 5, gx: c1, gy: r2, gw: qdims[5].w, gh: qdims[5].h }
		];
		boardW = 8 + sx;
		boardH = 15 + 2 * sy;
		vRoads = [marginX + 4 + sx * 0.5];
		hRoads = [marginTop + 5 + sy * 0.5, marginTop + 10 + sy * 1.5];
	}

	const harbourH = mode === 'tall' ? 1.9 : 1.75;
	const width = boardW + marginX * 2;
	const quayY = marginTop + boardH + 0.55;
	const promH = 0.62;
	const seaY = quayY + promH;
	const seaH = harbourH - promH;
	const height = quayY + harbourH;

	// Road dashed centerlines broken strictly outside intersection boxes & crosswalks
	const cwLenV = Math.min(0.72, sx * 0.74);
	const cwLenH = Math.min(0.72, sy * 0.74);
	const cwOffV = sy * 0.52;
	const cwOffH = sx * 0.52;
	const clearV = cwOffV + 0.2;
	const clearH = cwOffH + 0.2;

	const roadLines: LineSeg[] = [];
	const crosswalks: RectItem[] = [];

	for (const vx of vRoads) {
		const breaks = [0.08, ...hRoads.flatMap((hy) => [hy - clearV, hy + clearV]), quayY - 0.1];
		for (let i = 0; i < breaks.length; i += 2) {
			if (breaks[i + 1] - breaks[i] > 0.25) {
				roadLines.push({ x1: vx, y1: breaks[i], x2: vx, y2: breaks[i + 1] });
			}
		}
	}
	for (const hy of hRoads) {
		const breaks = [0.08, ...vRoads.flatMap((vx) => [vx - clearH, vx + clearH]), width - 0.08];
		for (let i = 0; i < breaks.length; i += 2) {
			if (breaks[i + 1] - breaks[i] > 0.25) {
				roadLines.push({ x1: breaks[i], y1: hy, x2: breaks[i + 1], y2: hy });
			}
		}
	}
	for (const vx of vRoads) {
		for (const hy of hRoads) {
			addCrosswalk(crosswalks, vx, hy - cwOffV, true, cwLenV);
			addCrosswalk(crosswalks, vx, hy + cwOffV, true, cwLenV);
			addCrosswalk(crosswalks, vx - cwOffH, hy, false, cwLenH);
			addCrosswalk(crosswalks, vx + cwOffH, hy, false, cwLenH);
		}
	}

	const curbs: RectItem[] = [];
	const gardenRects: RectItem[] = [];
	const gardenPatches: GrassPatch[] = [];
	const gardenFlowers: GrassFlower[] = [];
	const groundStamps: Stamp[] = [];
	const brickWalls: BrickRow[] = [];
	const lotSlabs: TownLayout['lotSlabs'] = [];
	const sceneStamps: Stamp[] = [];
	let plaza: PlazaBlock | null = null;
	let park: ParkBlock | null = null;

	const qOrigin = new Map<number, { x: number; y: number }>();
	const buildableByQ = new Map<number, Set<string>>();
	for (const l of MAP.lots) {
		const q = MAP.quarters[l.quarter];
		let set = buildableByQ.get(l.quarter);
		if (!set) {
			set = new Set();
			buildableByQ.set(l.quarter, set);
		}
		set.add(`${l.x - q.x},${l.y - q.y}`);
	}

	const curbPad = 0.095;
	const patchCols = ['#76aa46', '#88ba4e', '#467630', '#659a40'];
	const flowerCols = ['#f6e888', '#ffffff', '#d0a4e8', '#f29278'];
	const treeChoices = ['tree_oak_green', 'tree_autumn_maple', 'tree_blossom', 'tree_spruce'];

	for (const b of blocks) {
		const bx = marginX + b.gx;
		const by = marginTop + b.gy;
		const bw = b.gw;
		const bh = b.gh;

		curbs.push({ x: bx - curbPad, y: by - curbPad, w: bw + curbPad * 2, h: bh + curbPad * 2 });

		if (b.kind === 'quarter') {
			qOrigin.set(b.qi, { x: bx, y: by });
			const bset = buildableByQ.get(b.qi) ?? new Set<string>();

			for (let ly = 0; ly < b.gh; ly++) {
				for (let lx = 0; lx < b.gw; lx++) {
					if (bset.has(`${lx},${ly}`)) continue;
					const cx0 = bx + lx;
					const cy0 = by + ly;
					const gx0 = cx0 - (lx > 0 && !bset.has(`${lx - 1},${ly}`) ? 0.015 : 0);
					const gy0 = cy0 - (ly > 0 && !bset.has(`${lx},${ly - 1}`) ? 0.015 : 0);
					const gx1 = cx0 + 1 + (lx + 1 < b.gw && !bset.has(`${lx + 1},${ly}`) ? 0.015 : 0);
					const gy1 = cy0 + 1 + (ly + 1 < b.gh && !bset.has(`${lx},${ly + 1}`) ? 0.015 : 0);
					gardenRects.push({ x: gx0, y: gy0, w: gx1 - gx0, h: gy1 - gy0 });

					const rng = mulberry32(b.qi * 997 + lx * 31 + ly * 17);
					for (let p = 0; p < 2; p++) {
						gardenPatches.push({
							cx: cx0 + 0.2 + rng() * 0.6,
							cy: cy0 + 0.2 + rng() * 0.6,
							rx: 0.16 + rng() * 0.18,
							ry: 0.12 + rng() * 0.14,
							fill: patchCols[Math.floor(rng() * patchCols.length)]
						});
					}
					for (let f = 0; f < 3; f++) {
						gardenFlowers.push({
							cx: cx0 + 0.15 + rng() * 0.7,
							cy: cy0 + 0.15 + rng() * 0.7,
							fill: flowerCols[Math.floor(rng() * flowerCols.length)]
						});
					}

					const northRaised = bset.has(`${lx},${ly - 1}`);
					const tKey = northRaised
						? treeChoices[(b.qi * 3 + lx * 5 + ly * 7) % 3]
						: treeChoices[(b.qi * 3 + lx * 5 + ly * 7) % 4];
					const tScale = northRaised ? 0.72 : 0.8;
					const anchorY = northRaised ? cy0 + 0.84 : cy0 + 0.78;
					groundStamps.push(makeStamp(tKey, cx0 + 0.5, anchorY, tScale, true));
					if ((lx + ly + b.qi) % 2 === 0) {
						groundStamps.push(makeStamp('bush_meadow', cx0 + 0.25, cy0 + 0.88, 0.36, true));
					}
				}
			}

			for (let ly = 0; ly < b.gh; ly++) {
				for (let lx = 0; lx < b.gw; lx++) {
					if (!bset.has(`${lx},${ly}`)) continue;
					const rx = bx + lx;
					const ry = by + ly - raise;
					if (!bset.has(`${lx},${ly + 1}`)) {
						brickWalls.push(
							buildBrickWall(rx, by + ly + 1 - raise, 1, raise, b.qi * 101 + lx * 13 + ly)
						);
					}
					const srng = mulberry32(b.qi * 313 + lx * 19 + ly * 7);
					const speckles: GrassPatch[] = [];
					for (let s = 0; s < 3; s++) {
						speckles.push({
							cx: rx + 0.18 + srng() * 0.64,
							cy: ry + 0.18 + srng() * 0.64,
							rx: 0.06 + srng() * 0.08,
							ry: 0.04 + srng() * 0.05,
							fill: srng() > 0.5 ? '#d8ccb0' : '#b8aa8e'
						});
					}
					lotSlabs.push({ x: rx, y: ry, speckles });
				}
			}
		} else if (b.kind === 'plaza') {
			const pavers: PlazaBlock['pavers'] = [];
			const step = 0.5;
			for (let py = 0; py < bh / step; py++) {
				for (let px = 0; px < bw / step; px++) {
					pavers.push({
						x: bx + px * step + 0.015,
						y: by + py * step + 0.015,
						w: step - 0.03,
						h: step - 0.03,
						fill: (px + py) % 2 === 0 ? '#d2cab8' : '#c4bca8'
					});
				}
			}
			const ringCx = bx + bw * 0.5;
			const ringCy = by + bh * 0.46;
			plaza = { x: bx, y: by, w: bw, h: bh, pavers, ringCx, ringCy };

			sceneStamps.push(makeStamp('tree_oak_green', ringCx, ringCy + 0.12, 1.22, true));
			sceneStamps.push(makeStamp('bush_sunlit', ringCx - 0.24, ringCy + 0.22, 0.42, true));
			sceneStamps.push(makeStamp('bush_meadow', ringCx + 0.24, ringCy + 0.2, 0.4, true));
			const topTrees = ['tree_oak_green', 'tree_blossom', 'tree_oak_green', 'tree_spruce'];
			topTrees.forEach((tk, idx) => {
				sceneStamps.push(makeStamp(tk, bx + idx + 0.5, by + 0.72, 0.88, true));
			});
			for (const pxF of [bx + 0.95, bx + 3.05]) {
				sceneStamps.push(makeStamp('planter', pxF, by + 1.32, 1.46, false));
				sceneStamps.push(makeStamp('planter', pxF, by + 3.38, 1.46, false));
			}
			sceneStamps.push(makeStamp('kiosk', bx + 0.85, by + 4.32, 0.94, false));
			sceneStamps.push(makeStamp('parasol-coral', bx + 2.15, by + 3.98, 0.62, false));
			sceneStamps.push(makeStamp('parasol-mustard', bx + 2.75, by + 4.52, 0.62, false));
			sceneStamps.push(makeStamp('parasol-teal', bx + 3.32, by + 4.06, 0.62, false));
			sceneStamps.push(makeStamp('phonebox', bx + 0.36, by + 2.46, 0.42, false));
			sceneStamps.push(makeStamp('bench', bx + 3.42, by + 2.1, 0.66, false));
			sceneStamps.push(makeStamp('bench', bx + 3.42, by + 2.84, 0.66, false));
			for (const [lxP, lyP] of [
				[1.05, 1.95],
				[2.95, 1.95],
				[1.05, 2.95],
				[2.95, 2.95]
			]) {
				sceneStamps.push(makeStamp('lamp', bx + lxP, by + lyP, 0.4, false));
			}
		} else if (b.kind === 'park') {
			park = { x: bx, y: by, w: bw, h: bh };
			const rng = mulberry32(555);
			for (let p = 0; p < 16; p++) {
				gardenPatches.push({
					cx: bx + 0.3 + rng() * (bw - 0.6),
					cy: by + 0.3 + rng() * (bh - 0.6),
					rx: 0.22 + rng() * 0.24,
					ry: 0.16 + rng() * 0.18,
					fill: patchCols[Math.floor(rng() * patchCols.length)]
				});
			}
			sceneStamps.push(makeStamp('fountain', bx + bw * 0.5, by + bh * 0.5, 1.18, false));
			for (const [txF, tyF, tk] of [
				[0.95, 1.25, 'tree_oak_green'],
				[3.05, 1.2, 'tree_blossom'],
				[0.95, 3.85, 'tree_autumn_maple'],
				[3.05, 3.85, 'tree_oak_green']
			] as const) {
				sceneStamps.push(makeStamp(tk, bx + txF, by + tyF, 0.98, true));
			}
			for (const [bxF, byF, bk] of [
				[0.45, 0.72, 'bush_meadow'],
				[3.55, 0.78, 'bush_sunlit'],
				[0.48, 4.35, 'bush_sunlit'],
				[3.52, 4.35, 'bush_meadow']
			] as const) {
				sceneStamps.push(makeStamp(bk, bx + bxF, by + byF, 0.44, true));
			}
			for (const [bxB, byB] of [
				[1.38, 1.72],
				[2.62, 1.72],
				[1.38, 3.48],
				[2.62, 3.48]
			]) {
				sceneStamps.push(makeStamp('bench', bx + bxB, by + byB, 0.62, false));
			}
			for (const [lxL, lyL] of [
				[1.18, 2.22],
				[2.82, 2.22]
			]) {
				sceneStamps.push(makeStamp('lamp', bx + lxL, by + lyL, 0.4, false));
			}
		}
	}

	// Parked vintage 1970s cars neatly along the left curbs of vertical avenues
	const carPalette = ['car-coral', 'car-cream', 'car-teal', 'car-mustard'];
	vRoads.forEach((vx, vi) => {
		const curbX = vx - sx * 0.5 + 0.22;
		const rowsY = mode === 'tall' ? [1.2, 3.4, 7.2, 9.5, 13.4, 15.6] : [0.95, 3.15, 7.3, 9.1];
		rowsY.forEach((ry, ri) => {
			if ((vi + ri) % 2 === 0 || mode === 'tall') {
				sceneStamps.push(
					makeStamp(carPalette[(vi * 3 + ri) % carPalette.length], curbX, marginTop + ry, 0.34, false)
				);
			}
		});
	});

	// Promenade flagstones
	const promenadeStones: TownLayout['promenadeStones'] = [];
	const prng = mulberry32(901);
	const stCols = ['#d4ccba', '#c8c0ae', '#b8b09e', '#dfd8c6'];
	const pw = 0.25;
	const ph = (promH - 0.16) / 3;
	for (let r = 0; r < 3; r++) {
		const ry = quayY + 0.11 + r * ph;
		const off = r % 2 ? pw * 0.5 : 0;
		for (let px = -off; px < width + 0.25; px += pw) {
			promenadeStones.push({
				x: px + 0.008,
				y: ry + 0.008,
				w: pw - 0.016,
				h: ph - 0.016,
				fill: stCols[Math.floor(prng() * stCols.length)]
			});
		}
	}

	const nProm = mode === 'wide' ? 6 : mode === 'medium' ? 4 : 3;
	for (let i = 0; i < nProm; i++) {
		const pxP = (i + 0.5) * (width / nProm);
		sceneStamps.push(makeStamp('bench', pxP - 0.26, quayY + 0.33, 0.58, false));
		sceneStamps.push(makeStamp('lamp', pxP + 0.3, quayY + 0.23, 0.38, false));
	}

	const pierXs = [width * 0.29, width * 0.72];
	const pierW = 0.34;
	const pierH = Math.min(seaH - 0.12, 1.08);
	const piers: PierGeom[] = pierXs.map((px) => {
		const py0 = seaY - 0.06;
		const planks: PierGeom['planks'] = [];
		const pCols = ['#b07e4e', '#9c6d42', '#875c34'];
		let idx = 0;
		for (let yp = py0 + 0.07; yp < py0 + pierH - 0.02; yp += 0.068) {
			planks.push({ y: yp - 0.056, fill: pCols[idx % 3] });
			idx++;
		}
		return {
			x: px - pierW * 0.5,
			y: py0,
			w: pierW,
			h: pierH,
			planks,
			bollards: [
				{ x: px - pierW * 0.32, y: py0 + 0.2 },
				{ x: px + pierW * 0.32, y: py0 + 0.2 },
				{ x: px - pierW * 0.32, y: py0 + pierH - 0.12 },
				{ x: px + pierW * 0.32, y: py0 + pierH - 0.12 }
			]
		};
	});

	const boatSpecs: [string, number, number][] = [
		['boat-teal', pierXs[0] - 0.62, seaY + 0.4],
		['boat-coral', pierXs[0] + 0.64, seaY + 0.52],
		['boat-mustard', pierXs[1] - 0.62, seaY + 0.38],
		['boat-green', pierXs[1] + 0.64, seaY + 0.5]
	];
	for (const [bkey, bxB, byB] of boatSpecs) {
		sceneStamps.push(makeStamp(bkey, bxB, byB, 1.04, false));
	}

	const seaBands: TownLayout['seaBands'] = [];
	const bandSpecs: [number, number, string, number][] = [
		[0.18, 0.05, '#328696', 0.45],
		[0.42, 0.06, '#23697a', 0.5],
		[0.72, 0.06, '#1c586a', 0.55],
		[1.04, 0.05, '#174b5c', 0.5]
	];
	for (let bi = 0; bi < bandSpecs.length; bi++) {
		const [dy, amp, fill, opacity] = bandSpecs[bi];
		const pts = [`M-8 ${(seaY + dy).toFixed(2)}`];
		const step = 0.8;
		let k = 0;
		for (let x = -8; x < width + 8; x += step) {
			const xm = x + step * 0.5;
			const x1 = x + step;
			const ym = seaY + dy + Math.sin(k * 1.4 + bi) * amp;
			pts.push(`Q${xm.toFixed(2)} ${ym.toFixed(2)} ${x1.toFixed(2)} ${(seaY + dy).toFixed(2)}`);
			k++;
		}
		pts.push(
			`L${(width + 8).toFixed(2)} ${(seaY + seaH + 6).toFixed(2)} L-8 ${(seaY + seaH + 6).toFixed(2)} Z`
		);
		seaBands.push({ d: pts.join(' '), fill, opacity });
	}

	const seaWaves: TownLayout['seaWaves'] = [];
	const wrng = mulberry32(420);
	const nWaves = Math.round(width * 3.2);
	for (let i = 0; i < nWaves; i++) {
		const wx = 0.2 + wrng() * (width - 0.5);
		const wy = seaY + 0.14 + wrng() * Math.max(0.2, seaH - 0.22);
		const wl = 0.18 + wrng() * 0.24;
		seaWaves.push({
			d: `M${wx.toFixed(2)} ${wy.toFixed(2)} Q${(wx + wl * 0.5).toFixed(2)} ${(wy - 0.025).toFixed(2)} ${(wx + wl).toFixed(2)} ${wy.toFixed(2)}`,
			opacity: 0.34 + wrng() * 0.34
		});
	}

	groundStamps.sort((a, b) => a.sortY - b.sortY);
	sceneStamps.sort((a, b) => a.sortY - b.sortY);

	const lotAt = MAP.lots.map((l) => {
		const q = MAP.quarters[l.quarter];
		const o = qOrigin.get(l.quarter) ?? { x: marginX + q.x, y: marginTop + q.y };
		return {
			x: o.x + (l.x - q.x),
			y: o.y + (l.y - q.y) - raise
		};
	});

	return {
		mode,
		width,
		height,
		quayY,
		seaY,
		seaH,
		raise,
		lotAt,
		curbs,
		roadLines,
		crosswalks,
		gardenRects,
		gardenPatches,
		gardenFlowers,
		groundStamps,
		brickWalls,
		lotSlabs,
		plaza,
		park,
		promenadeStones,
		piers,
		seaBands,
		seaWaves,
		sceneStamps
	};
}

const CACHE = new Map<string, TownLayout>();

/** Cached responsive town layout for a given usable stage aspect ratio (quantized to 0.06 steps). */
export function getTownLayoutForAspect(usableAspect: number): TownLayout {
	const mode = pickTownMode(usableAspect);
	const qAspect = Math.round(clamp(usableAspect, 0.42, 2.2) * 16) / 16;
	const key = `${mode}:${qAspect.toFixed(3)}`;
	let layout = CACHE.get(key);
	if (!layout) {
		layout = buildTownLayout(mode, qAspect);
		CACHE.set(key, layout);
	}
	return layout;
}
