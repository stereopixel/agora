<!--
	Map-anchored year-end scoring animation inside `Board.svelte`'s `<svg>`:
	each paying business illuminates its perimeter and displays a clean, legible harbour-ledger
	payout plaque anchored over its lots, lifting gently and holding steady so every amount is
	effortless to read.
-->
<script lang="ts">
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

	const seatColor = $derived(seatVar(beat.owner));
</script>

<g class="pointer-events-none" aria-hidden="true">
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
			<!-- Drop shadow -->
			<rect
				x={at.x - pillW * 0.5 + 0.03}
				y={at.y - 0.38 + 0.05}
				width={pillW}
				height="0.74"
				rx="0.18"
				fill="var(--qs-plaque-shadow)"
				opacity="0.45"
			/>
			<!-- Refined dark-slate ledger plaque with player-colour rim -->
			<rect
				x={at.x - pillW * 0.5}
				y={at.y - 0.38}
				width={pillW}
				height="0.74"
				rx="0.18"
				fill="var(--qs-plaque)"
				fill-opacity="0.95"
				stroke="color-mix(in srgb, {seatColor} 72%, var(--qs-glow))"
				stroke-width="0.055"
			/>
			<text class="amount" x={at.x} y={at.y - 0.09} fill="var(--qs-plaque-ink)">
				{label}
			</text>
			<text
				class="sub"
				x={at.x}
				y={at.y + 0.2}
				fill="color-mix(in srgb, {seatColor} 45%, var(--qs-plaque-ink-soft))"
			>
				{sub}
			</text>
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
					<rect
						x={cx - pillW * 0.5 + 0.02}
						y={cy - 0.24 + 0.04}
						width={pillW}
						height="0.48"
						rx="0.14"
						fill="var(--qs-plaque-shadow)"
						opacity="0.42"
					/>
					<rect
						x={cx - pillW * 0.5}
						y={cy - 0.24}
						width={pillW}
						height="0.48"
						rx="0.14"
						fill="var(--qs-plaque)"
						fill-opacity="0.94"
						stroke="color-mix(in srgb, {seatColor} 72%, var(--qs-glow))"
						stroke-width="0.048"
					/>
					<text class="amount single" x={cx} y={cy + 0.02} fill="var(--qs-plaque-ink)">
						{label}
					</text>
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
	.amount {
		font-family:
			system-ui,
			-apple-system,
			'Segoe UI',
			Roboto,
			sans-serif;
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
		font-family:
			system-ui,
			-apple-system,
			'Segoe UI',
			Roboto,
			sans-serif;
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
