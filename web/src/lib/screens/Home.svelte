<!--
	The home page: a night hero (join with a code or host, the two things people come to do, and
	unfinished games to get back to), the games on offer (each opens its details), why it's fun,
	and the questions people ask. Pure view: the route and the prototype feed it.
-->
<script lang="ts" module>
	import type { GameId } from '#lib/engine/index.js';

	export interface HomeGame {
		id: GameId;
		name: string;
		blurb: string;
		seats: [number, number];
		time: string;
		/** Not playable yet. */
		soon?: boolean;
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
	import Points from './home/Points.svelte';
	import Rejoin from './home/Rejoin.svelte';
	import type { Snippet } from 'svelte';

	interface Props {
		games: HomeGame[];
		ongoing?: Ongoing[];
		onJoin: (code: string) => void;
		onHost: (game?: string) => void;
		/** No game: the player picks one (and its expansions) first. */
		onPractice: (game?: string) => void;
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

	const gameName = (id: string) => games.find((g) => g.id === id)?.name ?? id;
	/** The game whose details are open. */
	let open = $state<HomeGame | null>(null);
	const store = !!runtimeConfig().store;
</script>

<AppHeader {home} />

<Hero {onJoin} onHost={() => onHost()} onPractice={() => onPractice()}>
	{#snippet resume()}
		{#if ongoing.length}<Rejoin {ongoing} {gameName} {onForget} />{/if}
	{/snippet}
</Hero>

<main class="mx-auto w-full max-w-6xl px-4 sm:px-8">
	<GameShelf {games} {onHost} onOpen={(g) => (open = g)} />
	<Points />
	{#if featured}{@render featured()}{/if}
	<Faq {store} />
</main>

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
/>

<footer class="mx-auto w-full max-w-6xl px-4 sm:px-8">
	<SiteFooter class="border-t border-line py-6">
		{#if footer}{@render footer()}{/if}
	</SiteFooter>
</footer>
