<!--
	The player's profile: a banner with who the others see at the table, then four tabs (in
	`profile/`):
	- Overview: the games you play and your recent games.
	- Achievements: progress and pins.
	- Collection: the looks for every game.
	- Edit: name, title, motto, avatar, and this browser's data.
	It all lives in this browser; export and import move it to another one. Pure view: the route
	wires it to the profile store and history.
-->
<script lang="ts" module>
	export type ProfileTab = 'overview' | 'achievements' | 'looks' | 'edit';
	export const PROFILE_TABS: { value: ProfileTab; label: string }[] = [
		{ value: 'overview', label: 'Overview' },
		{ value: 'achievements', label: 'Achievements' },
		{ value: 'looks', label: 'Collection' },
		{ value: 'edit', label: 'Edit' }
	];
</script>

<script lang="ts">
	import AppHeader from '#lib/design/AppHeader.svelte';
	import Segmented from '#lib/design/Segmented.svelte';
	import SiteFooter from '#lib/design/SiteFooter.svelte';
	import type { GameId } from '#lib/engine/index.js';
	import { ACHIEVEMENTS } from '#lib/profile/achievements.js';
	import type { HistoryEntry } from '#lib/profile/history.js';
	import type { PublicProfile } from '#lib/profile/clean.js';
	import Achievements from './profile/Achievements.svelte';
	import Collection from './profile/Collection.svelte';
	import EditProfile from './profile/EditProfile.svelte';
	import Overview from './profile/Overview.svelte';
	import ProfileBanner from './profile/ProfileBanner.svelte';

	interface Props {
		profile: PublicProfile;
		games: { id: GameId; name: string; expansions?: { id: string; name: string }[] }[];
		history: HistoryEntry[];
		/** Achievement ids this browser holds. */
		earned: string[];
		tab?: ProfileTab;
		onTab?: (tab: ProfileTab) => void;
		/** The game the Collection tab opens on. */
		lookGame?: GameId;
		/** Items this browser's account owns, and the shop (null while sales are off). */
		owned?: string[];
		store?: string | null;
		/** Coin prices by item id, for looks you don't own. */
		prices?: Readonly<Record<string, number>>;
		onChange: (change: Partial<PublicProfile>) => void;
		onExport?: () => void;
		onImport?: (file: File) => void;
		onClear?: () => void;
		home?: string;
	}
	let {
		profile,
		games,
		history,
		earned,
		tab = $bindable('overview'),
		onTab,
		lookGame,
		owned = [],
		store = null,
		prices = {},
		onChange,
		onExport,
		onImport,
		onClear,
		home = '/'
	}: Props = $props();

	const real = $derived(history.filter((h) => !h.practice && h.result !== 'void'));
	const numbers = $derived([
		{ label: 'Games', value: real.length },
		{ label: 'Wins', value: real.filter((h) => h.result === 'won').length },
		{ label: 'Achievements', value: `${earned.length}/${ACHIEVEMENTS.length}` }
	]);
</script>

<AppHeader {home} />

<main class="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-8">
	<div class="pt-2 sm:pt-6"><ProfileBanner {profile} {numbers} /></div>

	<Segmented
		class="mt-6 max-w-xl"
		kind="tabs"
		label="Profile"
		options={PROFILE_TABS}
		bind:value={tab}
		onchange={(v) => onTab?.(v as ProfileTab)}
	/>

	<div class="mt-7" role="tabpanel">
		{#if tab === 'overview'}
			<Overview {games} {history} {home} />
		{:else if tab === 'achievements'}
			<Achievements {games} {earned} pins={profile.pins} onPins={(pins) => onChange({ pins })} />
		{:else if tab === 'looks'}
			<Collection {games} game={lookGame} {owned} {store} {prices} />
		{:else}
			<EditProfile {profile} {earned} {onChange} {onExport} {onImport} {onClear} />
		{/if}
	</div>
</main>

<footer class="mx-auto w-full max-w-6xl px-4 sm:px-8">
	<SiteFooter class="border-t border-line py-6" />
</footer>
