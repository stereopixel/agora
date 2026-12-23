<!--
	A shop tile: the painted trade tile (colour and symbol) with the number of shops that complete the trade on a plate. Used in hands,
	offers, and the reference panel; the board draws its own at board scale.
-->
<script lang="ts">
	import { litStyle } from '#lib/design/table/seats.js';
	import type { Lit } from '#lib/design/table/spotlight.svelte.js';
	import { TRADES } from '#lib/engine/quayside.js';
	import PixelSprite from '#lib/games/PixelSprite.svelte';
	import { ART, tradeSprite } from './px.js';

	interface Props {
		trade: number;
		seat?: number | null;
		size?: 'xs' | 'sm' | 'md' | 'lg';
		/** Show the name under the icon. */
		named?: boolean;
		/** Show how many shops complete the business in screen-reader text. */
		full?: boolean;
		/** How many of these tiles: above one, a stack edge and a ×N badge on the top-left corner. */
		count?: number;
		/** In a trade (`lights.ts`): ringed in the colour of whose it becomes, with what it does. */
		lit?: Lit | null;
		/** Leave the "Give"/"Get" word off the tile: the row it sits in says it (`Tray`). */
		untagged?: boolean;
		/** Something else is lit and this isn't: it steps back. */
		dim?: boolean;
		class?: string;
	}
	let {
		trade,
		seat = null,
		size = 'md',
		named = false,
		full = true,
		count = 1,
		lit = null,
		untagged = false,
		dim = false,
		class: klass = ''
	}: Props = $props();
	const t = $derived(TRADES[trade]);
	const dims = {
		xs: 'size-6 rounded',
		sm: 'size-8 rounded-md',
		md: 'size-12 rounded-lg',
		lg: 'size-14 rounded-xl'
	};
	/** The count badge: [height, font size] in px. */
	const badge = { xs: [12, 8], sm: [14, 9], md: [18, 11], lg: [21, 13] };
	/** The completion plate's side in px. */
	const plate = { xs: 12, sm: 14, md: 18, lg: 21 };
</script>

<span class="inline-flex flex-col items-center gap-1 {klass}" data-tile={trade}>
	<span
		class="relative grid shrink-0 place-items-center {dims[size]}"
		class:stacked={count > 1}
		class:spot-lit={!!lit}
		class:spot-dim={dim && !lit}
		style="--trade: var(--trade-{trade}){lit ? `; ${litStyle(lit.seat)}` : ''}"
		title="{t.name} (complete at {t.full}){count > 1 ? `, ${count} of them` : ''}"
	>
		{#if count > 1}
			<span
				class="count num"
				style="--h: {badge[size][0]}px; --f: {badge[size][1]}px"
				aria-hidden="true"
			>
				×{count}
			</span>
		{/if}
		<PixelSprite
			art={ART}
			id={tradeSprite(trade)}
			{seat}
			class="size-full rounded-[inherit] object-contain"
		/>
		{#if lit && !untagged}<span class="lit-tag spot-tag" aria-hidden="true">
				{lit.role === 'give' ? 'Give' : 'Get'}
			</span>{/if}
		<span class="plate num" style="--p: {plate[size]}px" aria-hidden="true">{t.full}</span>
		<span class="sr-only">
			{t.name}{full ? `, complete at ${t.full}` : ''}{count > 1 ? `, ${count} of them` : ''}
		</span>
	</span>
	{#if named}<span class="text-xs font-medium">{t.name}</span>{/if}
</span>

<style>
	/* the ring is `spot-lit` (app.css): an outline, so lighting a tile moves nothing */
	.lit-tag {
		position: absolute;
		top: -0.7rem;
		right: -0.55rem;
		z-index: 2;
		padding: 0 0.3rem;
		font-size: 0.6rem;
		line-height: 1rem;
	}
	/* A second tile peeking out behind: a pile reads as several before the number does. It takes no
	   room of its own, so a pile lines up with single tiles. */
	.stacked {
		box-shadow:
			3px 3px 0 0 color-mix(in srgb, var(--trade) 65%, black),
			3px 3px 0 1px color-mix(in srgb, var(--surface) 60%, transparent);
	}
	.plate {
		position: absolute;
		right: -3px;
		bottom: -3px;
		display: grid;
		width: var(--p);
		height: var(--p);
		place-items: center;
		border-radius: 999px;
		background: var(--surface);
		color: var(--ink);
		box-shadow: 0 0 0 1.5px color-mix(in srgb, var(--ink) 55%, transparent);
		font-size: calc(var(--p) * 0.6);
		font-weight: 800;
		line-height: 1;
	}
	.count {
		position: absolute;
		top: -5px;
		left: -5px;
		z-index: 1;
		display: grid;
		min-width: var(--h);
		height: var(--h);
		place-items: center;
		padding: 0 4px;
		border-radius: 999px;
		background: var(--ink);
		color: var(--surface);
		box-shadow: 0 0 0 2px var(--surface);
		font-size: var(--f);
		font-weight: 800;
		line-height: 1;
	}
</style>
