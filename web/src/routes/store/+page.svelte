<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { account } from '#lib/account/account.svelte.js';
	import { api, type Catalog } from '#lib/account/api.js';
	import AppHeader from '#lib/design/AppHeader.svelte';
	import SiteFooter from '#lib/design/SiteFooter.svelte';
	import { toast } from '#lib/design/toast.svelte.js';
	import Store from '#lib/screens/Store.svelte';
	import type { Bundle } from '#lib/screens/shop/CoinBundles.svelte';
	import { runtimeConfig } from '#lib/config.js';
	import type { ShopItem } from '#lib/skins/shop.js';

	const demo = runtimeConfig().storeDemo;
	let catalog = $state.raw<Catalog | null>(null);
	let busy = $state(false);
	/** The item shown in its sheet; `?item=<id>` (the lobby's look picker) opens one. */
	let open = $state<string | null>(page.url.searchParams.get('item'));

	$effect(() => {
		void account.refresh();
		api
			.catalog()
			.then((c) => (catalog = c))
			.catch(() => (catalog = { open: false, products: [], bundles: {}, coins: {} }));
	});

	const bundles = $derived<Bundle[]>(
		(catalog?.products ?? []).flatMap((p) => {
			const coins = catalog?.bundles[p.item];
			return coins ? [{ productId: p.productId, coins, price: p.price, currency: p.currency }] : [];
		})
	);

	async function spend(item: ShopItem) {
		busy = true;
		try {
			await account.spend(item.id);
			toast(`${item.name} is yours`, 'good');
		} catch (e) {
			toast(e instanceof Error ? e.message : 'That didn’t go through', 'warn');
		} finally {
			busy = false;
		}
	}

	async function buyCoins(b: Bundle) {
		busy = true;
		try {
			await account.buy(b.productId);
			// the demo shop stays on the page; a real checkout has left it by now
			if (demo) toast(`+${b.coins} coins (demo, nothing charged)`, 'good');
		} catch (e) {
			toast(e instanceof Error ? e.message : 'Checkout didn’t open', 'warn');
			busy = false;
		} finally {
			if (demo) busy = false;
		}
	}

	/** Deals a practice table dressed in the item, owned or not; nothing is saved as your look. */
	function tryOn(item: ShopItem) {
		goto(`/room?practice=1&game=${item.game}&try=${item.id}&autostart=1`);
	}
</script>

<svelte:head><title>Looks for your table · Agora</title></svelte:head>

<AppHeader />
{#if demo}
	<p class="bg-accent-soft px-4 py-2 text-center text-sm text-ink">
		Demo shop: coins are free to add and nothing is charged. Your purchases stay in this browser.
	</p>
{/if}
<Store
	prices={catalog?.coins ?? {}}
	{bundles}
	owned={account.me?.items ?? []}
	balance={account.status === 'signed-in' ? (account.me?.coins ?? 0) : null}
	onSpend={spend}
	onBuyCoins={buyCoins}
	onTry={tryOn}
	{busy}
	loading={!catalog}
	bind:open
/>
<footer class="border-t-2 border-rule">
	<SiteFooter class="mx-auto w-full max-w-7xl px-4 py-6 md:px-6" />
</footer>
