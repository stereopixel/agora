<!--
	The player's profile: their player card, as the others see it, stays on the left (on top on
	phones); beside it, one of (in `profile/`):
	- Games: how you do in each game, your recent games, what to go for next.
	- Achievements: progress and pins, game by game.
	- Looks: the looks for every game.
	- Edit, opened from the card itself: name, title, motto, avatar, and this browser's data.
	It all lives in this browser; export and import move it to another one. Pure view: the route
	wires it to the profile store and history.
-->
<script lang="ts" module>
	export type ProfileTab = 'overview' | 'achievements' | 'looks' | 'edit';
	/** The tabs; `edit` opens from the card instead. */
	export const PROFILE_TABS: { value: ProfileTab; label: string }[] = [
		{ value: 'overview', label: 'Games' },
		{ value: 'achievements', label: 'Awards' },
		{ value: 'looks', label: 'Looks' }
	];
</script>

<script lang="ts">
	import AppHeader from '#lib/design/AppHeader.svelte';
	import Segmented from '#lib/design/Segmented.svelte';
	import SiteFooter from '#lib/design/SiteFooter.svelte';
	import type { GameId } from '#lib/engine/index.js';
	import { ACHIEVEMENTS } from '#lib/profile/achievements.js';
	import { counts, type HistoryEntry } from '#lib/profile/history.js';
	import type { PublicProfile } from '#lib/profile/clean.js';
	import Achievements from './profile/Achievements.svelte';
	import Collection from './profile/Collection.svelte';
	import EditProfile from './profile/EditProfile.svelte';
	import Games from './profile/Games.svelte';
	import PlayerPass from './profile/PlayerPass.svelte';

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

	const real = $derived(history.filter(counts));
	const numbers = $derived([
		{ label: 'Games', value: real.length },
		{ label: 'Wins', value: real.filter((h) => h.result === 'won').length },
		{ label: `of ${ACHIEVEMENTS.length} earned`, value: earned.length }
	]);
	function show(t: ProfileTab) {
		tab = t;
		onTab?.(t);
	}
</script>

<div class="paper-grain flex min-h-dvh flex-col">
	<AppHeader {home} />

	<main
		class="mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 content-start items-start gap-8 px-4 pt-6 pb-16 md:px-6 lg:grid-cols-[20rem_minmax(0,1fr)] lg:pt-10"
	>
		<div class="lg:sticky lg:top-24">
			<PlayerPass
				{profile}
				{numbers}
				editing={tab === 'edit'}
				onEdit={() => show(tab === 'edit' ? 'overview' : 'edit')}
			/>
		</div>

		<div class="min-w-0">
			{#if tab === 'edit'}
				<h2 class="mb-5 font-brand text-3xl font-extrabold">Edit your card</h2>
				<EditProfile {profile} {earned} {onChange} {onExport} {onImport} {onClear} />
			{:else}
				<Segmented
					class="max-w-xl"
					kind="tabs"
					label="Profile"
					options={PROFILE_TABS}
					value={tab}
					onchange={(v) => show(v as ProfileTab)}
				/>
				<div class="mt-7" role="tabpanel">
					{#if tab === 'overview'}
						<Games {games} {history} {earned} {home} onAchievements={() => show('achievements')} />
					{:else if tab === 'achievements'}
						<Achievements
							{games}
							{earned}
							pins={profile.pins}
							onPins={(pins) => onChange({ pins })}
						/>
					{:else}
						<Collection {games} game={lookGame} {owned} {store} {prices} />
					{/if}
				</div>
			{/if}
		</div>
	</main>

	<footer class="border-t-2 border-rule">
		<SiteFooter class="mx-auto w-full max-w-7xl px-4 py-6 md:px-6" />
	</footer>
</div>
