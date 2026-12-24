<!--
	The home page: the hero (join with a table pass, your unfinished games pinned over the photo),
	the shelf of games (each opens its details), the table bar every game shares, and the questions
	people ask. Pure view: the route and the prototype feed it.
-->
<script lang="ts" module>
	import type { GameId } from '#lib/engine/index.js';

	export interface HomeGame {
		id: GameId;
		name: string;
		blurb: string;
		howItPlays: readonly [string, string, string];
		seats: [number, number];
		minutes: readonly [number, number];
		genre: string;
		weight: 'light' | 'medium' | 'heavy';
		/** Just out: it leads the shelf. */
		fresh?: boolean;
		/** Its expansions (named on its card). */
		expansions?: { id: string; name: string; blurb: string }[];
	}
	export interface Ongoing {
		code: string;
		game: string;
		/** A practice table (you and bots, this browser alone). */
		practice?: boolean;
	}
</script>

<script lang="ts">
	import AppHeader from '#lib/design/AppHeader.svelte';
	import SiteFooter from '#lib/design/SiteFooter.svelte';
	import { runtimeConfig } from '#lib/config.js';
	import Faq from './home/Faq.svelte';
	import GameSheet from './home/GameSheet.svelte';
	import GameShelf from './home/GameShelf.svelte';
	import Hero from './home/Hero.svelte';
	import Rejoin from './home/Rejoin.svelte';
	import TableBar from './home/TableBar.svelte';
	import GameRulebook from './GameRulebook.svelte';
	import type { Snippet } from 'svelte';

	interface Props {
		games: HomeGame[];
		ongoing?: Ongoing[];
		onJoin: (code: string) => void;
		onHost: (game: string) => void;
		onPractice: (game: string) => void;
		onForget?: (code: string) => void;
		home?: string;
		/** Shop items to show off, under the games (only while the store is open). */
		featured?: Snippet;
		footer?: Snippet;
	}
	let {
		games,
		ongoing = [],
		onJoin,
		onHost,
		onPractice,
		onForget,
		home = '/',
		featured,
		footer
	}: Props = $props();

	/** The game whose details are open. */
	let open = $state<HomeGame | null>(null);
	/** The rulebook overlay (opened from game details without leaving the landing page). */
	let rulesOpen = $state(false);
	let rulesGame = $state<GameId | null>(null);
	let rulesExpansion = $state<string | null>(null);
	function openRules(game: GameId, expansion?: string) {
		rulesGame = game;
		rulesExpansion = expansion ?? null;
		rulesOpen = true;
	}
	const store = !!runtimeConfig().store;
</script>

<div class="paper-grain flex min-h-dvh flex-col">
	<AppHeader {home} />

	<main class="flex-1">
		<Hero {onJoin} count={games.length}>
			{#snippet slip()}
				<Rejoin {ongoing} {games} {onPractice} {onForget} />
			{/snippet}
		</Hero>
		<GameShelf {games} {onHost} onOpen={(g) => (open = g)} />
		<TableBar />
		{#if featured}
			<div class="mx-auto w-full max-w-7xl px-4 md:px-6">{@render featured()}</div>
		{/if}
		<Faq {store} />
	</main>

	<footer class="border-t-2 border-rule">
		<SiteFooter class="mx-auto w-full max-w-7xl px-4 py-6 md:px-6">
			{#if footer}{@render footer()}{/if}
		</SiteFooter>
	</footer>
</div>

<GameSheet
	game={open}
	onclose={() => (open = null)}
	onHost={(g) => {
		open = null;
		onHost(g);
	}}
	onPractice={(g) => {
		open = null;
		onPractice(g);
	}}
	onRules={openRules}
/>

<GameRulebook bind:open={rulesOpen} game={rulesGame} expansion={rulesExpansion} />
