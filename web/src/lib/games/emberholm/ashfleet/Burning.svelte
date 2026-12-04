<!--
	A city lost to the fleet (`Happenings.burning`): on its corner, a ring in the fleet's danger
	colour pulses out and embers rise, under a chip saying whose city fell ("Basil −1 city"). Drawn
	in the board's `over` layer, in board units; decoration only (the log says it). Under reduced
	motion: the ring and the chip, still, until the beat ends.
-->
<script lang="ts">
	import type { Geometry } from '../Board.types.js';

	interface Props {
		geo: Geometry;
		burning: { id: number; seat: number; corner: number }[];
		/** "Basil", "You". */
		who: (seat: number) => string;
	}
	let { geo, burning, who }: Props = $props();
	const EMBERS = [
		[-0.16, 0],
		[0.12, 0.25],
		[0.02, 0.5],
		[-0.07, 0.75],
		[0.18, 0.95]
	];
</script>

<g aria-hidden="true" pointer-events="none">
	{#each burning as b (b.id)}
		{@const p = geo.map.corners[b.corner]}
		{@const text = `${who(b.seat)} −1 city`}
		{@const w = 0.2 + text.length * 0.1}
		{#if p}
			<g transform="translate({p.x} {p.y})" class="burn">
				<circle r="0.42" class="glow" />
				<circle r="0.36" class="ring" />
				<circle r="0.36" class="ring late" />
				{#each EMBERS as [x, d], i (i)}
					<circle cx={x} cy="-0.1" r="0.045" class="ember" style="animation-delay: {d}s" />
				{/each}
				<g transform="translate(0 -0.7)">
					<g class="tag">
						<rect
							x={-w / 2}
							y="-0.17"
							width={w}
							height="0.34"
							rx="0.17"
							fill="var(--seat-{b.seat})"
							stroke="var(--ash-danger)"
							stroke-width="0.035"
						/>
						<text y="0.07" text-anchor="middle" class="t" fill="var(--on-seat-{b.seat})">
							{text}
						</text>
					</g>
				</g>
			</g>
		{/if}
	{/each}
</g>

<style>
	.glow {
		fill: color-mix(in srgb, var(--ash-danger) 30%, transparent);
	}
	.ring {
		fill: none;
		stroke: var(--ash-danger);
		stroke-width: 0.05px;
		transform-origin: 0 0;
		animation: ring 1.2s ease-out infinite;
	}
	.ring.late {
		animation-delay: 0.6s;
	}
	.ember {
		fill: var(--ash-danger);
		opacity: 0;
		animation: ember 1.1s ease-out infinite;
	}
	.t {
		font-size: 0.19px;
		font-weight: 800;
	}
	.tag {
		animation: pop 0.4s cubic-bezier(0.3, 1.6, 0.5, 1) both;
	}
	@keyframes ring {
		0% {
			opacity: 0.9;
			transform: scale(0.7);
		}
		100% {
			opacity: 0;
			transform: scale(1.6);
		}
	}
	@keyframes ember {
		0% {
			opacity: 0.9;
			transform: translateY(0);
		}
		100% {
			opacity: 0;
			transform: translateY(-0.55px);
		}
	}
	@keyframes pop {
		0% {
			opacity: 0;
			transform: scale(0.6);
		}
		100% {
			opacity: 1;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.ring,
		.tag {
			animation: none;
		}
		.ring.late,
		.ember {
			display: none;
		}
	}
</style>
