<!--
	The item shop: a showcase of the dearest items, "Today" (six that change every UTC midnight),
	every item by game with packs first, and the coin bundles money buys. Items cost coins; the
	prices come from the store (`prices`), never from the build, and an item the store doesn't
	price never shows. Everything here is cosmetic.
-->
<script lang="ts">
	import ChipRow from '#lib/design/ChipRow.svelte';
	import ItemTile from '#lib/design/shop/ItemTile.svelte';
	import Price from '#lib/design/shop/Price.svelte';
	import { gameInfo, type GameId } from '#lib/engine/index.js';
	import {
		clock,
		featured,
		ownsItem,
		packSaving,
		shopItems,
		today,
		untilRefresh,
		utcDay,
		type ShopItem
	} from '#lib/skins/shop.js';
	import CoinBundles, { type Bundle } from './shop/CoinBundles.svelte';
	import ItemSheet from './shop/ItemSheet.svelte';

	interface Props {
		/** Item id → price in coins, from the store. */
		prices: Record<string, number>;
		bundles: Bundle[];
		/** Item ids this account owns. */
		owned: string[];
		/** Coins to spend; null when signed out. */
		balance: number | null;
		onSpend: (item: ShopItem) => void;
		onBuyCoins: (b: Bundle) => void;
		onTry: (item: ShopItem) => void;
		/** A purchase or checkout is going through. */
		busy?: boolean;
		/** Pinned by `/design`; otherwise the clock. */
		now?: number;
		/** The item whose sheet is open. */
		open?: string | null;
	}
	let {
		prices,
		bundles,
		owned,
		balance,
		onSpend,
		onBuyCoins,
		onTry,
		busy = false,
		now: pinned,
		open = $bindable(null)
	}: Props = $props();

	let ticking = $state(Date.now());
	$effect(() => {
		if (pinned !== undefined) return;
		const t = setInterval(() => (ticking = Date.now()), 1000);
		return () => clearInterval(t);
	});
	const now = $derived(pinned ?? ticking);

	const items = $derived(shopItems(prices));
	const show = $derived(featured(items));
	/** The day's set changes only at midnight, not every second. */
	const day = $derived(utcDay(now));
	const daily = $derived(today(items, day));
	const gameName = (g: GameId) => gameInfo(g)?.name ?? g;
	const gamesSold = $derived([...new Set(items.map((i) => i.game))]);
	let game = $state<GameId | 'all'>('all');
	const browse = $derived(
		items
			.filter((i) => game === 'all' || i.game === game)
			.sort((a, b) => Number(b.kind === 'pack') - Number(a.kind === 'pack'))
	);
	const has = (i: ShopItem) => ownsItem(i, owned);
	const ribbon = (i: ShopItem) => {
		const save = i.pack ? packSaving(i.pack, prices) : 0;
		return save ? `Save ${save}` : undefined;
	};
	const sheet = $derived(items.find((i) => i.id === open) ?? null);

	function getCoins() {
		open = null;
		document.getElementById('coins')?.scrollIntoView({ behavior: 'smooth' });
	}
</script>

<div class="bg-night text-on-night">
	<div class="mx-auto flex w-full max-w-6xl flex-wrap items-end gap-4 px-4 pt-8 pb-6 sm:px-8">
		<div class="min-w-0 flex-1">
			<h1 class="font-brand text-3xl font-extrabold sm:text-4xl">Item shop</h1>
			<p class="mt-1 text-on-night-soft">Looks for your tables. Never an advantage.</p>
		</div>
		{#if balance !== null}
			<a
				href="#coins"
				class="flex h-11 items-center gap-2 rounded-full bg-night-2 pr-1.5 pl-4 ring-1 ring-night-line"
				aria-label="{balance} coins: get more"
			>
				<Price coins={balance} class="text-lg" />
				<span class="grid size-8 place-items-center rounded-full bg-coin font-bold text-night">
					+
				</span>
			</a>
		{:else}
			<a class="btn h-11 bg-night-accent text-night-accent-ink" href="/account?next=/store">
				Sign in to buy
			</a>
		{/if}
	</div>

	{#if show.length}
		<section
			class="mx-auto grid w-full max-w-6xl gap-3 px-4 pb-8 sm:px-8 md:grid-cols-[3fr_2fr]"
			aria-label="Featured"
		>
			<ItemTile
				item={show[0]!}
				size="lg"
				owned={has(show[0]!)}
				ribbon="New"
				game={gameName(show[0]!.game)}
				onclick={() => (open = show[0]!.id)}
			/>
			<div class="grid gap-3 sm:grid-cols-2 md:grid-cols-1">
				{#each show.slice(1) as it (it.id)}
					<ItemTile
						item={it}
						owned={has(it)}
						ribbon={ribbon(it)}
						game={gameName(it.game)}
						onclick={() => (open = it.id)}
					/>
				{/each}
			</div>
		</section>
	{/if}
</div>

<main class="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-8">
	{#if daily.length}
		<section class="mt-10" aria-labelledby="today">
			<div class="mb-4 flex flex-wrap items-baseline justify-between gap-2">
				<h2 id="today" class="font-brand text-2xl font-bold">Today</h2>
				<p class="text-sm text-ink-soft">
					New items in <time class="font-semibold text-ink tabular-nums">
						{clock(untilRefresh(now))}
					</time>
				</p>
			</div>
			<ul class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
				{#each daily as it (it.id)}
					<li class="grid">
						<ItemTile
							item={it}
							size="sm"
							owned={has(it)}
							game={gameName(it.game)}
							onclick={() => (open = it.id)}
						/>
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	<section class="mt-12" aria-labelledby="all">
		<div class="mb-4 flex flex-wrap items-center justify-between gap-3">
			<h2 id="all" class="font-brand text-2xl font-bold">Every look</h2>
			<ChipRow
				options={[
					{ value: 'all', label: 'All' },
					...gamesSold.map((g) => ({ value: g, label: gameName(g) }))
				]}
				value={game}
				label="Game"
				onchange={(v) => (game = v as GameId | 'all')}
			/>
		</div>
		<ul class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
			{#each browse as it (it.id)}
				<li class="grid">
					<ItemTile
						item={it}
						size="sm"
						owned={has(it)}
						ribbon={ribbon(it)}
						game={game === 'all' ? gameName(it.game) : undefined}
						onclick={() => (open = it.id)}
					/>
				</li>
			{/each}
		</ul>
	</section>

	{#if bundles.length}
		<section id="coins" class="mt-12 scroll-mt-6" aria-labelledby="coins-h">
			<h2 id="coins-h" class="font-brand text-2xl font-bold">Get coins</h2>
			<p class="mt-1 mb-4 text-sm text-ink-soft">
				Paid through our merchant of record, who handles tax and receipts. Bigger bundles give more.
			</p>
			<CoinBundles {bundles} signedIn={balance !== null} {busy} onBuy={onBuyCoins} />
		</section>
	{/if}
</main>

<ItemSheet
	item={sheet}
	owned={!!sheet && has(sheet)}
	{balance}
	{busy}
	onclose={() => (open = null)}
	onBuy={onSpend}
	{onTry}
	onGetCoins={getCoins}
/>
