<!--
	A follower on the board with its feet at (x, y), in its seat's colours, on a ring of that colour
	so it is found at a glance; a herder lies in its field. `scale` grows it when the board is small.
-->
<script lang="ts">
	import { prefs } from '#lib/prefs.svelte.js';
	import SeatMark from '#lib/design/SeatMark.svelte';
	import { followerHref } from './px.js';

	interface Props {
		seat: number;
		x: number;
		y: number;
		lying?: boolean;
		opacity?: number;
		scale?: number;
	}
	let { seat, x, y, lying = false, opacity = 1, scale = 1 }: Props = $props();
	const w = $derived(lying ? 31.875 : 19.375);
	const h = $derived(lying ? 19.375 : 31.875);
	const footY = $derived(lying ? 3 : 2);
	const href = $derived(followerHref(seat, lying));
</script>

<g transform="translate({x} {y}) scale({scale})" {opacity} pointer-events="none">
	<ellipse rx={lying ? 17 : 12} ry={lying ? 7 : 5} class="ring" style:stroke="var(--seat-{seat})" />
	<image {href} x={-w / 2} y={footY - h} width={w} height={h} aria-hidden="true" />
	{#if prefs.seatShapes}
		<g transform="translate(-5 4)" style="color: var(--surface)">
			<SeatMark {seat} size={10} />
		</g>
	{/if}
</g>

<style>
	.ring {
		fill: none;
		stroke-width: 3;
		paint-order: stroke;
		filter: drop-shadow(0 0 1px black) drop-shadow(0 1px 0 black);
	}
</style>
