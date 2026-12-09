// A die thrown onto the table: our own effect, in pixelfx's contract (docs/fx.md, "Writing an effect").
// A lit cube tumbles in on an arc, bounces twice with a squash and a puff of dust each time, and settles
// with the rolled face up. The cube is real 3D (rotated, projected, each face shaded by the light from the
// upper left like the board's art), so every frame in flight shows the faces it would really show.
import {
	Particles,
	Lights,
	P,
	Rng,
	fit,
	sparkle,
	clamp,
	ease,
	WHITE
} from '../vendor/pixelfx/core/index.js';
import { FALL, HOPS, LAND } from './dice-timing.js';

export { TOUCHES } from './dice-timing.js';

export const meta = {
	name: 'Dice roll',
	desc: 'A pixel die tumbles in on a bounce arc, squashes and puffs dust on each landing, and settles on its value with a glint.',
	tags: ['dice', 'roll', 'ui', 'one-shot'],
	size: [112, 96],
	origin: [80, 86],
	// lands at LAND; the rest of the time it sits still showing its face, so a caller can hold the last frame
	duration: 1.25,
	loop: false,
	fps: 30,
	bg: 'ground',
	options: {
		// the body, dark to bright (a seat's colour); pips and dust
		palette: ['#2a1a10', '#6b3a1e', '#a8562a', '#d97a3a', '#f2a566'],
		pip: ['#1c120c', '#fff4dc'],
		dust: ['#6e5a48', '#b8a284', '#e8dcc4'],
		value: 6,
		faces: 'd6', // or 'root' (Briarwood: 0 to 3; 0 is a blank face)
		half: 11, // half the cube's edge in pixels
		seed: 5
	}
};

const SQUASH = 0.07;
const ELEV = 1.12; // how far above the table the camera looks down from (radians)
const YAW = 0.6; // at rest it shows a corner, like a die on a table
const LIGHT = norm([-0.55, 0.75, 0.45]);

/** Where each pip sits on a face, in face units (-0.5..0.5). */
const PIPS = {
	0: [],
	1: [[0, 0]],
	2: [
		[-0.27, -0.27],
		[0.27, 0.27]
	],
	3: [
		[-0.28, -0.28],
		[0, 0],
		[0.28, 0.28]
	],
	4: [
		[-0.27, -0.27],
		[0.27, -0.27],
		[-0.27, 0.27],
		[0.27, 0.27]
	],
	5: [
		[-0.28, -0.28],
		[0.28, -0.28],
		[0, 0],
		[-0.28, 0.28],
		[0.28, 0.28]
	],
	6: [
		[-0.27, -0.3],
		[0.27, -0.3],
		[-0.27, 0],
		[0.27, 0],
		[-0.27, 0.3],
		[0.27, 0.3]
	]
};

// The cube's six faces: outward normal and two in-face axes (u, v), in a y-up world.
const FACES = [
	{ n: [0, 1, 0], u: [1, 0, 0], v: [0, 0, 1] }, // top: the rolled face
	{ n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, -1] },
	{ n: [0, 0, 1], u: [1, 0, 0], v: [0, -1, 0] },
	{ n: [0, 0, -1], u: [-1, 0, 0], v: [0, -1, 0] },
	{ n: [1, 0, 0], u: [0, 0, -1], v: [0, -1, 0] },
	{ n: [-1, 0, 0], u: [0, 0, 1], v: [0, -1, 0] }
];

function norm(a) {
	const l = Math.hypot(...a);
	return a.map((x) => x / l);
}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** What each face shows: the rolled value on top, the rest filled in as a real die would be. */
export function faceValues(value, faces) {
	if (faces === 'root') {
		const others = [0, 1, 2, 3].filter((x) => x !== value);
		return [value, others[0], others[1], others[2], value === 3 ? 2 : 3, value === 0 ? 1 : 0];
	}
	const rest = [1, 2, 3, 4, 5, 6].filter((x) => x !== value && x !== 7 - value);
	return [value, 7 - value, ...rest];
}

/** A rotation (3x3, rows): turns about x, then z, then the upright y. */
function rot(ax, az, ay) {
	const [cx, sx, cz, sz, cy, sy] = [
		Math.cos(ax),
		Math.sin(ax),
		Math.cos(az),
		Math.sin(az),
		Math.cos(ay),
		Math.sin(ay)
	];
	const rzx = [
		[cz, -sz * cx, sz * sx],
		[sz, cz * cx, -cz * sx],
		[0, sx, cx]
	];
	const ry = [
		[cy, 0, sy],
		[0, 1, 0],
		[-sy, 0, cy]
	];
	return ry.map((r) =>
		[0, 1, 2].map((j) => r[0] * rzx[0][j] + r[1] * rzx[1][j] + r[2] * rzx[2][j])
	);
}
const apply = (m, v) => [dot(m[0], v), dot(m[1], v), dot(m[2], v)];
/** The camera tilted down by ELEV: what faces the viewer has z > 0. */
const view = (v) => [
	v[0],
	v[1] * Math.cos(ELEV) - v[2] * Math.sin(ELEV),
	v[1] * Math.sin(ELEV) + v[2] * Math.cos(ELEV)
];

/** The die's state at time t: offset from its resting place, its turn, its squash. */
export function pose(t, spin) {
	const u = clamp(t / LAND);
	const x = -54 * (1 - ease.outCubic(u));
	let y = 0;
	if (t < FALL) y = -60 * (1 - (t / FALL) ** 2);
	else
		for (const [a, b, h] of HOPS)
			if (t >= a && t < b) {
				const s = (t - a) / (b - a);
				y = -h * 4 * s * (1 - s);
			}
	const k = (1 - u) ** 2;
	let squash = 0;
	for (const a of [FALL, HOPS[0][1], HOPS[1][1]])
		if (t >= a && t < a + SQUASH)
			squash = Math.max(squash, (1 - (t - a) / SQUASH) * (a === FALL ? 1 : 0.55));
	return {
		x,
		y,
		ax: spin[0] * k,
		az: spin[1] * k,
		ay: YAW + spin[2] * k,
		squash,
		landed: t >= LAND
	};
}

export function create(o) {
	const R = new Rng(o.seed);
	const C = fit(o.palette, 5);
	const [PIP_INK, PIP_LIT] = fit(o.pip, 2);
	const D = fit(o.dust, 3);
	const S = o.half;
	const values = faceValues(o.value, o.faces);
	// whole quarter turns plus a little, so it tumbles a different way each throw
	const spin = [
		R.sign() * (R.int(3, 5) * Math.PI) + R.range(-0.3, 0.3),
		R.sign() * (R.int(1, 3) * Math.PI) + R.range(-0.4, 0.4),
		R.range(-1.2, 1.2)
	];
	const ps = new Particles({ rng: R, ground: () => 0 });
	const lights = new Lights();
	const touches = [FALL, HOPS[0][1], HOPS[1][1]];
	let t = 0;
	let fired = 0;
	return {
		update(dt) {
			t += dt;
			while (fired < touches.length && t >= touches[fired]) {
				const big = fired === 0;
				const { x } = pose(touches[fired], spin);
				for (let i = 0; i < (big ? 9 : 5); i++) {
					const s = R.sign();
					ps.spawn(
						P.DUST,
						x + s * R.range(2, S),
						-0.5,
						s * R.range(10, big ? 42 : 24),
						-R.range(3, 14),
						R.range(0.35, 0.6),
						D[R.int(0, 2)],
						R.range(1.2, big ? 2.6 : 1.8)
					);
				}
				fired++;
			}
			if (t >= LAND && t - dt < LAND) lights.add(0, -S * 2, 18, C[4], 0.35, 0.35);
			ps.update(dt);
			lights.update(dt);
		},
		draw(p) {
			const { x, y, ax, az, ay, squash } = pose(t, spin);
			const m = rot(ax, az, ay);
			// shadow on the table, smaller and fainter the higher the die
			const lift = clamp(-y / 60);
			p.ellipse(
				x,
				0,
				S * (1.25 - lift * 0.6),
				S * 0.38 * (1 - lift * 0.5),
				C[0],
				0.45 * (1 - lift * 0.7)
			);
			// project the eight corners; squash about the table
			const sx = 1 + squash * 0.22;
			const sy = 1 - squash * 0.28;
			const cy = y - S * 1.05 * sy; // the cube's centre sits above the table
			const proj = (v) => {
				const w = view(apply(m, v));
				return [x + w[0] * S * sx, cy - w[1] * S * sy, w[2]];
			};
			const shown = [];
			FACES.forEach((f, i) => {
				const n = view(apply(m, f.n));
				if (n[2] <= 0.02) return;
				const c = f.n.map((q) => q);
				const corner = (a, b) =>
					proj([
						c[0] + f.u[0] * a + f.v[0] * b,
						c[1] + f.u[1] * a + f.v[1] * b,
						c[2] + f.u[2] * a + f.v[2] * b
					]);
				const lit = dot(apply(m, f.n), LIGHT);
				shown.push({ i, f, n, corner, lit });
			});
			shown.sort((a, b) => a.n[2] - b.n[2]);
			// the silhouette in the darkest step, then each face inset a little: a bevelled, rounded-looking cube
			for (const s of shown)
				p.poly([s.corner(-1, -1), s.corner(1, -1), s.corner(1, 1), s.corner(-1, 1)], C[0]);
			for (const s of shown) {
				const shade = clamp(Math.round(1 + s.lit * 2.6 + s.n[2] * 0.6), 1, 4);
				const e = 0.8;
				p.poly(
					[
						s.corner(-0.94, -0.94),
						s.corner(0.94, -0.94),
						s.corner(0.94, 0.94),
						s.corner(-0.94, 0.94)
					],
					C[Math.max(1, shade - 1)]
				);
				p.poly([s.corner(-e, -e), s.corner(e, -e), s.corner(e, e), s.corner(-e, e)], C[shade]);
				// a highlight along the face's lit edge
				if (s.lit > 0.25) p.polyline([s.corner(-e, -e), s.corner(e, -e)], C[4], 0.6);
				const val = values[s.i];
				// the face toward the camera reads; the sides keep quiet pips, so the value is never in doubt
				const front = s.n[2] > 0.72;
				const r = Math.max(1, S * (front ? 0.17 : 0.13) * Math.sqrt(s.n[2]));
				// a 0 (Briarwood) is an engraved ring, so a blank face still reads as a face
				if (s.n[2] > 0.3 && val === 0 && front) {
					const [px, py] = s.corner(0, 0);
					p.ring(px, py, S * 0.3, 1.2, PIP_INK, 1);
				}
				if (s.n[2] > 0.3)
					for (const [a, b] of PIPS[val] ?? []) {
						const [px, py] = s.corner(a * 2, b * 2);
						if (front) {
							p.disc(px, py, r + 0.7, PIP_INK, 1);
							p.disc(px, py - 0.4, r, PIP_LIT, 1);
						} else p.disc(px, py, r, C[Math.max(0, shade - 3)], 1);
					}
			}
			ps.draw(p);
			lights.draw(p);
			// a glint on the top corner as it comes to rest
			const g = t - LAND;
			if (g > 0 && g < 0.28)
				sparkle(
					p,
					x + S * 0.9,
					cy - S * 1.1,
					4 * ease.outBack(Math.min(1, g / 0.06)) * (1 - g / 0.28),
					WHITE,
					C[4],
					0.5
				);
		}
	};
}
