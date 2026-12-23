/**
 * Solid dice drawn on a canvas, for a throw over the board (`ThrownDice`). A die is a cube with
 * rounded edges (a smaller cube swept by a ball), seen from above at a slant without perspective,
 * so each part has an exact flat shape: a ball at every corner, a rounded strip along every edge,
 * a flat side with its pips. All are shaded by one light, so the edges run smoothly from one side
 * to the next, and only the outline is inked. The number rolled is the side facing up.
 */
export type Vec = [number, number, number];
/** Three rows. */
export type Mat3 = [Vec, Vec, Vec];
export type Rgb = [number, number, number];

const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const add = (a: Vec, b: Vec, k = 1): Vec => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const unit = (a: Vec): Vec => {
	const l = Math.hypot(...a) || 1;
	return [a[0] / l, a[1] / l, a[2] / l];
};
export const apply = (m: Mat3, v: Vec): Vec => [dot(m[0], v), dot(m[1], v), dot(m[2], v)];
export const mul = (a: Mat3, b: Mat3): Mat3 => {
	const col = (i: number): Vec => [b[0][i], b[1][i], b[2][i]];
	return a.map((r) => [dot(r, col(0)), dot(r, col(1)), dot(r, col(2))]) as Mat3;
};
/** A turn of `angle` about `axis` (x right, y up, z toward you). */
export function turn(axis: Vec, angle: number): Mat3 {
	const [x, y, z] = unit(axis);
	const c = Math.cos(angle);
	const s = Math.sin(angle);
	const t = 1 - c;
	return [
		[t * x * x + c, t * x * y - s * z, t * x * z + s * y],
		[t * x * y + s * z, t * y * y + c, t * y * z - s * x],
		[t * x * z - s * y, t * y * z + s * x, t * z * z + c]
	];
}

/** How far above the table the eye is: high, so the top is the side you read. */
const RISE = (58 * Math.PI) / 180;
const SIN = Math.sin(RISE);
const COS = Math.cos(RISE);
/** Toward the eye. */
const EYE: Vec = [0, SIN, COS];
const LIGHT = unit([-0.45, 1, 0.35]);
/** A point of the scene on the screen (y down). */
const flat = (v: Vec): [number, number] => [v[0], v[2] * SIN - v[1] * COS];
/** What a height of 1 is on the screen. */
export const LIFT = COS;

/** The sides: which way each faces, and the two ways across it. The first is the top. */
const SIDES: { n: Vec; u: Vec; v: Vec }[] = [
	{ n: [0, 1, 0], u: [1, 0, 0], v: [0, 0, 1] },
	{ n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, -1] },
	{ n: [0, 0, 1], u: [1, 0, 0], v: [0, -1, 0] },
	{ n: [0, 0, -1], u: [-1, 0, 0], v: [0, -1, 0] },
	{ n: [1, 0, 0], u: [0, 0, -1], v: [0, -1, 0] },
	{ n: [-1, 0, 0], u: [0, 0, 1], v: [0, -1, 0] }
];

/** What is on each side (`SIDES`' order) when `n` is on top: opposite sides add up to 7. */
export function sidesOf(n: number): number[] {
	const [a, b] = [1, 2, 3].filter((v) => v !== n && v !== 7 - n);
	return [n, 7 - n, a, 7 - a, b, 7 - b];
}
/** Which side of a die turned by `m` faces up. */
export const topOf = (m: Mat3): number =>
	SIDES.map((s) => apply(m, s.n)[1]).reduce((best, y, i, all) => (y > all[best] ? i : best), 0);

/** Where the pips sit, in thirds of a side from its middle. */
const PIPS: [number, number][][] = [
	[],
	[[0, 0]],
	[
		[-1, -1],
		[1, 1]
	],
	[
		[-1, -1],
		[0, 0],
		[1, 1]
	],
	[
		[-1, -1],
		[1, -1],
		[-1, 1],
		[1, 1]
	],
	[
		[-1, -1],
		[1, -1],
		[0, 0],
		[-1, 1],
		[1, 1]
	],
	[
		[-1, -1],
		[1, -1],
		[-1, 0],
		[1, 0],
		[-1, 1],
		[1, 1]
	]
];

export interface DieLook {
	colour: Rgb;
	pip: string;
	ink: string;
	/** Each side's number, or its picture. */
	sides: (number | CanvasImageSource | null)[];
}

/** How brightly a surface facing `n` is lit. */
const light = (n: Vec) => 0.5 + 0.56 * Math.max(0, dot(n, LIGHT));
const shade = (c: Rgb, n: Vec): string => {
	const lit = light(n);
	return `rgb(${c.map((x) => Math.round(Math.min(255, x * lit))).join(' ')})`;
};

/** The points round a set of points (the outline of balls is the hull of their circles). */
function hull(points: [number, number][]): [number, number][] {
	const p = points.toSorted((a, b) => a[0] - b[0] || a[1] - b[1]);
	const half = (list: [number, number][]) => {
		const out: [number, number][] = [];
		for (const q of list) {
			while (out.length > 1) {
				const [a, b] = [out.at(-2)!, out.at(-1)!];
				if ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]) > 0) break;
				out.pop();
			}
			out.push(q);
		}
		return out.slice(0, -1);
	};
	return [...half(p), ...half(p.toReversed())];
}

const trace = (ctx: CanvasRenderingContext2D, pts: [number, number][]) => {
	ctx.beginPath();
	pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
	ctx.closePath();
};

const BALL = 96;
const shaded = new WeakMap<DieLook, HTMLCanvasElement>();
/** A lit ball in a die's colour. The light and the eye never move, so one picture does for all. */
function ballOf(look: DieLook): HTMLCanvasElement {
	const had = shaded.get(look);
	if (had) return had;
	const canvas = document.createElement('canvas');
	canvas.width = canvas.height = BALL;
	const ctx = canvas.getContext('2d')!;
	const image = ctx.createImageData(BALL, BALL);
	for (let j = 0; j < BALL; j++)
		for (let i = 0; i < BALL; i++) {
			const x = ((i + 0.5) / BALL) * 2 - 1;
			const y = ((j + 0.5) / BALL) * 2 - 1;
			const far = Math.hypot(x, y);
			if (far > 1) continue;
			const z = Math.sqrt(1 - far * far);
			// from the screen back to the scene: across, up the screen, toward the eye
			const n: Vec = [x, -y * COS + z * SIN, y * SIN + z * COS];
			const lit = light(n);
			look.colour.forEach((c, k) => (image.data[(j * BALL + i) * 4 + k] = c * lit));
			image.data[(j * BALL + i) * 4 + 3] = 255;
		}
	ctx.putImageData(image, 0, 0);
	shaded.set(look, canvas);
	return canvas;
}

/** Draws a die `size` wide, turned by `m`, its middle at the canvas's (x, y). */
export function drawDie(
	ctx: CanvasRenderingContext2D,
	look: DieLook,
	m: Mat3,
	x: number,
	y: number,
	size: number
) {
	const r = size * 0.17;
	const h = size / 2 - r;
	const line = Math.max(1.5, size * 0.028);
	ctx.save();
	ctx.translate(x, y);

	const corners: Vec[] = [];
	for (const a of [-h, h])
		for (const b of [-h, h]) for (const c of [-h, h]) corners.push([a, b, c]);
	const balls = corners.map((c) => apply(m, c));
	// the outline: everything inside it is the die, so no seam can show the board through
	const rim = balls.flatMap((c) => {
		const [cx, cy] = flat(c);
		return Array.from({ length: 28 }, (_, i): [number, number] => {
			const a = (i / 28) * Math.PI * 2;
			return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
		});
	});
	const outline = hull(rim);
	trace(ctx, outline);
	ctx.strokeStyle = look.ink;
	ctx.lineWidth = line * 2;
	ctx.lineJoin = 'round';
	ctx.stroke();
	ctx.fillStyle = shade(look.colour, unit([0.4, -0.2, 0.6]));
	ctx.fill();
	ctx.clip();

	const ball = ballOf(look);
	for (const c of balls) {
		const [cx, cy] = flat(c);
		ctx.drawImage(ball, cx - r, cy - r, r * 2, r * 2);
	}

	const seen = SIDES.map((s, i) => ({ s, i, n: apply(m, s.n) })).filter(
		(f) => dot(f.n, EYE) > 0.001
	);
	const normals = SIDES.map((s) => apply(m, s.n));
	// the edges: strips curving from one side's facing to the next, or round to the outline
	for (const f of seen)
		SIDES.forEach((g, j) => {
			if (Math.abs(dot(f.s.n, g.n)) > 0.5) return;
			const to = normals[j];
			const front = dot(to, EYE) > 0.001;
			if (front && j < f.i) return; // drawn from the other side
			const end = front
				? to
				: unit(add([0, 0, 0].map((_, k) => f.n[k] * -dot(to, EYE)) as Vec, to, dot(f.n, EYE)));
			const along = apply(m, [
				f.s.n[1] * g.n[2] - f.s.n[2] * g.n[1],
				f.s.n[2] * g.n[0] - f.s.n[0] * g.n[2],
				f.s.n[0] * g.n[1] - f.s.n[1] * g.n[0]
			]);
			const mid = add(add([0, 0, 0], f.n, h), to, h);
			const [a, b] = [add(mid, along, h), add(mid, along, -h)];
			// the strip bulges: its outer line runs through the ball between the two facings
			const steps = [0, 0.25, 0.5, 0.75, 1].map((t) =>
				unit(add(add([0, 0, 0], f.n, 1 - t), end, t))
			);
			for (let k = 0; k < 4; k++) {
				const [p, q] = [steps[k], steps[k + 1]];
				const quad = [add(a, p, r), add(b, p, r), add(b, q, r), add(a, q, r)].map(flat);
				const [x0, y0] = flat(add(mid, p, r));
				const [x1, y1] = flat(add(mid, q, r));
				const fill = ctx.createLinearGradient(x0, y0, x1, y1);
				fill.addColorStop(0, shade(look.colour, p));
				fill.addColorStop(1, shade(look.colour, q));
				ctx.fillStyle = fill;
				ctx.strokeStyle = fill;
				ctx.lineWidth = 0.8;
				trace(ctx, quad);
				ctx.fill();
				ctx.stroke();
			}
		});

	// the flat sides and what is on them
	for (const f of seen) {
		const [u, v] = [flat(apply(m, f.s.u)), flat(apply(m, f.s.v))];
		const [cx, cy] = flat(add([0, 0, 0], f.n, size / 2));
		ctx.save();
		ctx.transform(u[0], u[1], v[0], v[1], cx, cy);
		ctx.fillStyle = shade(look.colour, f.n);
		ctx.fillRect(-h - 0.4, -h - 0.4, h * 2 + 0.8, h * 2 + 0.8);
		const on = look.sides[f.i];
		if (typeof on === 'number') {
			ctx.fillStyle = look.pip;
			for (const [px, py] of PIPS[on]) {
				ctx.beginPath();
				ctx.arc(px * size * 0.25, py * size * 0.25, size * 0.092, 0, Math.PI * 2);
				ctx.fill();
			}
		} else if (on) {
			const w = size * 0.8;
			ctx.drawImage(on, -w / 2, -w / 2, w, w);
		}
		ctx.restore();
	}
	ctx.restore();
}

/** The die's shadow on the table under it: smaller and fainter the higher it is. */
export function drawShadow(
	ctx: CanvasRenderingContext2D,
	x: number,
	y: number,
	size: number,
	height: number,
	ink: string
) {
	const k = 1 / (1 + height * 0.5);
	ctx.save();
	ctx.globalAlpha = 0.42 * k;
	ctx.fillStyle = ink;
	ctx.beginPath();
	ctx.ellipse(
		x + size * (0.12 + height * 0.25),
		y + size * (0.3 + height * 0.08),
		size * 0.68 * (1 + height * 0.12),
		size * 0.5 * (1 + height * 0.12),
		0,
		0,
		Math.PI * 2
	);
	ctx.fill();
	ctx.restore();
}
