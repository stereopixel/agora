<!-- One of the Vagabond's items, or a crafted one, as a one-stroke picture. -->
<script lang="ts">
	import type { Item } from '#lib/engine/briarwood.js';
	import { ITEM_ART } from './data.js';

	let { item, size = 20 }: { item: Item; size?: number } = $props();
</script>

<svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" class="flex-none">
	<path
		d={ITEM_ART[item]}
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
</svg>
