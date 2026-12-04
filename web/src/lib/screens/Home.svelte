<!--
	The home page: a board in the middle of the table, join with a code or host (the two things
	people come to do), unfinished games to get back to, and the games on offer. Pure view: the
	route and the prototype feed it.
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
		expansions?: { id: string; name: string }[];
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
	import HeroBoard from '#lib/design/hero/HeroBoard.svelte';
	import SiteFooter from '#lib/design/SiteFooter.svelte';
	import GameShelf from './home/GameShelf.svelte';
	import JoinBar from './home/JoinBar.svelte';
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
		footer
	}: Props = $props();

	const gameName = (id: string) => games.find((g) => g.id === id)?.name ?? id;
</script>

<AppHeader {home} />

<main class="mx-auto w-full max-w-6xl px-4 sm:px-8">
	<section class="pt-4 pb-6 text-center md:pt-8">
		<h1 class="text-[2.5rem] leading-[1.05] font-semibold sm:text-[3.5rem]">
			Game night, around one board
		</h1>
		<p class="mx-auto mt-3 max-w-xl text-lg leading-relaxed text-ink-soft">
			Board games with friends, right in your browser. Share a code, take a seat, no account needed,
			and nobody can cheat.
		</p>

		<div class="mx-auto max-w-md">
			<Rejoin {ongoing} {gameName} {onForget} />
		</div>

		<HeroBoard class="mx-auto mt-4 max-w-[40rem]" />

		<!-- no game: the player picks one first -->
		<div class="relative mt-2 text-left">
			<JoinBar {onJoin} onHost={() => onHost()} onPractice={() => onPractice()} />
		</div>
	</section>

	<GameShelf {games} {onHost} {onPractice} />
	<Points />
</main>

<footer class="mx-auto w-full max-w-6xl px-4 sm:px-8">
	<SiteFooter class="border-t border-line py-6">
		{#if footer}{@render footer()}{/if}
	</SiteFooter>
</footer>
