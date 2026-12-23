<!-- The shape a card colour wears, so it is never told by hue alone. -->
<script lang="ts">
	import type { Card } from '#lib/engine/mainline.js';
	import { hue, shapeOf } from './symbols.js';
	let {
		colour,
		size = 16,
		disc = false
	}: {
		colour: Card;
		size?: number;
		/** On paper, for a dark or painted ground. */ disc?: boolean;
	} = $props();
</script>

<svg viewBox="-7 -7 14 14" width={size} height={size} aria-hidden="true">
	{#if disc}<circle r="7" class="disc" />{/if}
	<path
		transform={disc ? 'scale(0.84)' : undefined}
		d={shapeOf(colour)}
		fill={colour ? hue(colour) : hue(null, 'ink')}
		stroke={hue(colour, 'ink')}
		stroke-width="1.1"
		stroke-linejoin="round"
	/>
</svg>

<style>
	.disc {
		fill: var(--ml-paper);
	}
</style>
