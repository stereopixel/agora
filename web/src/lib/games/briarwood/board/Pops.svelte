<!-- What just arrived, floating over its glade in its player's colour for a moment. -->
<script lang="ts">
	import { R } from '../board.logic.js';
	import type { Pop } from '../beats.js';
	import type { Board } from '../data.js';

	let { board, pops }: { board: Board; pops: Pop[] } = $props();
	/** Two arrivals in one glade stack. */
	const placed = $derived(
		pops.map((p, i) => ({ ...p, row: pops.slice(0, i).filter((q) => q.glade === p.glade).length }))
	);
</script>

<g aria-hidden="true" pointer-events="none">
	{#each placed as p, i (i)}
		{@const g = board.glades[p.glade]}
		{@const w = 30 + p.text.length * 17}
		<g class="pop" transform="translate({g.x} {g.y - R - 6 + p.row * 44})">
			<rect
				x={-w / 2}
				y="-22"
				width={w}
				height="40"
				rx="20"
				fill="var(--seat-{p.seat})"
				stroke="white"
				stroke-width="4"
			/>
			<text y="6" text-anchor="middle">{p.text}</text>
		</g>
	{/each}
</g>

<style>
	text {
		fill: white;
		font-size: 28px;
		font-weight: 800;
		paint-order: stroke;
		stroke: rgb(0 0 0 / 0.45);
		stroke-width: 4px;
	}
	.pop rect,
	.pop text {
		animation: lift 0.35s var(--ease-out) both;
	}
	@keyframes lift {
		from {
			opacity: 0;
			transform: translateY(18px);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.pop rect,
		.pop text {
			animation: none;
		}
	}
</style>
