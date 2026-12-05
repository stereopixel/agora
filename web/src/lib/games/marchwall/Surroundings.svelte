<!--
	The countryside nobody has mapped yet: woods and rough grass under a mist, running to every
	edge and moving with the board, cleared a little round the tiles already laid.
-->
<script lang="ts">
	import type { Placed } from '#lib/engine/marchwall.js';
	import type { Rect } from './camera.js';

	interface Props {
		/** The part of the board in view, in board units. */
		view: Rect;
		board: Placed[];
	}
	let { view, board }: Props = $props();
	const id = $props.id();

	/** Fixed pseudo-random clumps over a patch that repeats. */
	const PATCH = 640;
	const CLUMPS = Array.from({ length: 80 }, (_, i) => {
		const r = (n: number) => {
			const v = Math.sin(i * 91.7 + n * 47.3) * 43758.5453;
			return v - Math.floor(v);
		};
		return {
			x: 30 + r(1) * (PATCH - 60),
			y: 30 + r(2) * (PATCH - 60),
			s: 4 + r(3) * 8,
			wood: r(4) > 0.4
		};
	});
</script>

<defs>
	<pattern id="wild-{id}" width={PATCH} height={PATCH} patternUnits="userSpaceOnUse">
		{#each CLUMPS as c, i (i)}
			{#if c.wood}
				<g fill="var(--mw-wild-wood)">
					<circle cx={c.x} cy={c.y} r={c.s} />
					<circle cx={c.x + c.s} cy={c.y + c.s * 0.4} r={c.s * 0.75} />
					<circle cx={c.x - c.s * 0.7} cy={c.y + c.s * 0.7} r={c.s * 0.6} />
				</g>
				<circle
					cx={c.x - c.s * 0.25}
					cy={c.y - c.s * 0.3}
					r={c.s * 0.5}
					fill="var(--mw-wild-leaf)"
				/>
			{:else}
				<ellipse
					cx={c.x}
					cy={c.y}
					rx={c.s * 2.4}
					ry={c.s}
					fill="var(--mw-wild-leaf)"
					opacity="0.35"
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
