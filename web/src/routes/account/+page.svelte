<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { account } from '#lib/account/account.svelte.js';
	import { runtimeConfig } from '#lib/config.js';
	import AppHeader from '#lib/design/AppHeader.svelte';
	import Account, { type AccountActions } from '#lib/screens/Account.svelte';

	const next = page.url.searchParams.get('next');
	/** Back from the merchant's checkout: the order arrives by webhook, usually within seconds. */
	const fromCheckout = page.url.searchParams.has('checkout');
	let checkout = $state<'waiting' | 'arrived' | 'slow' | null>(fromCheckout ? 'waiting' : null);

	$effect(() => {
		void account.refresh().then(() => (fromCheckout ? watchCheckout() : undefined));
	});

	async function watchCheckout() {
		const before = account.me?.orders.length ?? 0;
		for (let i = 0; i < 30; i++) {
			await new Promise((r) => setTimeout(r, 2000));
			await account.purchased();
			if ((account.me?.orders.length ?? 0) > before) {
				checkout = 'arrived';
				return;
			}
		}
		checkout = 'slow';
	}

	const actions: AccountActions = {
		sendCode: (email) => account.sendCode(email),
		verifyCode: async (email, code) => {
			await account.verifyCode(email, code);
			// Only same-site paths: never bounce somewhere a crafted link chose.
			if (next?.startsWith('/') && !next.startsWith('//')) await goto(next);
		},
		passkey: async () => {
			await account.passkeySignIn();
			if (next?.startsWith('/') && !next.startsWith('//')) await goto(next);
		},
		addPasskey: () => account.addPasskey(),
		signOut: () => account.signOut(),
		deleteAccount: () => account.deleteAccount(),
		receipts: () => account.portal()
	};
</script>

<svelte:head><title>Account · Agora</title></svelte:head>

<AppHeader />
<Account
	status={account.status}
	me={account.me}
	{actions}
	{checkout}
	store={runtimeConfig().store}
/>
