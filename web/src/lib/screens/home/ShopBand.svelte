<!-- The looks on sale, under the games (only while the store is open): each opens in the shop. -->
<script lang="ts">
	import ItemTile from '#lib/design/shop/ItemTile.svelte';
	import { featured, ownsItem, shopItems, type ShopItem } from '#lib/skins/shop.js';

	interface Props {
		/** Item id → price in coins, from the store. */
		prices: Record<string, number>;
		owned: readonly string[];
		onOpen: (item: ShopItem) => void;
	}
	let { prices, owned, onOpen }: Props = $props();
	const items = $derived(featured(shopItems(prices), 2));
</script>

{#if items.length}
	<section
		class="grid items-center gap-8 py-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]"
		aria-labelledby="shop-band"
	>
		<div>
			<p class="stamp text-link">The looks counter</p>
			<h2 id="shop-band" class="mt-2 font-brand text-4xl font-extrabold">Dress the table.</h2>
			<p class="mt-3 max-w-md leading-relaxed text-ink-soft">
				Painted looks for games you already play. One of you wears it, everyone at the table sees
				it. Every game stays free.
			</p>
			<a class="btn-primary mt-5" href="/store">Browse the looks</a>
		</div>
		<ul class="grid gap-6 sm:grid-cols-2">
			{#each items as it (it.id)}
				<li><ItemTile item={it} owned={ownsItem(it, owned)} onclick={() => onOpen(it)} /></li>
			{/each}
		</ul>
	</section>
{/if}
