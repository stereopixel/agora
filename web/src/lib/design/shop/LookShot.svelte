<!--
	A look for sale, as the real table wears it: all of it, or one part over the free look, by day or
	by night (`shopPicture`). A look nobody has photographed shows its art's own preview.
-->
<script lang="ts">
	import ItemArt from './ItemArt.svelte';
	import { gameInfo } from '#lib/engine/index.js';
	import { shopPicture, type ShopItem, type Worn } from '#lib/skins/shop.js';

	interface Props {
		item: ShopItem;
		worn?: Worn;
		night?: boolean;
		/** The first on the page: loaded at once. */
		eager?: boolean;
		class?: string;
	}
	let { item, worn = 'both', night = false, eager = false, class: klass = '' }: Props = $props();
	const src = $derived(shopPicture(item, worn, night));
	const says = $derived(
		{ both: '', tiles: ', its tiles only', theme: ', its theme only' }[worn] +
			(night ? ', at night' : '')
	);
</script>

{#if src}
	<img
		{src}
		width="1120"
		height="700"
		alt="{gameInfo(item.game)?.name} in {item.name}{says}"
		loading={eager ? 'eager' : 'lazy'}
		draggable="false"
		class="block aspect-[8/5] w-full object-cover {klass}"
	/>
{:else}
	<div class="grid aspect-[8/5] w-full place-items-center bg-kraft p-6 {klass}">
		<ItemArt {item} class="aspect-[4/3] w-2/3" />
	</div>
{/if}
