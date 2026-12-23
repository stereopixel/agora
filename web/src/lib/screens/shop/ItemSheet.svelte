<!--
	One item, up close: its picture, what it changes, a pack's contents, and how to get it. Buying shows the coins before and after, so nothing is spent by surprise.
-->
<script lang="ts">
	import Icon from '#lib/design/Icon.svelte';
	import Sheet from '#lib/design/Sheet.svelte';
	import LookShot from '#lib/design/shop/LookShot.svelte';
	import Price from '#lib/design/shop/Price.svelte';
	import { gameInfo } from '#lib/engine/index.js';
	import { SLOTS } from '#lib/skins/catalog.js';
	import { packSkins, partName, type ShopItem } from '#lib/skins/shop.js';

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
		if (item.pack) return '';
		if (item.skins.length > 1) return 'Use them together, or only the part you like.';
		const slot = SLOTS[item.game].find((s) => s.id === item.skin?.slot);
		return slot ? `${slot.hint}${slot.scope === 'room' ? ', on every table you open' : ''}.` : '';
	});
	const short = $derived(item && balance !== null && balance < item.coins);
</script>

<Sheet open={!!item} title={item?.name ?? ''} variant="center" {onclose} class="item-sheet">
	{#if item}
		<div class="overflow-hidden rounded-lg border-2 border-rule">
			<LookShot {item} eager class="max-h-64" />
		</div>
		<p class="stamp mt-4 text-link">For {gameInfo(item.game)?.name ?? item.game}</p>
		<p class="mt-1 leading-relaxed text-ink-soft">{item.blurb} {about}</p>
		{#if !item.pack && item.skins.length > 1}
			<ul class="mt-3 grid gap-2">
				{#each item.skins as s (s.id)}
					<li class="flex gap-2">
						<Icon name="check" size={15} class="mt-1 shrink-0 text-good" />
						<span>
							<b>{partName(s)}: {s.name}</b>
							<span class="block text-sm text-ink-soft">
								{SLOTS[s.game].find((sl) => sl.id === s.slot)?.hint}
							</span>
						</span>
					</li>
				{/each}
			</ul>
		{/if}
		{#if item.pack}
			<h3 class="label mt-4 mb-2">In this pack</h3>
			<ul class="grid gap-1.5">
				{#each packSkins(item.pack) as s (s.id)}
					<li class="flex items-center gap-2"><Icon name="check" size={15} />{s.name}</li>
				{/each}
			</ul>
		{/if}
		{#if balance !== null && !owned}
			<dl
				class="mt-5 grid grid-cols-[1fr_auto] gap-1 rounded-lg border-2 border-rule bg-surface-2 p-3 text-sm"
			>
				<dt class="text-ink-soft">Your coins</dt>
				<dd><Price coins={balance} /></dd>
				<dt class="text-ink-soft">This costs</dt>
				<dd class="flex items-center gap-1">−<Price coins={item.coins} /></dd>
				<dt class="border-t border-line pt-1 font-semibold">After</dt>
				<dd class="border-t border-line pt-1">
					{#if short}<span class="font-bold">{item.coins - balance} short</span>
					{:else}<Price coins={balance - item.coins} />{/if}
				</dd>
			</dl>
		{/if}
	{/if}
	{#snippet footer()}
		{#if item}
			{#if owned}
				<span class="tag self-center"><Icon name="check" size={14} /> Yours</span>
				<a class="btn-accent" href="/profile?tab=looks&game={item.game}">Wear it</a>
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
				<button class="btn-secondary" onclick={() => onTry(item)}>
					Play a practice game in it
				</button>
			{/if}
		{/if}
	{/snippet}
</Sheet>

<style>
	:global(dialog.sheet.item-sheet) {
		width: min(calc(100vw - 2rem), 34rem);
	}
</style>
