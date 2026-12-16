<!--
	Dice thrown into a beat card: the `dice` effect, one die per roll in its side's seat colour,
	the first in from the left and the next from the right, landing side by side. The numbers
	follow as text under the dice, so the roll never rests on the art. Each die clacks as it strikes
	the table (`dice-cues.ts`). Under reduced motion the dice show already landed, and one roll
	sounds instead.
-->
<script lang="ts">
	import {
		clearFrame,
		composite,
		createFrame,
		createFx,
		type Fx
	} from './vendor/pixelfx/core/index.js';
	import { sfx } from '../audio/browser.svelte.js';
	import { diceCues } from './dice-cues.js';
	import { FX, seedOf } from './fx.js';
	import { loadFx } from './load.js';
	import { MATERIALS, seatRamp, tokenRamp } from './palettes.js';

	let {
		dice,
		faces = 'd6',
		still = false,
		px = 2,
		seed = 1,
		sound = true
	}: {
		/** Each die in its seat's colour, or a colour token's (`--die-red`), else earth. */
		dice: { value: number; seat: number | null; token?: string; pip?: readonly string[] }[];
		faces?: 'd6' | 'root';
		still?: boolean;
		/** CSS pixels per art pixel. */
		px?: number;
		seed?: number;
		/** Clack as the dice land (off where something else sounds the roll). */
		sound?: boolean;
	} = $props();

	/** Art pixels between two dice at rest, and the strip they land in. */
	const GAP = 34;
	const H = 60;
	const GROUND = 54;
	const W = $derived(GAP * (dice.length - 1) + 64);

	let canvas = $state<HTMLCanvasElement | null>(null);

	$effect(() => {
		const c = canvas;
		if (!c) return;
		let raf = 0;
		let gone = false;
		const ctx = c.getContext('2d')!;
		if (sound) void sfx().load('fx');
		void loadFx('dice').then((mod) => {
			if (gone) return;
			const [w, h] = mod.meta.size;
			const [ox, oy] = mod.meta.origin;
			const rolls = dice.map((d, i) => {
				const fx: Fx = createFx(mod, {
					...FX.dice.opts,
					palette: d.token
						? tokenRamp(d.token)
						: d.seat == null
							? MATERIALS.earth
							: seatRamp(d.seat),
					...(d.pip ? { pip: d.pip } : {}),
					value: d.value,
					faces,
					// mirrored about its origin, so a flipped die's origin sits as far from the right edge
					x: i % 2 ? w - ox : ox,
					y: oy,
					flip: i % 2 === 1,
					seed: seedOf(seed, i)
				});
				const off = document.createElement('canvas');
				[off.width, off.height] = [w, h];
				// where its origin lands in the strip; a flipped die's frame is mirrored about its origin
				const at = 32 + i * GAP;
				const left = i % 2 ? at - (w - ox) : at - ox;
				const offCtx = off.getContext('2d')!;
				return { fx, frame: createFrame(w, h), img: new ImageData(w, h), offCtx, off, left };
			});
			const paint = () => {
				ctx.clearRect(0, 0, c.width, c.height);
				for (const r of rolls) {
					clearFrame(r.frame);
					r.fx.draw(r.frame);
					composite(r.frame, r.img.data, null);
					r.offCtx.putImageData(r.img, 0, 0);
					ctx.drawImage(r.off, r.left, GROUND - oy);
				}
			};
			const end = mod.meta.duration;
			if (sound) sfx().playAll(still ? [{ id: 'dice.roll' }] : diceCues(rolls.length));
			if (still) {
				for (const r of rolls) for (let t = 0; t < end; t += 1 / 60) r.fx.update(1 / 60);
				return paint();
			}
			let last = performance.now();
			const tick = (now: number) => {
				const dt = Math.min(0.05, (now - last) / 1000);
				last = now;
				// hold the last frame: a landed die stays on the card
				const running = rolls.some((r) => r.fx.t < end - 1e-3);
				if (running) for (const r of rolls) if (r.fx.t < end - 1e-3) r.fx.update(dt);
				paint();
				if (running) raf = requestAnimationFrame(tick);
			};
			raf = requestAnimationFrame(tick);
		});
		return () => {
			gone = true;
			cancelAnimationFrame(raf);
		};
	});
</script>

<div class="roll" style:--px={px}>
	<canvas
		bind:this={canvas}
		width={W}
		height={H}
		style:width="{W * px}px"
		style:height="{H * px}px"
		aria-hidden="true"
	></canvas>
	<p class="values" style:width="{W * px}px">
		{#each dice as d, i (i)}
			<span class="tabular-nums" style:left="{(32 + i * GAP) * px}px">{d.value}</span>
		{/each}
	</p>
</div>

<style>
	.roll {
		display: flex;
		flex-direction: column;
		align-items: center;
	}
	canvas {
		image-rendering: pixelated;
	}
	.values {
		position: relative;
		height: 1.5rem;
		margin: 0;
		font-size: 1.125rem;
		font-weight: 700;
	}
	.values span {
		position: absolute;
		transform: translateX(-50%);
	}
</style>
