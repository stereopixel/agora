/**
 * Where a battle's sheet stands in the stage (`BattleSheet.svelte`): beside its glade, never over
 * it, and over as little as possible of the glades with pieces in them. On a phone it takes the
 * whole width along the stage's foot, and the camera glides to the glade above it. All in the stage's CSS pixels. Pure.
 */
export interface Rect {
	x: number;
	y: number;
	w: number;
	h: number;
}
const GAP = 16;
const EDGE = 8;

const overlap = (a: Rect, b: Rect) =>
	Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) *
	Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

export function placeSheet(
	stage: { w: number; h: number },
	size: { w: number; h: number },
	glade: Rect,
	/** Other glades, and how much it matters to see each. */
	others: { box: Rect; weight: number }[],
	phone: boolean
): { x: number; y: number } {
	const low = Math.max(EDGE, stage.h - size.h - EDGE);
	// the camera frames the glade above it (`PanZoom`'s `focus`)
	if (phone) return { x: (stage.w - size.w) / 2, y: low };
	const right = Math.max(EDGE, stage.w - size.w - EDGE);
	const clamp = (v: number, hi: number) => Math.min(hi, Math.max(EDGE, v));
	const cx = glade.x + glade.w / 2 - size.w / 2;
	const cy = glade.y + glade.h / 2 - size.h / 2;
	const spots: { x: number; y: number }[] = [];
	for (const slide of [0, -0.25, 0.25, -0.5, 0.5]) {
		const y = clamp(cy + slide * (size.h + glade.h), low);
		const x = clamp(cx + slide * (size.w + glade.w), right);
		spots.push(
			{ x: glade.x + glade.w + GAP, y },
			{ x: glade.x - GAP - size.w, y },
			{ x, y: glade.y - GAP - size.h },
			{ x, y: glade.y + glade.h + GAP }
		);
	}
	const cost = (p: { x: number; y: number }) => {
		const at = { ...p, ...size };
		const hidden = others.reduce((n, o) => n + overlap(at, o.box) * o.weight, 0);
		const far = Math.hypot(p.x - cx, p.y - cy);
		return overlap(at, glade) * 100 + hidden + far * 4;
	};
	return spots
		.map((p) => ({ x: clamp(p.x, right), y: clamp(p.y, low) }))
		.map((p) => ({ p, c: cost(p) }))
		.reduce((a, b) => (b.c < a.c ? b : a)).p;
}
