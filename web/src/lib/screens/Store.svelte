<!--
	The shop: looks for the table, each sold by a big picture of the real table wearing it. The
	dearest few get a box of their own; with more on sale, the rest stand on a shelf below by game.
	Then the coins money buys. Items cost coins; the prices come from the store (`prices`), never
	from the build, and an item the store doesn't price never shows. Everything here is cosmetic.
-->
<script lang="ts">
	import ChipRow from '#lib/design/ChipRow.svelte';
	import Icon, { type IconName } from '#lib/design/Icon.svelte';
	import ItemTile from '#lib/design/shop/ItemTile.svelte';
	import Price from '#lib/design/shop/Price.svelte';
	import { gameInfo, type GameId } from '#lib/engine/index.js';
	import { featured, ownsItem, packSaving, shopItems, type ShopItem } from '#lib/skins/shop.js';
	import CoinBundles, { type Bundle } from './shop/CoinBundles.svelte';
	import ItemSheet from './shop/ItemSheet.svelte';
	import LookBox from './shop/LookBox.svelte';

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
		/** The store hasn't answered yet. */
		loading?: boolean;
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
		loading = false,
		open = $bindable(null)
	}: Props = $props();

	/** How many looks get a box of their own. */
	const BOXES = 3;
	const items = $derived(shopItems(prices));
	const boxes = $derived(featured(items, BOXES));
	const rest = $derived(items.filter((i) => !boxes.includes(i)));
	const restGames = $derived([...new Set(rest.map((i) => i.game))]);
	let game = $state<GameId | 'all'>('all');
	const shelf = $derived(rest.filter((i) => game === 'all' || i.game === game));
	const has = (i: ShopItem) => ownsItem(i, owned);
	const saving = (i: ShopItem) => (i.pack ? packSaving(i.pack, prices) : 0);
	const sheet = $derived(items.find((i) => i.id === open) ?? null);

	const PROMISES: { icon: IconName; title: string; body: string }[] = [
		{
			icon: 'users',
			title: 'One buys, the table plays',
			body: 'Host a table and everyone at it sees your look.'
		},
		{
			icon: 'palette',
			title: 'Mix the parts',
			body: 'Wear the tiles, the theme, or both. Every theme has a day and a night side.'
		},
		{
			icon: 'shield',
			title: 'Looks only',
			body: 'Every game and every rule is free. Nothing here helps you win.'
		}
	];

	function getCoins() {
		open = null;
		document.getElementById('coins')?.scrollIntoView({ behavior: 'smooth' });
	}
</script>

<div class="border-b-2 border-rule bg-kraft">
	<div
		class="mx-auto flex w-full max-w-7xl flex-wrap items-end justify-between gap-5 px-4 py-9 md:px-6"
	>
		<div>
			<p
				class="stamp inline-block -rotate-1 rounded border-2 border-rule bg-ochre-soft px-2.5 py-1"
			>
				The looks counter
			</p>
			<h1 class="mt-4 font-brand text-4xl font-extrabold tracking-tight sm:text-5xl">
				Dress the table.
			</h1>
			<p class="mt-2 max-w-lg text-ink-soft">
				Painted looks for the games you already play. Try any of them in a practice game first.
			</p>
		</div>
		{#if balance !== null}
			<div class="panel flex items-center gap-4 py-2.5 pr-2.5 pl-4">
				<span>
					<span class="stamp block">Your coins</span>
					<Price coins={balance} class="text-2xl" />
				</span>
				<a class="btn-primary" href="#coins">Get coins</a>
			</div>
		{:else}
			<a class="btn-primary" href="/account?next=/store">Sign in to buy</a>
		{/if}
	</div>
</div>

<main class="paper-grain">
	<div class="mx-auto w-full max-w-7xl px-4 pb-16 md:px-6">
		<div class="grid gap-8 pt-8">
			{#each boxes as it, i (it.id)}
				<LookBox
					item={it}
					owned={has(it)}
					saving={saving(it)}
					flip={i % 2 === 1}
					first={i === 0}
					onOpen={() => (open = it.id)}
					onTry={() => onTry(it)}
				/>
			{:else}
				<p class="panel p-8 text-center text-ink-soft" aria-live="polite">
					{loading ? 'Opening the counter…' : 'Nothing is on sale right now.'}
				</p>
			{/each}
		</div>

		{#if rest.length}
			<section class="mt-14" aria-labelledby="more">
				<div class="mb-5 flex flex-wrap items-center justify-between gap-3">
					<h2 id="more" class="font-brand text-3xl font-extrabold">More looks</h2>
					{#if restGames.length > 1}
						<ChipRow
							options={[
								{ value: 'all', label: 'All' },
								...restGames.map((g) => ({ value: g, label: gameInfo(g)?.name ?? g }))
							]}
							value={game}
							label="Game"
							onchange={(v) => (game = v as GameId | 'all')}
						/>
					{/if}
				</div>
				<ul class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
					{#each shelf as it (it.id)}
						<li><ItemTile item={it} owned={has(it)} onclick={() => (open = it.id)} /></li>
					{/each}
				</ul>
			</section>
		{/if}

		{#if boxes.length}
			<ul class="mt-14 grid gap-6 border-y-2 border-rule py-7 md:grid-cols-3">
				{#each PROMISES as p (p.title)}
					<li class="flex gap-3">
						<Icon name={p.icon} size={24} class="mt-0.5 text-accent" />
						<span>
							<b class="font-brand text-lg">{p.title}</b>
							<span class="mt-0.5 block text-sm leading-relaxed text-ink-soft">{p.body}</span>
						</span>
					</li>
				{/each}
			</ul>
		{/if}

		{#if bundles.length}
			<section id="coins" class="mt-14 scroll-mt-20" aria-labelledby="coins-h">
				<h2 id="coins-h" class="font-brand text-3xl font-extrabold">Get coins</h2>
				<p class="mt-1 mb-5 text-sm text-ink-soft">
					Coins buy looks. Bigger piles come with extra. The checkout handles tax and your receipt.
				</p>
				<CoinBundles
					{bundles}
					{items}
					{owned}
					signedIn={balance !== null}
					{busy}
					onBuy={onBuyCoins}
				/>
			</section>
		{/if}
	</div>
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
