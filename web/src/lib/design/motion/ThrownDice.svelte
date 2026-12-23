<!--
	Dice thrown over the board while the story tells it (docs/motion.md): solid dice (`dice3d.ts`)
	come in from the player who rolled, bounce, roll along the table and stop with their number
	facing up. Each player's total stamps in over their dice, then all of it shrinks into the place
	that keeps the roll (`to`). Inside the board's box with `pointer-events: none`; decoration: the
	bar and the log say the roll.
-->
<script lang="ts" module>
	export interface Thrown {
		/** Each side's number or picture (a URL), the one rolled first. */
		sides: (number | string)[];
		/** Colour tokens (`--die-red`). */
		colour: string;
		pip: string;
	}
	export interface Throw {
		seat: number;
		who: string;
		total: number;
		/** The total is trouble (a seven, hazard): in the alarm colour. */
		hot?: boolean;
		dice: Thrown[];
	}
</script>

<script lang="ts">
	import { seatVar } from '../table/seats.js';
	import { boxOf } from './box.js';
	import { LIFT, drawDie, drawShadow, mul, turn, type DieLook, type Rgb } from './dice3d.js';
	import { leaveTo } from './leave.js';

	interface Props {
		throws: Throw[];
		/** When the last die stops, how long it all shows, and the story's pace. */
		lands: number;
		ms: number;
		pace: number;
		/** What keeps the roll afterwards. */
		to: string[];
	}
	let { throws, lands, ms, pace, to }: Props = $props();

	let landed = $state(false);
	const all = $derived(throws.flatMap((t) => t.dice.map((d) => ({ ...d, seat: t.seat }))));
	/** Each die: how many times it rolls over, how it lies at rest, and how late it stops. */
	const THROWS = [
		{ rolls: 2.25, lie: 0.42, late: 0.88 },
		{ rolls: 2.75, lie: -0.5, late: 1 },
		{ rolls: 2, lie: 0.2, late: 0.94 },
		{ rolls: 2.5, lie: -0.25, late: 0.91 }
	];
	/** How high a die is at `p` of its throw, in die widths: out of the hand, then lower bounces. */
	function height(p: number): number {
		const arcs = [
			[0, 0.34, 1.5],
			[0.34, 0.62, 0.85],
			[0.62, 0.8, 0.3],
			[0.8, 0.9, 0.08]
		];
		const a = arcs.find(([from, to]) => p >= from && p < to);
		if (!a) return 0;
		const q = a[0] === 0 ? 0.5 + (p / a[1]) * 0.5 : (p - a[0]) / (a[1] - a[0]);
		return 4 * q * (1 - q) * a[2];
	}

	function throwDice(canvas: HTMLCanvasElement) {
		const ctx = canvas.getContext('2d')!;
		const over = canvas.parentElement!;
		const spots = [...over.querySelectorAll<HTMLElement>('.die')];
		const dpr = Math.min(2, devicePixelRatio || 1);
		// room round the stage for a throw from any side of the table
		canvas.width = innerWidth * dpr;
		canvas.height = innerHeight * dpr;
		// colours are read on a canvas of their own, so the one that draws stays on the graphics card
		const dot = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
		/** A token as the canvas needs it, whatever colour space it is written in. */
		const rgb = (token: string): Rgb => {
			dot.fillStyle = getComputedStyle(over).getPropertyValue(token).trim() || 'white';
			dot.fillRect(0, 0, 1, 1);
			const [r, g, b] = dot.getImageData(0, 0, 1, 1).data;
			return [r, g, b];
		};
		const css = (token: string) => `rgb(${rgb(token).join(' ')})`;
		const ink = css('--shadow-ink');
		const picture = (src: string) => Object.assign(new Image(), { src });
		const looks = all.map((d): DieLook => ({
			colour: rgb(d.colour),
			pip: css(d.pip),
			ink,
			sides: d.sides.map((x) => (typeof x === 'string' ? picture(x) : x))
		}));
		const start = performance.now();
		let raf = 0;
		const tick = (now: number) => {
			const stage = canvas.getBoundingClientRect();
			// the stage shrinks as it leaves: draw in its own size
			const k = stage.width / innerWidth || 1;
			ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
			ctx.clearRect(0, 0, innerWidth, innerHeight);
			const drawn = looks.map((look, i) => {
				const hand = boxOf(`[data-mat-seat="${all[i].seat}"]`);
				const spot = spots[i].getBoundingClientRect();
				const size = spot.width / k;
				const x1 = (spot.x - stage.x) / k + size / 2;
				const y1 = (spot.y - stage.y) / k + size / 2;
				const t = THROWS[i % THROWS.length];
				const p = Math.min(1, Math.max(0, (now - start) / ((lands / pace) * t.late)));
				const left = (1 - p) ** 2.2;
				const from = hand
					? [hand.x + hand.w / 2 - stage.x, hand.y + hand.h / 2 - stage.y]
					: [x1 - size * 5, y1];
				const [dx, dy] = p < 1 ? [from[0] - x1, from[1] - y1] : [0, 0];
				const h = height(p);
				// it rolls the way it travels: about the line across its path
				const m = mul(
					turn([-dy || 0.001, 0, dx], t.rolls * Math.PI * 2 * left),
					turn([0, 1, 0], t.lie + left * 2.4)
				);
				return { look, m, h, size, x: x1 + dx * left, y: y1 + dy * left };
			});
			for (const d of drawn) drawShadow(ctx, d.x, d.y, d.size, d.h, ink);
			for (const d of drawn.toSorted((a, b) => a.y - b.y))
				drawDie(ctx, d.look, d.m, d.x, d.y - d.h * d.size * LIFT * 1.4, d.size * (1 + d.h * 0.12));
			raf = requestAnimationFrame(tick);
		};
		tick(start);
		return { destroy: () => cancelAnimationFrame(raf) };
	}
	$effect(() => {
		const t = setTimeout(() => (landed = true), lands / pace);
		return () => clearTimeout(t);
	});
</script>

<div class="over" aria-hidden="true">
	<div
		class="roll"
		class:many={all.length > 3}
		use:leaveTo={{ to, at: (ms - 420) / pace, ms: 400 / pace }}
	>
		{#each throws as t (t.seat)}
			<div class="throw" style:--c={seatVar(t.seat)}>
				<span class="said" class:landed>
					<span class="who">{t.who}</span>
					<b class="total" class:hot={t.hot}>{t.total}</b>
				</span>
				<span class="dice">
					{#each t.dice as _, i (i)}<span class="die"></span>{/each}
				</span>
			</div>
		{/each}
		<canvas use:throwDice></canvas>
	</div>
</div>

<style>
	.over {
		position: absolute;
		inset: 0;
		z-index: 20;
		display: grid;
		place-items: center;
		pointer-events: none;
	}
	.roll {
		position: relative;
		--size: clamp(3.4rem, 11vmin, 6rem);
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: calc(var(--size) * 0.7);
	}
	.many {
		--size: clamp(2.6rem, 8vmin, 4.4rem);
	}
	.throw {
		display: grid;
		justify-items: center;
		gap: calc(var(--size) * 0.4);
	}
	.dice {
		display: flex;
		gap: calc(var(--size) * 0.55);
	}
	.die {
		width: var(--size);
		height: var(--size);
	}
	/* as big as the window and centred on the dice, so a throw can come from any player's card */
	canvas {
		position: absolute;
		top: 50%;
		left: 50%;
		width: 100vw;
		height: 100vh;
		max-width: none;
		translate: -50% -50%;
	}
	.said {
		position: relative;
		z-index: 1;
		display: flex;
		align-items: center;
		gap: 0.7rem;
		border: 2px solid var(--shadow-ink);
		border-left: 0.7rem solid var(--c);
		border-radius: 0.6rem;
		background: var(--surface);
		padding: 0.15rem 0.35rem 0.15rem 0.8rem;
		color: var(--ink);
		font-family: var(--font-brand);
		font-weight: 800;
		box-shadow: 4px 4px 0 var(--shadow-ink);
		visibility: hidden;
	}
	.said.landed {
		visibility: visible;
		animation: stamp 0.34s cubic-bezier(0.3, 1.6, 0.5, 1) both;
	}
	.who {
		font-size: 1.15rem;
	}
	.total {
		min-width: 3.4rem;
		border-radius: 0.4rem;
		background: var(--ink);
		padding: 0 0.6rem;
		color: var(--surface);
		font-size: 2.6rem;
		line-height: 1.15;
		text-align: center;
	}
	.total.hot {
		background: var(--accent);
		color: var(--accent-ink);
	}
	@keyframes stamp {
		0% {
			opacity: 0;
			transform: scale(1.7) rotate(-6deg);
		}
	}
</style>
