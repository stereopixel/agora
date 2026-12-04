<script lang="ts">
	import { account } from '#lib/account/account.svelte.js';
	import { api, type Product } from '#lib/account/api.js';
	import AppHeader from '#lib/design/AppHeader.svelte';
	import { toast } from '#lib/design/toast.svelte.js';
	import Store, { type Offer } from '#lib/screens/Store.svelte';
	import { ITEMS } from '#lib/skins/catalog.js';

	let products = $state.raw<Product[] | null>(null);
	let busy = $state(false);

	$effect(() => {
		void account.refresh();
		api
			.catalog()
			.then((c) => (products = c.products))
			.catch(() => (products = []));
	});

	/** What the merchant sells that this build knows (a skin or a pack), priced by its catalog. */
	const offers = $derived<Offer[]>(
		(products ?? [])
			.filter((p) => ITEMS.includes(p.item))
			.map((p) => ({ item: p.item, productId: p.productId, price: p.price, currency: p.currency }))
	);

	async function buy(offer: Offer) {
		busy = true;
		try {
			await account.buy(offer.productId);
		} catch (e) {
			toast(e instanceof Error ? e.message : 'Checkout didn’t open', 'warn');
			busy = false;
		}
	}
</script>

<svelte:head><title>Store · Agora</title></svelte:head>

<AppHeader />
<Store
	{offers}
	owned={account.me?.items ?? []}
	signedIn={account.status === 'signed-in'}
	onBuy={buy}
	{busy}
/>
