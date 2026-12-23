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
	import { buildWoods, PATH_HW } from './woods.js';
	import { CLEARING_PX, paint, SCENERY, TILE_PX, U, type Tile } from './woodsArt.js';
	import { ptsStr } from '#lib/games/svg.js';
	import { R } from '../board.logic.js';

	let {
		view,
		area,
		board,
		closed = [],
		tunnels = [],
		burrow = false
	}: {
		view: { x: number; y: number; w: number; h: number };
		/** The part to plant: what the screen shows before any zoom, so zooming replants nothing. */
		area: { x: number; y: number; w: number; h: number };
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
	const woods = $derived(buildWoods(board, burrow, area));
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

	<!-- Water first: footpaths cross it on bridges -->
	{#each [woods.river, woods.lake] as points, i (i)}
		{#if points}
			<polygon {points} class="bank" stroke-width={R * 0.3} />
			<polygon {points} class="shore" stroke-width={R * 0.12} />
			<polygon {points} fill="url(#{uid}-water)" />
			<polygon {points} class="shallows" stroke-width={R * 0.07} />
		{/if}
	{/each}

	<!-- All the worn verges, then all the paths, so junctions join without a seam -->
	{#each woods.paths as points, i (i)}
		<polygon {points} class="verge" stroke-width={R * 0.2} />
	{/each}
	{#each woods.paths as points, i (i)}
		<polygon {points} class="edge" stroke-width={R * 0.05} />
	{/each}
	{#each woods.paths as points, i (i)}
		<polygon {points} fill="url(#{uid}-{footpath})" />
	{/each}
	{#each woods.lines as line, i (i)}
		<polyline points={ptsStr(line)} class="trodden" stroke-width={PATH_HW * 0.8} />
	{/each}

	{#each woods.bridges as b, i (i)}
		{@const wide = PATH_HW * 2.5}
		{@const planks = Math.round(b.length / 13)}
		<g transform="translate({b.x} {b.y}) rotate({(b.angle * 180) / Math.PI})">
			<rect
				x={-b.length / 2}
				y={-wide / 2 + 6}
				width={b.length}
				height={wide}
				class="bridge-shade"
			/>
			{#each { length: planks } as _, k (k)}
				<rect
					x={-b.length / 2 + (k * b.length) / planks}
					y={-wide / 2 + (k % 3) - 1}
					width={b.length / planks - 1.5}
					height={wide}
					rx="1.5"
					class="plank"
					class:pale={k % 2 === 1}
				/>
			{/each}
			{#each [-1, 1] as side (side)}
				<rect
					x={-b.length / 2 - 5}
					y={side * (wide / 2 - 2) - 3}
					width={b.length + 10}
					height="6"
					rx="3"
					class="rail"
				/>
			{/each}
		</g>
	{/each}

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
		<Piece id="rubble" x={m.x} y={m.y + 8 * PX_UNIT} seat={null} />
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

<style>
	.bank,
	.shore,
	.shallows,
	.verge,
	.edge,
	.trodden {
		fill: none;
		stroke-linejoin: round;
		stroke-linecap: round;
	}
	.bank {
		stroke: var(--bw-bank);
		stroke-opacity: 0.5;
	}
	.shore {
		stroke: var(--bw-water-edge);
		stroke-opacity: 0.45;
	}
	.shallows {
		stroke: var(--bw-foam);
		stroke-opacity: 0.28;
	}
	.verge {
		stroke: var(--bw-path-edge);
		stroke-opacity: 0.13;
	}
	.edge {
		stroke: var(--bw-path-edge);
		stroke-opacity: 0.4;
	}
	.trodden {
		stroke: var(--bw-foam);
		stroke-opacity: 0.13;
	}
	.bridge-shade {
		fill: var(--bw-water-edge);
		fill-opacity: 0.4;
	}
	.plank {
		fill: var(--bw-timber);
		stroke: var(--bw-path-edge);
		stroke-opacity: 0.5;
	}
	.plank.pale {
		fill: color-mix(in oklab, var(--bw-timber) 82%, var(--bw-foam));
	}
	.rail {
		fill: color-mix(in oklab, var(--bw-timber) 70%, var(--bw-path-edge));
	}
</style>
