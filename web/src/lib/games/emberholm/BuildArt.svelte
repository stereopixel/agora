<!-- The picture on a build tile: your piece in your seat colour, a card back, or a ship. -->
<script lang="ts">
	import { CITY, SETTLEMENT, SHIP } from './art.js';

	let { id, seat }: { id: string; seat: number } = $props();
</script>

<svg class="piece" viewBox="-0.4 -0.4 0.8 0.8" width="30" height="30" aria-hidden="true">
	{#if id === 'road'}
		<rect
			x="-0.32"
			y="-0.06"
			width="0.64"
			height="0.12"
			rx="0.06"
			transform="rotate(-30)"
			fill="var(--seat-{seat})"
			stroke="var(--eh-token)"
			stroke-width="0.03"
		/>
	{:else if id === 'settlement' || id === 'city'}
		<path
			d={id === 'city' ? CITY : SETTLEMENT}
			transform="scale({id === 'city' ? 1.05 : 1.3})"
			fill="var(--seat-{seat})"
			stroke="var(--eh-token)"
			stroke-width="0.03"
			stroke-linejoin="round"
		/>
	{:else if id === 'card'}
		<rect
			x="-0.2"
			y="-0.3"
			width="0.4"
			height="0.6"
			rx="0.06"
			fill="var(--back-b, var(--back-a))"
			stroke="var(--back-a)"
			stroke-width="0.05"
		/>
	{:else}
		<g transform="scale(0.03) translate(-12 -12)">
			<path
				d={SHIP}
				fill="none"
				stroke="currentColor"
				stroke-width="1.8"
				stroke-linejoin="round"
				stroke-linecap="round"
			/>
		</g>
	{/if}
</svg>
