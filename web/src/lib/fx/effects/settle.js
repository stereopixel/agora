// A tile set down on the table: our own effect, in pixelfx's contract (docs/fx.md, "Writing an effect").
// A puff of dust squeezed out from under it, low and quick, all round its edges: small soft balls that
// slide out a few pixels, swell a little and go, lit from the upper left like the board's art. It stays
// within a few pixels of the tile, so it says "here" without covering the board.
import { Rng, fit, clamp, ease, WHITE } from '../vendor/pixelfx/core/index.js';

export const meta = {
	name: 'Settle',
	desc: 'A square tile set down: a low ring of dust puffs squeezed out along its four edges, gone in half a second.',
	tags: ['impact', 'tile', 'dust', 'one-shot'],
	size: [200, 200],
	origin: [100, 100],
	duration: 0.75,
	loop: false,
	fps: 30,
	bg: 'ground',
	options: {
		// dust, dark to bright
		palette: ['#6e5a48', '#9a8266', '#c4ae8c', '#e8dcc4'],
		// the tile's side, in pixels
		w: 160,
		seed: 9
	}
};

export function create(o) {
	const C = fit(o.palette, 4),
		R = new Rng(o.seed),
		h = o.w / 2;
	const puffs = [];
	// along each edge, a puff every so often, pushed straight out from under the tile
	for (const [nx, ny] of [
		[0, -1],
		[1, 0],
		[0, 1],
		[-1, 0]
	]) {
		const n = Math.round(o.w / 14);
		for (let i = 0; i < n; i++) {
			const along = -h + ((i + R.range(0.2, 0.8)) / n) * o.w;
			const x = nx ? nx * h : along,
				y = ny ? ny * h : along;
			const sp = R.range(18, 34);
			puffs.push({
				x,
				y,
				vx: nx * sp + R.range(-4, 4),
				vy: ny * sp + R.range(-4, 4),
				r: R.range(2, 3.6),
				life: R.range(0.4, 0.62),
				delay: R.range(0, 0.06)
			});
		}
	}
	let t = 0;
	return {
		update(dt) {
			t += dt;
			for (const b of puffs) {
				if (t < b.delay) continue;
				b.vx -= b.vx * 6 * dt;
				b.vy -= b.vy * 6 * dt;
				b.x += b.vx * dt;
				b.y += b.vy * dt;
			}
		},
		draw(p) {
			for (const layer of [0, 1]) {
				for (const b of puffs) {
					const u = (t - b.delay) / b.life;
					if (u <= 0 || u >= 1) continue;
					// swells fast, then shrinks away
					const r =
						b.r *
						(0.6 + 0.5 * ease.outCubic(clamp(u / 0.3))) *
						(u < 0.55 ? 1 : 1 - ease.inCubic((u - 0.55) / 0.45));
					if (r < 0.6) continue;
					if (layer === 0) p.disc(b.x + r * 0.2, b.y + r * 0.25, r, u < 0.15 ? C[2] : C[1], 0.75);
					else p.disc(b.x - r * 0.25, b.y - r * 0.3, r * 0.55, u < 0.15 ? WHITE : C[3], 0.8);
				}
			}
		}
	};
}
