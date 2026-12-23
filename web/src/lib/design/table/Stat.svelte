<!--
	One number on a mat with its picture: a settlement in the seat's colour and "3/5", a road and
	"7". The label is read out and shown on hover.
-->
<script lang="ts">
	import { seatVar } from './seats.js';
	import Icon from '../Icon.svelte';
	import type { MatStat } from './mat.js';

	interface Props {
		stat: MatStat;
		seat: number;
	}
	let { stat, seat }: Props = $props();
	const px = 15;
</script>

<span class="stat" data-stat={stat.id} title={stat.label} style="--c: {seatVar(seat)}">
	{#if stat.pic}
		{@const h = stat.wide ? Math.min(9, 21 / stat.wide) : px}
		<img
			src={stat.pic}
			alt=""
			class="pic"
			style="width:{h * (stat.wide ?? 1)}px;height:{h}px"
			draggable="false"
		/>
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
		{stat.value}{#if stat.max !== undefined}<span class="max">/{stat.max}</span>{/if}
	</span>
	<span class="sr-only">{stat.label}</span>
</span>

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

	.max {
		font-weight: 450;
		color: var(--ink-soft);
	}
</style>
