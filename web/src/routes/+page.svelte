<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { onMount } from 'svelte';
	import { account } from '#lib/account/account.svelte.js';
	import { api } from '#lib/account/api.js';
	import { runtimeConfig } from '#lib/config.js';
	import BuildStamp from '#lib/design/BuildStamp.svelte';
	import { games, readyGames } from '#lib/engine/index.js';
	import { makeCode } from '#lib/net/room-code.js';
	import { ongoingSeats, type OngoingSeat } from '#lib/protocol/ongoing.js';
	import { IdbStore } from '#lib/protocol/store.js';
	import ShopBand from '#lib/screens/home/ShopBand.svelte';
	import Home, { type HomeGame } from '#lib/screens/Home.svelte';

	/** Games this browser has a seat in that haven't ended: the way back after a drop-out. */
	let ongoing = $state<OngoingSeat[]>([]);
	let store: IdbStore | null = null;
	onMount(() => {
		try {
			store = new IdbStore();
			store
				.list()
				.then((all) => (ongoing = ongoingSeats(all, Date.now())))
				.catch(() => {});
		} catch {
			// No IndexedDB (private mode): nothing to resume.
		}
		// `/?host=<game>&expansion=...` (from rules/tutorial links): jump straight into a new room.
		const host = page.url.searchParams.get('host');
		if (host && games().some((g) => g.id === host)) {
			const exps = page.url.searchParams
				.getAll('expansion')
				.map((id) => `&${encodeURIComponent(id)}=true`)
				.join('');
			void goto(`/room?code=${makeCode()}&host=1&game=${host}${exps}`, { replaceState: true });
		}
	});
	async function forget(c: string) {
		ongoing = ongoing.filter((r) => r.code !== c);
		await store?.remove(c).catch(() => {});
	}

	/** What the looks cost; stays empty (and the band away) while the store is closed. */
	let prices = $state.raw<Record<string, number>>({});
	const selling = runtimeConfig().store;
	onMount(() => {
		if (!selling) return;
		if (account.status === 'unknown') void account.refreshIfSignedIn();
		api
			.catalog()
			.then((c) => (prices = c.coins))
			.catch(() => {});
	});

	const shelf: HomeGame[] = readyGames();
</script>

<svelte:head><title>Agora · board games with friends</title></svelte:head>

<Home
	games={shelf}
	{ongoing}
	onJoin={(c) => goto(`/join?code=${c}`)}
	onHost={(g) => goto(`/room?code=${makeCode()}&host=1&game=${g}`)}
	onPractice={(g) => goto(`/room?practice=1&game=${g}`)}
	onForget={forget}
	featured={selling ? shopBand : undefined}
>
	{#snippet footer()}<BuildStamp />{/snippet}
</Home>

{#snippet shopBand()}
	<ShopBand
		{prices}
		owned={account.me?.items ?? []}
		onOpen={(it) => goto(`/store?item=${it.id}`)}
	/>
{/snippet}
