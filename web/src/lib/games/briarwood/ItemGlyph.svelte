<!--
	One of the Vagabond's items, or a crafted one: its 16 px pixel icon (M16, `art/briarwood/px/items.py`)
	at a whole-pixel scale, centred in a `size` box so layouts keep their room. Falls back to the
	one-stroke drawing for an item without an icon.
-->
<script lang="ts">
	import type { Item } from '#lib/engine/briarwood.js';
	import { ITEM_ART } from './data.js';
	import PixelSprite from '#lib/games/PixelSprite.svelte';
	import { ART } from './px.js';

	let { item, size = 20 }: { item: Item; size?: number } = $props();
	const id = $derived(`item-${item}`);
</script>

<!-- 1x below 24 px, 2x from there (the 16 px icon may overhang its box by a few pixels) -->
{#if ART.get(id)}
	<PixelSprite art={ART} {id} fit={size + 8} box={size} />
{:else}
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
{/if}
