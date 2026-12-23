<!--
	Map-anchored year-end scoring animation inside `Board.svelte`'s `<svg>`:
	each paying business illuminates its perimeter and displays a clean, legible harbour-ledger
	payout plaque anchored over its lots, lifting gently and holding steady so every amount is
	effortless to read.
-->
<script lang="ts">
	import { paced } from '#lib/design/motion/paced.svelte.js';
	import { seatVar } from '#lib/design/table/seats.js';
	import { TRADES, marksShort } from '#lib/engine/quayside.js';
	import type { Beat } from './story.js';
	import { lotAnchor, lotPerimeter } from './px.js';

	interface Props {
		beat: Beat;
		/** Each lot's raised top-left in board units. */
		lotAt: readonly { x: number; y: number }[];
		/** Lookup from `quarter:x:y` to lot index, for drawing the business perimeter. */
		cellIndex: ReadonlyMap<string, number>;
	}
	let { beat, lotAt, cellIndex }: Props = $props();

	/** The shared pop tag (`pop-tag`), in board units: the owner's colour, a paper edge, a soft shadow. */
	const seatColor = $derived(seatVar(beat.owner, 'tag'));
	const ink = $derived(seatVar(beat.owner, 'on'));
</script>

{#snippet tag(x: number, y: number, w: number, h: number, label: string, sub?: string)}
	<rect class="shade" x={x - w / 2} y={y - h / 2 + 0.07} width={w} height={h} rx={h / 2} />
	<rect
		class="plate"
		x={x - w / 2}
		y={y - h / 2}
		width={w}
		height={h}
		rx={h / 2}
		fill={seatColor}
	/>
	<text class="amount" class:single={!sub} {x} y={sub ? y - 0.1 : y + 0.01} fill={ink}>
		{label}
	</text>
	{#if sub}<text class="sub" {x} y={y + 0.19} fill={ink}>{sub}</text>{/if}
{/snippet}

<g class="pointer-events-none" aria-hidden="true" {@attach paced}>
	{#if beat.kind === 'business'}
		{@const path = lotPerimeter(beat.lots, lotAt, cellIndex)}
		{@const at = lotAnchor(beat.lots, lotAt)}
		{@const label = `+${marksShort(beat.income)}`}
		{@const sub = TRADES[beat.trade]?.name ?? ''}
		{@const pillW = Math.max(1.55, Math.max(label.length * 0.24, sub.length * 0.13) + 0.34)}
		<!-- Warm illuminated perimeter highlight over the scoring business -->
		<path
			class="lit-glow"
			d={path}
			fill="none"
			stroke="color-mix(in srgb, {seatColor} 55%, var(--qs-glow))"
			stroke-width="0.20"
			stroke-linecap="round"
			stroke-linejoin="round"
		/>
		<path
			class="lit-rim"
			d={path}
			fill="none"
			stroke="var(--qs-glow)"
			stroke-width="0.065"
			stroke-linecap="round"
			stroke-linejoin="round"
		/>
		<g class="plaque-rise">
			{@render tag(at.x, at.y, pillW, 0.74, label, sub)}
		</g>
	{:else}
		{#each beat.items as item, idx (item.lot)}
			{@const o = lotAt[item.lot]}
			{#if o}
				{@const cx = o.x + 0.5}
				{@const cy = o.y + 0.5}
				{@const label = `+${marksShort(item.income)}`}
				{@const pillW = Math.max(1.12, label.length * 0.21 + 0.28)}
				<rect
					class="lit-single"
					x={o.x + 0.03}
					y={o.y + 0.03}
					width="0.94"
					height="0.94"
					rx="0.08"
					fill="none"
					stroke="color-mix(in srgb, {seatColor} 60%, var(--qs-glow))"
					stroke-width="0.08"
					style="animation-delay: {idx * 90}ms"
				/>
				<g class="plaque-rise single" style="animation-delay: {idx * 90}ms">
					{@render tag(cx, cy, pillW, 0.5, label)}
				</g>
			{/if}
		{/each}
	{/if}
</g>

<style>
	.lit-glow {
		opacity: 0.65;
		animation: pulse 1.85s ease-out both;
	}
	.lit-rim,
	.lit-single {
		animation: pulse 1.85s ease-out both;
	}
	.plaque-rise {
		animation: plaque 1.9s cubic-bezier(0.22, 1, 0.36, 1) both;
	}
	.plaque-rise.single {
		animation-duration: 1.55s;
	}
	.shade {
		fill: var(--shadow-ink);
		opacity: 0.4;
	}
	.plate {
		stroke: var(--surface);
		stroke-width: 0.055;
	}
	.amount {
		font-family: var(--font-brand);
		font-size: 0.36px;
		font-weight: 800;
		letter-spacing: -0.01em;
		font-variant-numeric: tabular-nums;
		text-anchor: middle;
		dominant-baseline: central;
	}
	.amount.single {
		font-size: 0.29px;
	}
	.sub {
		font-family: var(--font-brand);
		font-size: 0.175px;
		font-weight: 600;
		letter-spacing: 0.02em;
		text-anchor: middle;
		dominant-baseline: central;
	}
	@keyframes pulse {
		0% {
			opacity: 0;
		}
		14% {
			opacity: 0.92;
		}
		82% {
			opacity: 0.8;
		}
		100% {
			opacity: 0;
		}
	}
	@keyframes plaque {
		0% {
			transform: translateY(0.16px);
			opacity: 0;
		}
		14% {
			transform: translateY(-0.18px);
			opacity: 1;
		}
		82% {
			transform: translateY(-0.22px);
			opacity: 1;
		}
		100% {
			transform: translateY(-0.32px);
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.lit-glow,
		.lit-rim,
		.lit-single,
		.plaque-rise {
			animation: none;
		}
	}
</style>
