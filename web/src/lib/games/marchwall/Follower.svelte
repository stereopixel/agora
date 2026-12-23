<!--
	A follower on the board with its feet at (x, y), in its seat's colours, on a ring of that colour
	so it is found at a glance. Its figure shows its job (a farmer rests in a field, a monk stands at a
	priory). `scale` grows it when the board is small.
-->
<script lang="ts">
	import { prefs } from '#lib/prefs.svelte.js';
	import SeatMark from '#lib/design/SeatMark.svelte';
	import Avatar from '#lib/design/Avatar.svelte';
	import { seatVar } from '#lib/design/table/seats.js';
	import type { FeatureKind } from '#lib/engine/marchwall.js';
	import { followerHref } from './px.js';
	import { useArt } from '#lib/skins/art.js';

	interface Props {
		seat: number;
		x: number;
		y: number;
		/** What it stands on. */
		job?: FeatureKind;
		opacity?: number;
		scale?: number;
		/** Just arrived: it hops down onto its spot. */
		landing?: boolean;
		/** On the feature being scored: it stands up to be counted. */
		called?: boolean;
		/** Your picture (`Avatar` code), on yours alone, so your colour is never in doubt. */
		badge?: string | null;
	}
	let {
		seat,
		x,
		y,
		job = 'road',
		opacity = 1,
		scale = 1,
		landing = false,
		called = false,
		badge
	}: Props = $props();
	// the kit sprite's proportions: a standing figure 544 x 862
	const w = 19.5;
	const h = 30.9;
	const art = useArt('marchwall');
	const href = $derived(followerHref(art(), seat, job));
	/** On the ground, wider than tall: its ring and your badge follow. */
	const lying = $derived(job === 'field');
	// the farmer is painted lying down, on a wider base
	const box = $derived(lying ? { w: 31, h: 24, foot: 5 } : { w, h, foot: 2 });
</script>

<g transform="translate({x} {y}) scale({scale})" {opacity} pointer-events="none">
	<!-- a dark edge round the ring, drawn as a wider ring under it: no filter to repaint -->
	<ellipse rx={lying ? 17 : 12} ry={lying ? 7 : 5} class="edge" />
	<ellipse rx={lying ? 17 : 12} ry={lying ? 7 : 5} class="halo" style:stroke={seatVar(seat)} />
	<g class:landing class:called>
		<image
			{href}
			x={-box.w / 2}
			y={box.foot - box.h}
			width={box.w}
			height={box.h}
			preserveAspectRatio="xMidYMax meet"
			aria-hidden="true"
		/>
	</g>
	{#if badge !== undefined}
		<g data-mine transform="translate({lying ? 13 : 9} {lying ? -9 : -4})">
			<circle r="6.4" fill="var(--surface)" stroke={seatVar(seat)} stroke-width="1.6" />
			<g transform="translate(-5 -5)"><Avatar code={badge} name="You" size={10} /></g>
		</g>
	{/if}
	{#if prefs.seatShapes}
		<g transform="translate(-5 4)" style="color: var(--surface)">
			<SeatMark {seat} size={10} />
		</g>
	{/if}
</g>

<style>
	.halo,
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
	.landing,
	.called {
		transform-box: fill-box;
		transform-origin: 50% 100%;
	}
	.landing {
		animation: hop 0.45s cubic-bezier(0.3, 0, 0.5, 1);
	}
	.called {
		animation: called 0.5s ease-in-out 2;
	}
	@keyframes hop {
		from {
			transform: translateY(-22px) scale(1.25);
		}
		65% {
			transform: scale(1.12, 0.86);
		}
	}
	@keyframes called {
		50% {
			transform: translateY(-7px) scale(1.15);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.landing,
		.called {
			animation: none;
		}
	}
</style>
