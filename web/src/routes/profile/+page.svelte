<script lang="ts">
	import { onMount } from 'svelte';
	import { replaceState } from '$app/navigation';
	import { page } from '$app/state';
	import { runtimeConfig } from '#lib/config.js';
	import { account } from '#lib/account/account.svelte.js';
	import { isGameId } from '#lib/engine/index.js';
	import { toast } from '#lib/design/toast.svelte.js';
	import { games } from '#lib/engine/index.js';
	import {
		clearGames,
		earnedFrom,
		importGames,
		isEntry,
		listGames,
		type HistoryEntry
	} from '#lib/profile/history.js';
	import { profile, publicProfile, updateProfile } from '#lib/profile/profile.svelte.js';
	import { api } from '#lib/account/api.js';
	import Profile, { PROFILE_TABS, type ProfileTab } from '#lib/screens/Profile.svelte';

	/** Old links: "You" became Edit, "Record" the Games. (Edit has no tab: the card opens it.) */
	const OLD: Record<string, ProfileTab> = { you: 'edit', edit: 'edit', record: 'overview' };
	const asked = page.url.searchParams.get('tab') ?? '';
	let tab = $state<ProfileTab>(
		OLD[asked] ?? PROFILE_TABS.find((t) => t.value === asked)?.value ?? 'overview'
	);
	const g = page.url.searchParams.get('game') ?? '';
	const store = runtimeConfig().store ? '/store' : null;

	const all = games();
	let history = $state<HistoryEntry[]>([]);
	let prices = $state.raw<Record<string, number>>({});
	const earned = $derived(
		earnedFrom(
			history,
			all.map((g) => g.id)
		)
	);
	onMount(() => {
		listGames().then((h) => (history = h));
		// Owned looks and prices, where sales are open.
		if (store) {
			void account.refresh();
			api
				.catalog()
				.then((c) => (prices = c.coins))
				.catch(() => {});
		}
	});

	function download() {
		const data = {
			kind: 'agora-profile',
			profile: publicProfile(),
			history: $state.snapshot(history)
		};
		const url = URL.createObjectURL(
			new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' })
		);
		const a = document.createElement('a');
		a.href = url;
		a.download = 'agora-profile.json';
		a.click();
		setTimeout(() => URL.revokeObjectURL(url), 1000);
	}
	async function upload(file: File) {
		try {
			if (file.size > 2_000_000) throw new Error('too big');
			const data = JSON.parse(await file.text()) as {
				kind?: string;
				profile?: unknown;
				history?: unknown;
			};
			if (data.kind !== 'agora-profile') throw new Error('not a profile');
			updateProfile(data.profile as Partial<typeof profile>);
			if (Array.isArray(data.history)) await importGames(data.history.filter(isEntry));
			history = await listGames();
			toast('Profile imported.');
		} catch {
			toast('That file isn’t an Agora profile.');
		}
	}
</script>

<svelte:head><title>Your profile · Agora</title></svelte:head>

<Profile
	{profile}
	games={all}
	{history}
	{earned}
	bind:tab
	onTab={(t) => replaceState(t === 'overview' ? '/profile' : `/profile?tab=${t}`, {})}
	lookGame={isGameId(g) ? g : undefined}
	{store}
	{prices}
	owned={account.me?.items ?? []}
	onChange={updateProfile}
	onExport={download}
	onImport={upload}
	onClear={async () => {
		await clearGames();
		history = [];
		toast('History cleared.');
	}}
/>
