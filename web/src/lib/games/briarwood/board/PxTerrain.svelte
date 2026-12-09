<!--
	The painted map (M16): the scene with its clearings, paths, river and plaques, on woods that
	repeat out to every edge of the stage, so nothing round it is flat colour. Drawn crisp at the
	board's scale. Decoration only: the glades' taps and marks are drawn over it.
-->
<script lang="ts">
	import type { Board } from '../data.js';
	import Piece from './Piece.svelte';
	import { PX_UNIT, pathMid, type PxMap } from './px.js';

	let {
		map,
		view,
		crisp,
		board,
		closed = [],
		tunnels = [],
		burrow = false
	}: {
		map: PxMap;
		view: { x: number; y: number; w: number; h: number };
		crisp: boolean;
		board: Board;
		/** Paths still closed (the Mountain): rubble lies across them until they open. */
		closed?: [number, number][];
		/** Glades with a tunnel, linked to the Burrow (the glade after the map's). */
		tunnels?: number[];
		burrow?: boolean;
	} = $props();
	const id = $props.id();
	/** The tile lines up with the scene's corner, so the woods carry on across its edges. */
	const size = $derived(map.tile.size);
</script>

<g aria-hidden="true">
	<defs>
		<pattern id="{id}-woods" patternUnits="userSpaceOnUse" x="0" y="0" width={size} height={size}>
			<image href={map.tile.src} width={size} height={size} class={crisp ? 'pixelated' : ''} />
		</pattern>
	</defs>
	<rect
		x={view.x - view.w}
		y={view.y - view.h}
		width={view.w * 3}
		height={view.h * 3}
		fill="url(#{id}-woods)"
	/>
	<!-- a soft shade where the painted woods meet the tiled ones, so the seam reads as depth -->
	<rect
		x={-8 * PX_UNIT}
		y={-8 * PX_UNIT}
		width={map.w + 16 * PX_UNIT}
		height={map.h + 16 * PX_UNIT}
		fill="none"
		stroke="black"
		stroke-opacity="0.18"
		stroke-width={16 * PX_UNIT}
		rx={24 * PX_UNIT}
	/>
	<image href={map.src} x="0" y="0" width={map.w} height={map.h} class={crisp ? 'pixelated' : ''} />
	{#each closed as [a, b] (`${a}-${b}`)}
		<!-- a fall of stones across the closed path -->
		{@const m = pathMid(map, board, a, b)}
		<Piece id="rubble" x={m.x} y={m.y + 8 * PX_UNIT} />
	{/each}
	{#if burrow}
		{@const down = board.glades[board.glades.length - 1]}
		{#each tunnels as t (t)}
			<!-- a tunnel: from its glade down to the Burrow -->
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
