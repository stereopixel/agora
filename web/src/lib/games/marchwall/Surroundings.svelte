<!--
	The countryside nobody has mapped yet: rust-leaved plants and boulders under a mist, running to
	every edge and moving with the board, cleared a little round the tiles already laid.
-->
<script lang="ts">
	import type { Placed } from '#lib/engine/marchwall.js';
	import type { Rect } from './camera.js';
	import { ART } from './art.js';
	import { PLANTS, ROCKS } from './props.js';

	interface Props {
		/** The part of the board in view, in board units. */
		view: Rect;
		board: Placed[];
	}
	let { view, board }: Props = $props();
	const id = $props.id();

	/** Fixed pseudo-random placing over a patch that repeats, nearest the top first so the ones
	 * below cover them, as on the tiles. */
	const PATCH = 640;
	const ITEMS = Array.from({ length: 64 }, (_, i) => {
		const r = (n: number) => {
			const v = Math.sin(i * 91.7 + n * 47.3) * 43758.5453;
			return v - Math.floor(v);
		};
		const plant = r(4) > 0.3;
		const set = plant ? PLANTS : ROCKS;
		return {
			x: 40 + r(1) * (PATCH - 80),
			y: 90 + r(2) * (PATCH - 130),
			w: (plant ? 26 : 22) + r(3) * 10,
			id: set[Math.floor(r(5) * set.length)]
		};
	}).sort((p, q) => p.y - q.y);
</script>

<defs>
	<pattern id="wild-{id}" width={PATCH} height={PATCH} patternUnits="userSpaceOnUse">
		{#each ITEMS as c, i (i)}
			{@const art = ART.get(c.id)}
			{#if art}
				<!-- seen from the south like the tiles: the ground square (c.w wide) sits at the bottom -->
				{@const h = (c.w * (art.frame ?? 1)) / (art.ground ?? 1)}
				<image
					href="{ART.src(c.id)}@{Math.max(...art.sizes)}.webp"
					x={c.x - c.w / 2}
					y={c.y + c.w / 2 - h}
					width={c.w}
					height={h}
					preserveAspectRatio="none"
				/>
			{/if}
		{/each}
	</pattern>
	<radialGradient id="clear-{id}">
		<stop offset="35%" stop-color="var(--mw-meadow-2)" stop-opacity="0.85" />
		<stop offset="100%" stop-color="var(--mw-meadow-2)" stop-opacity="0" />
	</radialGradient>
</defs>

<g aria-hidden="true" pointer-events="none">
	<rect x={view.x} y={view.y} width={view.w} height={view.h} fill="url(#wild-{id})" />
	<rect x={view.x} y={view.y} width={view.w} height={view.h} fill="var(--mw-mist)" />
	{#each board as p (`${p.x},${p.y}`)}
		<circle cx={p.x * 100 + 50} cy={p.y * 100 + 50} r="170" fill="url(#clear-{id})" />
	{/each}
</g>
