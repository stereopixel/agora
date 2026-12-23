<!--
	What earned a score, inside the map's `<svg>`: a line drawn from city to city along the trains
	that join them, with a ring on both ends. `ms` 0 shows it whole (looking back after the game).
-->
<script lang="ts">
	import { LAYOUT } from './data.js';
	import { trailPath, type Trail } from './trail.js';

	let { trail, ms = 0, wait = 0 }: { trail: Trail; ms?: number; wait?: number } = $props();
	const d = $derived(trailPath(trail));
	const ends = $derived([trail.cities[0], trail.cities.at(-1)!].map((c) => LAYOUT.cities[c]));
</script>

<g class="trail" style:--ms="{ms}ms" style:--wait="{wait}ms">
	<path {d} pathLength="1" class="case" class:drawn={ms > 0} />
	<path {d} pathLength="1" class="line" class:drawn={ms > 0} />
	{#each ends as p, i (i)}
		<circle cx={p.x} cy={p.y} r="10" class:last={ms > 0 && i === 1} />
	{/each}
</g>

<style>
	.trail {
		pointer-events: none;
	}
	path {
		fill: none;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.case {
		stroke: var(--ml-ink);
		stroke-width: 11;
	}
	.line {
		stroke: var(--ml-gold);
		stroke-width: 6.5;
	}
	.drawn {
		stroke-dasharray: 1 2;
		animation: draw var(--ms) var(--wait) linear backwards;
	}
	circle {
		fill: var(--ml-gold);
		stroke: var(--ml-ink);
		stroke-width: 3;
	}
	/* the end of the line lights as it gets there */
	.last {
		transform-box: fill-box;
		transform-origin: center;
		animation: arrive 320ms calc(var(--wait) + var(--ms)) cubic-bezier(0.3, 0.7, 0.3, 1.6) backwards;
	}
	@keyframes draw {
		from {
			stroke-dashoffset: 1.02;
		}
	}
	@keyframes arrive {
		from {
			transform: scale(0.45);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.drawn,
		.last {
			animation: none;
		}
	}
</style>
