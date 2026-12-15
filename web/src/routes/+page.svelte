<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { onMount } from 'svelte';
	import BuildStamp from '#lib/design/BuildStamp.svelte';
	import { configQuery, games } from '#lib/engine/index.js';
	import { makeCode, passwordHash } from '#lib/net/room-code.js';
	import { ongoingSeats, type OngoingSeat } from '#lib/protocol/ongoing.js';
	import { IdbStore } from '#lib/protocol/store.js';
	import Home, { type HomeGame } from '#lib/screens/Home.svelte';
	import HostSheet from '#lib/screens/HostSheet.svelte';
	import { profile, updateProfile } from '#lib/profile/profile.svelte.js';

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
		// `/?host=<game>` (from a rules page): open the host sheet on that game.
		const host = page.url.searchParams.get('host');
		if (host && games().some((g) => g.id === host)) {
			hostGame = host;
			// `&expansion=` (once per expansion) from a rules page.
			hostOn = page.url.searchParams.getAll('expansion');
			hosting = true;
		}
	});
	async function forget(c: string) {
		ongoing = ongoing.filter((r) => r.code !== c);
		await store?.remove(c).catch(() => {});
	}

	const shelf: HomeGame[] = [
		...games().map((g) => ({
			id: g.id,
			name: g.name,
			blurb: g.blurb,
			seats: g.seats,
			time: g.time,
			expansions: (g.expansions ?? []).map((x) => ({ id: x.id, name: x.name, blurb: x.blurb }))
		}))
	];

	let hosting = $state(false);
	let hostGame = $state<string | undefined>();
	let hostOn = $state<string[]>([]);
	/** The sheet opens a shared table, or a practice one against bots. */
	let purpose = $state<'host' | 'practice'>('host');

	function remember(name: string) {
		if (name.trim()) updateProfile({ name });
	}
</script>

<svelte:head><title>Agora · board games with friends</title></svelte:head>

<Home
	games={shelf}
	{ongoing}
	onJoin={(c) => goto(`/join?code=${c}`)}
	onHost={(g) => {
		hostGame = g;
		hostOn = [];
		purpose = 'host';
		hosting = true;
	}}
	onPractice={(g) => {
		// A game with something to choose (an expansion, a table size, settings) asks first.
		const info = games().find((x) => x.id === (g ?? games()[0]?.id));
		if (!info) return;
		const choices =
			(info.expansions?.length ?? 0) > 0 ||
			info.seats[0] !== info.seats[1] ||
			info.options.length > 0;
		if (!choices) return void goto(`/room?practice=1&game=${info.id}`);
		hostGame = g;
		hostOn = [];
		purpose = 'practice';
		hosting = true;
	}}
	onForget={forget}
>
	{#snippet footer()}<BuildStamp />{/snippet}
</Home>

<HostSheet
	bind:open={hosting}
	games={games()}
	expansions={hostOn}
	game={hostGame}
	{purpose}
	name={profile.name}
	onOpen={(g, c, n, s, pw) => {
		remember(n);
		// The password stays in the fragment: browsers never send it to a server.
		goto(
			`/room?code=${makeCode()}&host=1&game=${g}&seats=${s}${configQuery(c)}${passwordHash(pw)}`
		);
	}}
	onPractice={(g, c, n, s) => {
		remember(n);
		goto(`/room?practice=1&game=${g}&seats=${s}${configQuery(c)}`);
	}}
/>
