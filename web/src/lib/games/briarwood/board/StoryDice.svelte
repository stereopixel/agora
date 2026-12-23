<!-- A battle's roll over its glade (`story.ts`): the hits each side deals, in its colour, attacker first. -->
<script lang="ts">
	import { paced } from '#lib/design/motion/paced.svelte.js';
	import { seatVar } from '#lib/design/table/seats.js';
	import { R } from '../board.logic.js';

	let {
		x,
		y,
		hits,
		seats
	}: {
		x: number;
		y: number;
		/** Hits each side deals, attacker first. */
		hits: [number, number];
		seats: [number, number];
	} = $props();
</script>

<g
	transform="translate({x} {y - R * 0.15})"
	aria-hidden="true"
	pointer-events="none"
	{@attach paced}
>
	{#each hits as n, k (k)}
		<g transform="translate({k ? 52 : -52} 0)">
			<g class="die" class:second={k}>
				<rect x="-40" y="-36" width="80" height="80" rx="16" fill="var(--shadow-ink)" />
				<rect
					x="-40"
					y="-40"
					width="80"
					height="80"
					rx="16"
					fill={seatVar(seats[k])}
					stroke="var(--shadow-ink)"
					stroke-width="5"
				/>
				<text y="19" text-anchor="middle" fill={seatVar(seats[k], 'on')}>{n}</text>
			</g>
		</g>
	{/each}
</g>

<style>
	text {
		font: 800 54px var(--font-brand);
		font-variant-numeric: tabular-nums;
	}
	.die {
		animation: tumble 0.7s cubic-bezier(0.2, 0.9, 0.3, 1.2) both;
	}
	.second {
		animation-delay: 0.12s;
	}
	@keyframes tumble {
		from {
			opacity: 0;
			transform: translateY(-120px) rotate(-300deg) scale(0.6);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.die {
			animation: none;
		}
	}
</style>
