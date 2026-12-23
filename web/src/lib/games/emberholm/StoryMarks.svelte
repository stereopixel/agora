<!--
	What the story marks on the island, in the board's own units so it stays put as the board pans
	and zooms: while a player is paid, the hexes that pay them filled and edged in their colour
	(`pay`); pieces falling into place (`land`); and a city the fleet burns (`burn`).
-->
<script lang="ts">
	import { seatVar } from '#lib/design/table/seats.js';
	import type { Geometry } from './Board.types.js';
	import PieceDrop from './PieceDrop.svelte';
	import type { Scene } from './story.js';

	let { geo, scene, pace }: { geo: Geometry; scene: Scene | null; pace: number } = $props();
	const EMBERS = [-0.2, 0.14, 0.02, -0.09, 0.22];
</script>

<g class="marks" aria-hidden="true">
	{#if scene?.kind === 'pay'}
		{#each scene.hexes as h (h)}
			<polygon points={geo.poly(h, 0.95)} class="edge ink" />
			<polygon points={geo.poly(h, 0.95)} class="edge paid" style:--c={seatVar(scene.seat)} />
		{/each}
	{:else if scene?.kind === 'land'}
		{#each scene.drops as d (d)}<PieceDrop {geo} drop={d} seat={scene.seat} {pace} />{/each}
	{:else if scene?.kind === 'burn'}
		{@const p = geo.map.corners[scene.corner]}
		<g transform="translate({p.x} {p.y - 0.1})">
			<circle r="0.44" class="fire" />
			<circle r="0.42" class="edge burn" />
			{#each EMBERS as x, i (i)}
				<circle cx={x} r="0.05" class="ember" style:animation-delay="{i * 0.22}s" />
			{/each}
		</g>
	{/if}
</g>

<style>
	.marks {
		pointer-events: none;
	}
	.edge {
		fill: none;
		stroke-width: 0.06;
		stroke-linejoin: round;
		animation: beat 0.7s ease-in-out infinite alternate;
	}
	.ink {
		stroke: var(--shadow-ink);
		stroke-width: 0.1;
		stroke-opacity: 0.8;
		animation: none;
	}
	.paid {
		fill: color-mix(in srgb, var(--c) 26%, transparent);
		stroke: var(--c);
		stroke-width: 0.09;
	}
	.burn {
		stroke: var(--ash-danger);
	}
	.fire {
		fill: color-mix(in srgb, var(--ash-danger) 38%, transparent);
	}
	.ember {
		fill: var(--ash-danger);
		opacity: 0;
		animation: ember 1.1s ease-out infinite;
	}
	@keyframes beat {
		from {
			stroke-opacity: 0.7;
		}
		to {
			stroke-opacity: 1;
			stroke-width: 0.075;
		}
	}
	@keyframes ember {
		0% {
			opacity: 1;
			transform: translateY(0);
		}
		100% {
			opacity: 0;
			transform: translateY(-0.8px);
		}
	}
</style>
