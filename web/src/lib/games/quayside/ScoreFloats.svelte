<!--
	A player's year paying, inside `Board.svelte`'s `<svg>`: all their businesses are outlined from
	the start, then each pays in its turn (`payout.ts`), its outline flaring as its own plaque pops up
	on its lots. The plaques stay to the end of the step, none over another (`plaques.ts`).
-->
<script lang="ts">
	import { paced } from '#lib/design/motion/paced.svelte.js';
	import { seatVar } from '#lib/design/table/seats.js';
	import type { PayRun } from './payout.js';
	import { plaquesFor } from './plaques.js';
	import { lotPerimeter } from './px.js';

	interface Props {
		run: PayRun;
		/** Each lot's raised top-left in board units. */
		lotAt: readonly { x: number; y: number }[];
		/** Lookup from `quarter:x:y` to lot index, for drawing the business perimeter. */
		cellIndex: ReadonlyMap<string, number>;
		/** Screen pixels per lot once the camera rests. */
		zoom: number;
	}
	let { run, lotAt, cellIndex, zoom }: Props = $props();

	const colour = $derived(seatVar(run.owner, 'tag'));
	const ink = $derived(seatVar(run.owner, 'on'));
	const plaques = $derived(plaquesFor(run.pays, lotAt, zoom));
</script>

<g class="pointer-events-none" aria-hidden="true" {@attach paced}>
	{#each run.pays as p (p.lots[0])}
		{@const d = lotPerimeter(p.lots, lotAt, cellIndex)}
		<path class="rim" {d} stroke="var(--qs-glow)" stroke-width="0.07" />
		<path
			class="flare"
			{d}
			stroke="color-mix(in srgb, {colour} 55%, var(--qs-glow))"
			stroke-width="0.2"
			style:animation-delay="{p.at}ms"
		/>
	{/each}
	<!-- over every outline: each plaque where there is room for it -->
	{#each plaques as q, k (k)}
		<g class="plaque" style:animation-delay="{run.pays[k].at}ms">
			<rect
				class="shade"
				x={q.x - q.w / 2}
				y={q.y - q.h / 2 + q.font * 0.16}
				width={q.w}
				height={q.h}
				rx={q.h / 2}
			/>
			<rect
				class="plate"
				x={q.x - q.w / 2}
				y={q.y - q.h / 2}
				width={q.w}
				height={q.h}
				rx={q.h / 2}
				fill={colour}
				stroke-width={q.font * 0.14}
			/>
			<text class="amount" x={q.x} y={q.y} font-size={q.font} fill={ink}>{q.label}</text>
		</g>
	{/each}
</g>

<style>
	.rim,
	.flare {
		fill: none;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.rim {
		animation: show 0.25s ease-out both;
	}
	.flare {
		animation: flare 0.6s ease-out both;
	}
	.plaque {
		transform-box: fill-box;
		transform-origin: center;
		animation: pop 0.26s cubic-bezier(0.22, 1, 0.36, 1) both;
	}
	.shade {
		fill: var(--shadow-ink);
		opacity: 0.4;
	}
	.plate {
		stroke: var(--surface);
	}
	.amount {
		font-family: var(--font-brand);
		font-weight: 800;
		letter-spacing: -0.01em;
		font-variant-numeric: tabular-nums;
		text-anchor: middle;
		dominant-baseline: central;
	}
	@keyframes show {
		from {
			opacity: 0;
		}
	}
	@keyframes flare {
		0% {
			opacity: 0;
		}
		30% {
			opacity: 1;
		}
		100% {
			opacity: 0.65;
		}
	}
	@keyframes pop {
		0% {
			transform: scale(0.5);
			opacity: 0;
		}
		60% {
			transform: scale(1.12);
			opacity: 1;
		}
		100% {
			transform: none;
			opacity: 1;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.rim,
		.flare,
		.plaque {
			animation: none;
		}
	}
</style>
