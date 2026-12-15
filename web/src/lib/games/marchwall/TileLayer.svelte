<!--
	The board's painted tiles, on a layer of their own: their shadows, every ground, the lines
	between tiles and the newest tile's colour, then what stands, north to south (walls and houses
	stand over the lines). It moves with the camera by a CSS transform on the layer itself, so
	while the board pans, zooms or glides the compositor moves the pictures already painted, and
	what animates over the board (spaces, followers, floats) never repaints them. Only tiles in
	view are drawn, so only those ever load their 2x files.
-->
<script lang="ts">
	import type { Placed } from '#lib/engine/marchwall.js';
	import TileArt from './TileArt.svelte';

	interface Props {
		/** The tiles to draw, north first (a tile's height covers the one before it). */
		tiles: Placed[];
		/** The tile placed last and the seat that placed it, outlined in their colour. */
		newest: { tile: Placed; seat: number | null } | null;
		/** The camera as a CSS transform from board units to the screen. */
		transform: string;
		glide: boolean;
		/** The camera is moving: keep the layer composited until it settles, then paint it sharp
		 * at the new zoom. */
		moving: boolean;
		bleed: number;
		/** The tiles (`x,y`) to draw from their 2x files, when zoomed in that far; else null. */
		sharp: Set<string> | null;
	}
	let { tiles, newest, transform, glide, moving, bleed, sharp }: Props = $props();

	/** The lines between tiles, each edge once, so players can count tiles at a glance. */
	const seams = $derived.by(() => {
		const edges = new Set<string>();
		for (const { x, y } of tiles) {
			const X = x * 100,
				Y = y * 100;
			edges.add(`M${X} ${Y}h100`);
			edges.add(`M${X} ${Y}v100`);
			edges.add(`M${X} ${Y + 100}h100`);
			edges.add(`M${X + 100} ${Y}v100`);
		}
		return [...edges].join('');
	});
</script>

<svg class="tiles" class:glide class:moving width="1" height="1" style:transform aria-hidden="true">
	{#each tiles as t (`${t.x},${t.y}`)}
		<rect x={t.x * 100 + 3} y={t.y * 100 + 5} width="100" height="100" class="shadow" />
	{/each}
	{#each tiles as t (`${t.x},${t.y}`)}
		<g transform="translate({t.x * 100} {t.y * 100})">
			<TileArt
				layout={t.tile}
				rot={t.rot}
				layer="ground"
				{bleed}
				hd={!!sharp?.has(`${t.x},${t.y}`)}
			/>
		</g>
	{/each}
	<path d={seams} class="seams" />
	{#if newest}
		<rect
			x={newest.tile.x * 100 + 1}
			y={newest.tile.y * 100 + 1}
			width="98"
			height="98"
			class="newest"
			style="--c: {newest.seat === null ? 'var(--mw-legal)' : `var(--seat-${newest.seat})`}"
		/>
	{/if}
	{#each tiles as t (`${t.x},${t.y}`)}
		<g transform="translate({t.x * 100} {t.y * 100})">
			<TileArt layout={t.tile} rot={t.rot} layer="up" {bleed} hd={!!sharp?.has(`${t.x},${t.y}`)} />
		</g>
	{/each}
</svg>

<style>
	.tiles {
		position: absolute;
		top: 0;
		left: 0;
		overflow: visible;
		transform-origin: 0 0;
		pointer-events: none;
	}
	.moving {
		will-change: transform;
	}
	.glide {
		transition: transform 0.45s ease;
	}
	.shadow {
		fill: black;
		opacity: 0.35;
	}
	.seams {
		fill: none;
		stroke: black;
		stroke-opacity: 0.4;
		stroke-width: 1;
		vector-effect: non-scaling-stroke;
	}
	.newest {
		fill: none;
		stroke: var(--c);
		stroke-width: 3;
		vector-effect: non-scaling-stroke;
		filter: drop-shadow(0 0 2px black);
	}
	@media (prefers-reduced-motion: reduce) {
		.glide {
			transition: none;
		}
	}
</style>
