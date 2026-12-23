<!--
	An item's picture on a tile: a skin's own swatch (a painted set shows its preview, with the theme
	that comes with it laid over its corner), or a pack's
	skins fanned out like a hand of cards.
-->
<script lang="ts">
	import SkinSwatch from '../SkinSwatch.svelte';
	import { packSkins, type ShopItem } from '#lib/skins/shop.js';

	let { item, class: klass = '' }: { item: ShopItem; class?: string } = $props();
	const fan = $derived(item.pack ? packSkins(item.pack).slice(0, 3) : []);
</script>

{#if item.skin}
	<div class="relative {klass}">
		<SkinSwatch skin={item.skin} class="size-full rounded-2xl {item.skin.art ? '' : 'item-art'}" />
		{#each item.skins.slice(1) as s (s.id)}
			<span class="absolute right-0 bottom-0 h-[38%] w-[46%]">
				<SkinSwatch skin={s} class="item-art size-full" />
			</span>
		{/each}
	</div>
{:else}
	<div class="relative {klass}" aria-hidden="true">
		{#each fan as s, i (s.id)}
			{@const off = i - (fan.length - 1) / 2}
			<span
				class="absolute inset-[10%]"
				style="transform: translateX({off * 22}%) rotate({off * 9}deg); z-index: {i}"
			>
				<SkinSwatch skin={s} seat={i} class="item-art size-full rounded-2xl" />
			</span>
		{/each}
	</div>
{/if}

<style>
	:global(.item-art) {
		box-shadow: 3px 3px 0 var(--shadow-ink);
	}
</style>
