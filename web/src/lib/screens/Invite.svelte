<!--
	Where an invite link lands: what you're being asked to play, your name, and one button that
	takes a seat. Opening the link alone takes nothing. A typed code knows no game yet. Pure view:
	the join page and the design prototype feed it.
-->
<script lang="ts" module>
	import type { GameId } from '#lib/engine/index.js';

	export interface InviteGame {
		id: GameId;
		name: string;
		blurb: string;
		time: string;
		/** "4 players · first to 100 ends it". */
		details: string;
		expansions: string[];
		/** Its rules page. */
		rules: string;
	}
</script>

<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import AppHeader from '#lib/design/AppHeader.svelte';
	import GameCover from '#lib/design/GameCover.svelte';
	import Icon from '#lib/design/Icon.svelte';
	import ModeTag from '#lib/design/ModeTag.svelte';
	import SiteFooter from '#lib/design/SiteFooter.svelte';
	import { MAX_NAME } from '#lib/profile/clean.js';

	interface Props {
		code: string;
		game?: InviteGame | null;
		/** The player's saved name, if any. */
		name?: string;
		onJoin: (name: string) => void;
		home?: string;
		footer?: Snippet;
	}
	let { code, game = null, name: saved = '', onJoin, home = '/', footer }: Props = $props();

	let name = $state(untrack(() => saved));
	let joining = $state(false);

	function submit(e: SubmitEvent) {
		e.preventDefault();
		joining = true;
		onJoin(name.trim());
	}
</script>

<div class="flex min-h-dvh flex-col">
	<AppHeader {home} />
	<main class="mx-auto w-full max-w-md flex-1 px-4 pt-2 pb-16 sm:pt-8">
		{#if game}
			<div class="panel overflow-hidden">
				<GameCover game={game.id} />
			</div>
		{/if}
		<h1 class="mt-6 text-3xl font-semibold sm:text-4xl">
			{game ? `You're invited to ${game.name}` : `Join table ${code}`}
		</h1>
		{#if game}
			<p class="mt-2 text-sm text-ink-soft">{game.details} · {game.time}</p>
			{#if game.expansions.length}
				<p class="mt-2 flex flex-wrap gap-2">
					{#each game.expansions as x (x)}<ModeTag name={x} />{/each}
				</p>
			{/if}
			<p class="mt-3 leading-relaxed">{game.blurb}</p>
			<a
				href={game.rules}
				target="_blank"
				rel="noopener"
				class="mt-1 inline-flex min-h-11 items-center gap-2 text-sm font-semibold underline underline-offset-4"
			>
				<Icon name="book" size={18} /> How to play
			</a>
		{/if}
		<form class="mt-5 flex flex-col gap-3" onsubmit={submit}>
			<label class="flex flex-col gap-1.5">
				<span class="label">Your name</span>
				<input
					class="field h-13"
					placeholder="Player"
					maxlength={MAX_NAME}
					autocomplete="nickname"
					bind:value={name}
				/>
			</label>
			<button class="btn-primary btn-lg" type="submit" disabled={joining}>Take a seat</button>
		</form>
		<p class="mt-4 text-sm text-ink-soft">
			{#if game}
				Table <span class="font-mono font-semibold tracking-wider">{code}</span> ·
			{/if}
			No account, nothing to install.
		</p>
	</main>
	<SiteFooter>{@render footer?.()}</SiteFooter>
</div>
