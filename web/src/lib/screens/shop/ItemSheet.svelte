<!--
	One item, up close: its art on its rarity's glow, what it changes, a pack's contents, and how
	to get it. Buying shows the coins before and after, so nothing is spent by surprise.
-->
<script lang="ts">
	import Icon from '#lib/design/Icon.svelte';
	import Sheet from '#lib/design/Sheet.svelte';
	import ItemArt from '#lib/design/shop/ItemArt.svelte';
	import Price from '#lib/design/shop/Price.svelte';
	import { gameInfo } from '#lib/engine/index.js';
	import { SLOTS } from '#lib/skins/catalog.js';
	import { packSkins, type ShopItem } from '#lib/skins/shop.js';

	interface Props {
		item: ShopItem | null;
		owned: boolean;
		/** Coins to spend; null when signed out. */
		balance: number | null;
		/** A purchase is going through. */
		busy?: boolean;
		onclose: () => void;
		onBuy: (item: ShopItem) => void;
		onTry: (item: ShopItem) => void;
		/** Takes the buyer to the coin bundles. */
		onGetCoins: () => void;
	}
	let { item, owned, balance, busy = false, onclose, onBuy, onTry, onGetCoins }: Props = $props();

	const about = $derived.by(() => {
		if (!item) return '';
		if (item.pack) return item.pack.blurb;
		const slot = SLOTS[item.game].find((s) => s.id === item.skin?.slot);
		return slot ? `${slot.hint}${slot.scope === 'room' ? ', on every table you open' : ''}.` : '';
	});
	const short = $derived(item && balance !== null && balance < item.coins);
</script>

<Sheet open={!!item} title={item?.name ?? ''} variant="center" {onclose} class="item-sheet">
	{#if item}
		<div
			class="rarity-{item.rarity} -mx-5 -mt-1 mb-4 grid place-items-center bg-(image:--rarity-bg) py-6"
		>
			<ItemArt {item} class="aspect-[4/3] w-[min(80%,22rem)]" />
		</div>
		<p class="rarity-{item.rarity} text-sm">
			<span class="font-bold capitalize">{item.rarity}</span>
			<span class="text-ink-soft"> · {gameInfo(item.game)?.name ?? item.game} · {item.what}</span>
		</p>
		<p class="mt-2 leading-relaxed text-ink-soft">{about}</p>
		{#if item.pack}
			<h3 class="label mt-4 mb-2">In this pack</h3>
			<ul class="grid gap-1.5">
				{#each packSkins(item.pack) as s (s.id)}
					<li class="flex items-center gap-2"><Icon name="check" size={15} />{s.name}</li>
				{/each}
			</ul>
		{/if}
		{#if balance !== null && !owned}
			<dl class="mt-5 grid grid-cols-[1fr_auto] gap-1 rounded-xl bg-surface-2 p-3 text-sm">
				<dt class="text-ink-soft">Your coins</dt>
				<dd><Price coins={balance} /></dd>
				<dt class="text-ink-soft">This costs</dt>
				<dd class="flex items-center gap-1">−<Price coins={item.coins} /></dd>
				<dt class="border-t border-line pt-1 font-semibold">After</dt>
				<dd class="border-t border-line pt-1">
					{#if short}<span class="text-danger">{item.coins - balance} short</span>
					{:else}<Price coins={balance - item.coins} />{/if}
				</dd>
			</dl>
		{/if}
	{/if}
	{#snippet footer()}
		{#if item}
			{#if owned}
				<span class="tag"><Icon name="check" size={14} /> You own this</span>
				<a class="btn-accent" href="/profile?tab=looks&game={item.game}">Use it</a>
			{:else if balance === null}
				<a class="btn-accent" href="/account?next=/store">Sign in to buy</a>
			{:else if short}
				<button class="btn-accent" onclick={onGetCoins}>Get coins</button>
			{:else}
				<button class="btn-accent" disabled={busy} onclick={() => onBuy(item)}>
					Buy for <Price coins={item.coins} />
				</button>
			{/if}
			{#if item.skin}
				<button class="btn-secondary" onclick={() => onTry(item)}>Try it in a practice game</button>
			{/if}
		{/if}
	{/snippet}
</Sheet>

<style>
	:global(dialog.sheet.item-sheet) {
		width: min(calc(100vw - 2rem), 34rem);
	}
</style>
