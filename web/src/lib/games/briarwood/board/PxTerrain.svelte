<!--
	Reshapeable Briarwood SVG + baked-WebP woodland terrain:
	- Parametric vector ground, dappled patches, trackless dirt/gravel footpaths, sunlit glade
	  clearings, 926-style river/lake, and cobblestone building-slot pads (~80 clean polygons, <1ms).
	- Y-sorted pre-baked high-DPI WebP tree/bush/rock sprites (locked 60–120 FPS on pan/zoom).
	Decoration only: glade taps and marks are drawn over it.
-->
<script lang="ts">
	import type { Board } from '../data.js';
	import Piece from './Piece.svelte';
	import { PX_UNIT, pathMid } from './px.js';
	import { buildTerrainScene } from './svgTerrain.js';

	let {
		view,
		board,
		closed = [],
		tunnels = [],
		burrow = false
	}: {
		view: { x: number; y: number; w: number; h: number };
		board: Board;
		/** Paths still closed (the Mountain): rubble lies across them until they open. */
		closed?: [number, number][];
		/** Glades with a tunnel, linked to the Burrow (the glade after the map's). */
		tunnels?: number[];
		burrow?: boolean;
	} = $props();

	/** Rebuilt only when the map id or reshaped glade geometry changes (never on moves/pan/zoom). */
	const scene = $derived(buildTerrainScene(board, burrow));
</script>

<g aria-hidden="true">
	<!-- Infinite biome woodland floor so zooming/panning never reveals bare edges -->
	<rect
		x={view.x - view.w}
		y={view.y - view.h}
		width={view.w * 3}
		height={view.h * 3}
		fill={scene.groundBase}
	/>

	<!-- 1. Dappled woodland ground patches -->
	{#each scene.patches as p, i (i)}
		<polygon points={p.points} fill={p.fill} fill-opacity={p.opacity ?? 1} />
	{/each}

	<!-- 2. Trackless curved dirt/gravel footpaths -->
	{#each scene.paths as p, i (i)}
		<polygon points={p.points} fill={p.fill} fill-opacity={p.opacity ?? 1} />
	{/each}

	<!-- 3. Sunlit organic glade clearings -->
	{#each scene.clearings as c (c.index)}
		<polygon points={c.outer} fill={scene.clearingOuterFill} fill-opacity="0.72" />
		<polygon points={c.mid} fill={scene.clearingMidFill} />
		<polygon points={c.sun} fill={scene.clearingSunFill} fill-opacity="0.74" />
		{#each c.flowers as fl, fi (fi)}
			<circle cx={fl.x} cy={fl.y} r={fl.r} fill={fl.fill} fill-opacity="0.86" />
		{/each}
	{/each}

	<!-- 4. Parametric 926-style river or multi-cove lake -->
	{#each scene.water as w, i (i)}
		<polygon points={w.points} fill={w.fill} fill-opacity={w.opacity ?? 1} />
	{/each}
	{#each scene.lilies as lp, i (i)}
		<ellipse cx={lp.x} cy={lp.y + 1.2} rx={lp.r} ry={lp.r * 0.72} fill="#17423c" fill-opacity="0.45" />
		<ellipse cx={lp.x} cy={lp.y} rx={lp.r} ry={lp.r * 0.72} fill="#4a8a38" />
		<ellipse cx={lp.x - 1} cy={lp.y - 0.8} rx={lp.r * 0.6} ry={lp.r * 0.42} fill="#7db844" />
		{#if lp.bloom}
			<circle cx={lp.x} cy={lp.y - 0.6} r="2.8" fill="#fcfbf2" />
			<circle cx={lp.x} cy={lp.y - 0.6} r="1.2" fill="#f0c438" />
		{/if}
	{/each}

	<!-- 5. Cobblestone building-slot pads (drawn after water, aligned with px-layout.json) -->
	{#each scene.clearings as c (c.index)}
		{#each c.slots as sl, si (si)}
			<ellipse cx={sl.cx} cy={sl.cy + 2.2} rx={sl.rx + 2} ry={sl.ry + 2} fill="#2a3d20" fill-opacity="0.34" />
			<ellipse cx={sl.cx} cy={sl.cy} rx={sl.rx} ry={sl.ry} fill="#9c9386" stroke="#5e554a" stroke-width="2" />
			<ellipse cx={sl.cx - 2} cy={sl.cy - 1.5} rx={sl.rx * 0.72} ry={sl.ry * 0.62} fill="#bfb5a6" fill-opacity="0.85" />
		{/each}
	{/each}

	<!-- 6. Y-sorted pre-baked high-DPI WebP trees, bushes, boulders & mountain crags -->
	{#each scene.stamps as st, i (i)}
		{#if st.flip}
			<g transform="translate({2 * st.cx} 0) scale(-1 1)">
				<image href={st.href} x={st.x} y={st.y} width={st.w} height={st.h} />
			</g>
		{:else}
			<image href={st.href} x={st.x} y={st.y} width={st.w} height={st.h} />
		{/if}
	{/each}

	<!-- 7. Closed Mountain passes: fallen stone & log rubble -->
	{#each closed as [a, b] (`${a}-${b}`)}
		{@const m = pathMid(scene.pathMids, board, a, b)}
		<Piece id="rubble" x={m.x} y={m.y + 8 * PX_UNIT} />
	{/each}

	<!-- 8. Underground Duchy tunnels linking glades to the Burrow -->
	{#if burrow}
		{@const down = board.glades[board.glades.length - 1]}
		{#each tunnels as t (t)}
			<path
				d="M{board.glades[t].x} {board.glades[t].y}L{down.x} {down.y}"
				stroke="black"
				stroke-opacity="0.55"
				stroke-width={6 * PX_UNIT}
				stroke-linecap="round"
				stroke-dasharray="{2 * PX_UNIT} {10 * PX_UNIT}"
			/>
		{/each}
	{/if}
</g>
