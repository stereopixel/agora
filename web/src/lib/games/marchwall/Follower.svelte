<!--
	A follower on the board with its feet at (x, y), in its seat's colours, on a ring of that colour
	so it is found at a glance; a herder is the same figure laid on its side in its field. `scale` grows it when the board is small.
-->
<script lang="ts">
	import { prefs } from '#lib/prefs.svelte.js';
	import SeatMark from '#lib/design/SeatMark.svelte';
	import { followerHref } from './px.js';
	import { useArt } from '#lib/skins/art.js';

	interface Props {
		seat: number;
		x: number;
		y: number;
		lying?: boolean;
		opacity?: number;
		scale?: number;
	}
	let { seat, x, y, lying = false, opacity = 1, scale = 1 }: Props = $props();
	// the kit sprite's proportions: a standing figure 544 x 862; a herder is it turned on its side
	const w = 19.5;
	const h = 30.9;
	const art = useArt('marchwall');
	const href = $derived(followerHref(art(), seat));
</script>

<g transform="translate({x} {y}) scale({scale})" {opacity} pointer-events="none">
	<!-- a dark edge round the ring, drawn as a wider ring under it: no filter to repaint -->
	<ellipse rx={lying ? 17 : 12} ry={lying ? 7 : 5} class="edge" />
	<ellipse rx={lying ? 17 : 12} ry={lying ? 7 : 5} class="ring" style:stroke="var(--seat-{seat})" />
	{#if lying}
		<!-- on its side, head to the left, its back on the ground -->
		<image
			{href}
			x={-w / 2}
			y={-h / 2}
			width={w}
			height={h}
			transform="translate(0 {-w / 2 + 2}) rotate(-90)"
			aria-hidden="true"
		/>
	{:else}
		<image {href} x={-w / 2} y={2 - h} width={w} height={h} aria-hidden="true" />
	{/if}
	{#if prefs.seatShapes}
		<g transform="translate(-5 4)" style="color: var(--surface)">
			<SeatMark {seat} size={10} />
		</g>
	{/if}
</g>

<style>
	.ring,
	.edge {
		fill: none;
		stroke-width: 3;
	}
	.edge {
		stroke: black;
		stroke-opacity: 0.8;
		stroke-width: 5;
		transform: translateY(0.5px);
	}
</style>
