<!--
	One number on a mat with its picture: a settlement in the seat's colour and "3/5", a road and
	"7". The label is read out and shown on hover.
-->
<script lang="ts">
	import Icon from '../Icon.svelte';
	import Tip from '../Tip.svelte';
	import Swap from './Swap.svelte';
	import type { MatStat } from './mat.js';

	interface Props {
		stat: MatStat;
		seat: number;
		size?: 'sm' | 'md';
		/** Explain it on hover or tap (not inside another button: an opponent's tile). */
		tip?: boolean;
	}
	let { stat, seat, size = 'sm', tip = false }: Props = $props();
	const px = $derived(size === 'md' ? 18 : 15);
</script>

{#snippet face()}
	{#if stat.pic}
		<img src={stat.pic} alt="" class="pic" style="width:{px}px;height:{px}px" draggable="false" />
	{:else if stat.glyph}
		<svg
			viewBox={stat.glyph.viewBox}
			width={px}
			height={px}
			aria-hidden="true"
			class:fill={stat.glyph.fill}
		>
			<path d={stat.glyph.d} />
		</svg>
	{:else if stat.icon}
		<Icon name={stat.icon} size={px - 1} />
	{/if}
	<span class="v">
		<Swap change={stat.change}>
			{stat.value}{#if stat.max !== undefined}<span class="max">/{stat.max}</span>{/if}
		</Swap>
	</span>
	<span class="sr-only">{stat.label}</span>
{/snippet}

{#if tip}
	<Tip text={stat.explain ? `${stat.label}. ${stat.explain}` : stat.label}>
		<span class="stat {size}" style="--c: var(--seat-{seat})">{@render face()}</span>
	</Tip>
{:else}
	<span class="stat {size}" title={stat.label} style="--c: var(--seat-{seat})">
		{@render face()}
	</span>
{/if}

<style>
	.stat {
		display: inline-flex;
		align-items: center;
		gap: 0.2rem;
		white-space: nowrap;
	}
	svg {
		flex: none;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.8;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.pic {
		flex: none;
		object-fit: contain;
	}
	svg.fill {
		fill: var(--c);
		stroke: var(--ink);
		stroke-width: 0.05;
	}
	.v {
		font-size: 0.8rem;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}
	.md .v {
		font-size: 0.9rem;
	}
	.max {
		font-weight: 450;
		color: var(--ink-soft);
	}
</style>
