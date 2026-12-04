<!--
	A shop tile: the trade's colour, its icon and, in a white pip, how many shops complete it. Used in hands,
	offers and the reference panel; the board draws its own.
-->
<script lang="ts">
	import { TRADES } from '#lib/engine/quayside.js';
	import { TRADE_ICONS } from './art.js';

	interface Props {
		trade: number;
		size?: 'sm' | 'md' | 'lg';
		/** Show the name under the icon. */
		named?: boolean;
		/** Show how many shops complete the business (the pip). */
		full?: boolean;
		/** How many of these tiles: above one, a stack edge and a ×N badge on the top-left corner. */
		count?: number;
		class?: string;
	}
	let {
		trade,
		size = 'md',
		named = false,
		full = true,
		count = 1,
		class: klass = ''
	}: Props = $props();
	const t = $derived(TRADES[trade]);
	const dims = { sm: 'size-8 rounded-lg', md: 'size-11 rounded-xl', lg: 'size-14 rounded-2xl' };
	const icon = { sm: 15, md: 22, lg: 28 };
	/** The pip: [diameter, font size] in px. */
	const pip = { sm: [13, 9], md: [16, 11], lg: [19, 13] };
	/** The count badge: [height, font size] in px. */
	const badge = { sm: [14, 9], md: [18, 11], lg: [21, 13] };
</script>

<span class="inline-flex flex-col items-center gap-1 {klass}">
	<span
		class="relative grid shrink-0 place-items-center text-white {dims[size]}"
		class:stacked={count > 1}
		style="background: var(--trade-{trade}); --trade: var(--trade-{trade})"
		title="{t.name} (complete at {t.full}){count > 1 ? `, ${count} of them` : ''}"
	>
		{#if count > 1}
			<span
				class="count"
				style="--h: {badge[size][0]}px; --f: {badge[size][1]}px"
				aria-hidden="true"
			>
				×{count}
			</span>
		{/if}
		<svg
			class={full ? 'nudge' : ''}
			width={icon[size]}
			height={icon[size]}
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			stroke-width="1.75"
			stroke-linecap="round"
			stroke-linejoin="round"
			aria-hidden="true"
		>
			<path d={TRADE_ICONS[trade]} />
		</svg>
		{#if full}
			<span
				class="pip"
				style="--d: {pip[size][0]}px; --f: {pip[size][1]}px; color: var(--trade-{trade})"
				aria-hidden="true"
			>
				{t.full}
			</span>
		{/if}
		<span class="sr-only">
			{t.name}{full ? `, complete at ${t.full}` : ''}{count > 1 ? `, ${count} of them` : ''}
		</span>
	</span>
	{#if named}<span class="text-xs font-medium">{t.name}</span>{/if}
</span>

<style>
	/* A second tile peeking out behind: a pile reads as several before the number does. It takes no
	   room of its own, so a pile lines up with single tiles. */
	.stacked {
		box-shadow:
			3px 3px 0 0 color-mix(in srgb, var(--trade) 65%, black),
			3px 3px 0 1px color-mix(in srgb, var(--surface) 60%, transparent);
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
		font-variant-numeric: tabular-nums;
	}
	.nudge {
		transform: translate(-8%, -8%);
	}
	.pip {
		position: absolute;
		right: 2px;
		bottom: 2px;
		display: grid;
		width: var(--d);
		height: var(--d);
		place-items: center;
		border-radius: 999px;
		background: var(--qs-pip);
		font-size: var(--f);
		font-weight: 800;
		line-height: 1;
		font-variant-numeric: tabular-nums;
	}
</style>
