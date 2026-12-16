<!--
	One painted hex for a rulebook picture: its terrain, a number token, and pieces on its corners
	and sides, drawn with the board's own parts (`paint.ts`, `Token`). Corners count clockwise from
	the top (0) and side `i` runs from corner `i` to corner `i + 1`. Decorative: the rule's words
	say what it shows.
-->
<script lang="ts">
	import type { Terrain } from '#lib/engine/emberholm.js';
	import { useArt } from '#lib/skins/art.js';
	import { paint, placed, ROAD_SPAN, WIDTH } from './paint.js';
	import Token from './Token.svelte';

	interface Props {
		terrain: Terrain;
		/** Picks the painting, as the board does for the hex with this index. */
		hex?: number;
		token?: number;
		buildings?: { corner: number; seat: number; city?: boolean }[];
		roads?: { side: number; seat: number }[];
		robber?: boolean;
		size?: string;
	}
	let {
		terrain,
		hex = 0,
		token,
		buildings = [],
		roads = [],
		robber,
		size = '7em'
	}: Props = $props();

	const art = useArt('emberholm');
	const SQ3 = Math.sqrt(3);
	const corner = (i: number) => {
		const a = ((-90 + 60 * i) * Math.PI) / 180;
		return { x: Math.cos(a), y: Math.sin(a) };
	};
	const side = (i: number) => {
		const a = corner(i);
		const b = corner(i + 1);
		return {
			x: (a.x + b.x) / 2,
			y: (a.y + b.y) / 2,
			deg: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI
		};
	};
	const ROAD = placed('road', 0, 0, ROAD_SPAN);
	/** Pieces drawn larger than on the board, so they read in a small picture. */
	const BIG = 1.35;
	const big = (id: 'settlement' | 'city' | 'robber', x: number, y: number) =>
		placed(id, x, y, WIDTH[id] * BIG);
</script>

<svg viewBox="-1.12 -1.5 2.24 2.68" style:width={size} aria-hidden="true">
	<image
		href={paint.land(art(), terrain, hex)}
		x={-SQ3 / 2}
		y="-1"
		width={SQ3}
		height="2"
		preserveAspectRatio="none"
	/>
	{#if token}<Token x={0} y={0} n={token} />{/if}
	{#each roads as r (r.side)}
		{@const e = side(r.side)}
		<image
			href={paint.piece(art(), 'road', r.seat)}
			transform="translate({e.x} {e.y}) rotate({e.deg})"
			x={-ROAD_SPAN / 2}
			y={-ROAD.height / 2}
			width={ROAD_SPAN}
			height={ROAD.height}
			preserveAspectRatio="none"
		/>
	{/each}
	{#each buildings as b (b.corner)}
		{@const p = corner(b.corner)}
		{@const id = b.city ? 'city' : 'settlement'}
		<ellipse cx={p.x} cy={p.y + 0.13} rx={(b.city ? 0.24 : 0.19) * BIG} ry="0.08" class="shadow" />
		<image href={paint.piece(art(), id, b.seat)} {...big(id, p.x, p.y + 0.14)} />
	{/each}
	{#if robber}
		<image href={paint.part(art(), 'robber')} {...big('robber', token ? 0.5 : 0, 0.45)} />
	{/if}
</svg>

<style>
	svg {
		display: block;
		height: auto;
		filter: drop-shadow(0 3px 4px rgb(0 0 0 / 0.35));
	}
	.shadow {
		fill: rgb(0 0 0 / 0.35);
	}
</style>
