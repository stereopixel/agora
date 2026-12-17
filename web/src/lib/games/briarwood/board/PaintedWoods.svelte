<!--
	The painted woods of every board: a seamless ground, footpaths and the river as painted ribbons
	(the lake a painted pool), rubble across the Mountain's closed paths, the Duchy's tunnels, a painted clearing at every glade and the scenery between, all placed
	at runtime from the map as the screen shapes it (`woods.ts`), because no picture could be
	baked for every shape. Parts come from the table's art set (`woodsArt.ts`). Decoration only:
	glade taps and marks are drawn over it.
-->
<script lang="ts">
	import { useArt } from '#lib/skins/art.js';
	import type { Board } from '../data.js';
	import Piece from './Piece.svelte';
	import { PX_UNIT, pathMid } from './px.js';
	import { buildWoods } from './woods.js';
	import { CLEARING_PX, paint, SCENERY, TILE_PX, U, type Tile } from './woodsArt.js';
	import { R } from '../board.logic.js';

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

	const art = useArt('briarwood');
	const root = $derived(art());
	const uid = $props.id();
	const woods = $derived(buildWoods(board, burrow));
	const ground: Tile = $derived(
		board.id === 'frost' ? 'ground-winter' : board.id === 'mountain' ? 'ground-mountain' : 'ground'
	);
	const footpath: Tile = $derived(board.id === 'mountain' ? 'path-stone' : 'path');
	/** A tile's side in board units. */
	const side = (t: Tile) => TILE_PX[t] * U;
	const clearing = CLEARING_PX * U;
</script>

<g aria-hidden="true">
	<defs>
		{#each [ground, footpath, 'water'] as const as t (t)}
			<pattern id="{uid}-{t}" patternUnits="userSpaceOnUse" width={side(t)} height={side(t)}>
				<image href={paint.tile(root, t)} width={side(t)} height={side(t)} />
			</pattern>
		{/each}
	</defs>

	<!-- The ground reaches past the view so panning and zooming never show a bare edge -->
	<rect
		x={view.x - view.w}
		y={view.y - view.h}
		width={view.w * 3}
		height={view.h * 3}
		fill="url(#{uid}-{ground})"
	/>

	{#each woods.paths as points, i (i)}
		<polygon
			{points}
			fill="none"
			stroke="var(--bw-path-edge)"
			stroke-opacity="0.22"
			stroke-width={R * 0.07}
			stroke-linejoin="round"
		/>
		<polygon {points} fill="url(#{uid}-{footpath})" />
	{/each}

	{#if woods.river}
		<polygon
			points={woods.river}
			fill="none"
			stroke="var(--bw-water-edge)"
			stroke-opacity="0.3"
			stroke-width={R * 0.08}
			stroke-linejoin="round"
		/>
		<polygon points={woods.river} fill="url(#{uid}-water)" />
	{/if}

	{#if woods.lake}
		<polygon
			points={woods.lake}
			fill="none"
			stroke="var(--bw-water-edge)"
			stroke-opacity="0.35"
			stroke-width={R * 0.1}
			stroke-linejoin="round"
		/>
		<polygon points={woods.lake} fill="url(#{uid}-water)" />
	{/if}

	{#each woods.clearings as c (c.index)}
		<image
			href={paint.clearing(root, c.slots)}
			x={c.x - clearing / 2}
			y={c.y - clearing / 2}
			width={clearing}
			height={clearing}
		/>
	{/each}

	<!-- Scenery, back to front -->
	{#each woods.stamps as s, i (i)}
		{@const m = SCENERY[s.name]}
		{@const k = U * s.scale}
		<g transform="translate({s.x} {s.y}){s.flip ? ' scale(-1 1)' : ''}">
			<image
				href={paint.scenery(root, s.name)}
				x={-m.fx * k}
				y={-m.fy * k}
				width={m.w * k}
				height={m.h * k}
			/>
		</g>
	{/each}

	<!-- Closed Mountain passes: fallen stone and log rubble -->
	{#each closed as [a, b] (`${a}-${b}`)}
		{@const m = pathMid(woods.pathMids, board, a, b)}
		<Piece id="rubble" x={m.x} y={m.y + 8 * PX_UNIT} />
	{/each}

	<!-- The Duchy's tunnels, linking glades to the Burrow -->
	{#if burrow}
		{@const down = board.glades[board.glades.length - 1]}
		{#each tunnels as t (t)}
			<path
				d="M{board.glades[t].x} {board.glades[t].y}L{down.x} {down.y}"
				stroke="var(--bw-tunnel)"
				stroke-opacity="0.55"
				stroke-width={6 * PX_UNIT}
				stroke-linecap="round"
				stroke-dasharray="{2 * PX_UNIT} {10 * PX_UNIT}"
			/>
		{/each}
	{/if}
</g>
