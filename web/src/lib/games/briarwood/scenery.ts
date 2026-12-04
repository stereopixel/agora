/**
 * What fills the stage round Briarwood's board: more trees on a fixed jittered grid, and the river
 * carried on past its two ends. The board is 0..1000 in both directions. Pure.
 */
export interface Tree {
	x: number;
	y: number;
	/** Size, 1 = a forest's tree. */
	s: number;
}
interface Point {
	x: number;
	y: number;
}

const STEP = 130;
/** Nothing is planted on the board or right at its edge. */
const [FROM, TO] = [-60, 1060];

export function trees(
	view: { x: number; y: number; w: number; h: number },
	glades: readonly Point[] = []
): Tree[] {
	const reach = (side: 'x' | 'y') => {
		const at = glades.map((g) => g[side]);
		return at.length ? [Math.min(...at) - 160, Math.max(...at) + 160] : [FROM, TO];
	};
	const [x0, x1] = reach('x');
	const [y0, y1] = reach('y');
	const out: Tree[] = [];
	for (let r = Math.floor(view.y / STEP); r * STEP <= view.y + view.h; r++)
		for (let q = Math.floor(view.x / STEP); q * STEP <= view.x + view.w; q++) {
			const seed = Math.abs(q * 37 + r * 91 + q * r * 13);
			const x = q * STEP + (seed % 7) * 11 + (r % 2) * 45;
			const y = r * STEP + (seed % 5) * 14;
			if (x > x0 && x < x1 && y > y0 && y < y1) continue;
			if (seed % 11 === 0) continue;
			out.push({ x, y, s: 0.8 + (seed % 4) * 0.22 });
		}
	return out;
}

/** From each end of the river straight on, away from its neighbour, far past any view. */
export function riverTails(glades: readonly Point[], rivers: readonly [number, number][]) {
	const links = new Map<number, number[]>();
	for (const [a, b] of rivers) {
		links.set(a, [...(links.get(a) ?? []), b]);
		links.set(b, [...(links.get(b) ?? []), a]);
	}
	return [...links]
		.filter(([, next]) => next.length === 1)
		.map(([end, [next]]) => {
			const from = glades[end];
			const dx = from.x - glades[next].x;
			const dy = from.y - glades[next].y;
			const far = 3000 / (Math.hypot(dx, dy) || 1);
			return { from, to: { x: from.x + dx * far, y: from.y + dy * far } };
		});
}
