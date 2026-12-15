<!-- The games on offer. A card opens the game's details; Play hosts it straight away. -->
<script lang="ts">
	import GameCover from '#lib/design/GameCover.svelte';
	import Icon from '#lib/design/Icon.svelte';
	import type { HomeGame } from '../Home.svelte';

	interface Props {
		games: HomeGame[];
		onHost: (game: string) => void;
		onOpen: (game: HomeGame) => void;
	}
	let { games, onHost, onOpen }: Props = $props();

	const players = (s: [number, number]) =>
		s[0] === s[1] ? `${s[0]} players` : `${s[0]}–${s[1]} players`;
	const live = $derived(games.filter((g) => !g.soon).length);
</script>

<section class="py-10 sm:py-14" aria-labelledby="games-title">
	<div class="flex flex-wrap items-end justify-between gap-2">
		<h2 id="games-title" class="font-brand text-[1.75rem] font-bold">Pick a game</h2>
		<p class="text-ink-soft">{live} games, more on the way</p>
	</div>
	<ul class="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
		{#each games as g (g.id)}
			<li
				class="game relative flex flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-card"
			>
				<GameCover game={g.id} class="aspect-[16/9] {g.soon ? 'saturate-50' : ''}" />
				<div class="flex flex-1 flex-col gap-2 p-4">
					<h3 class="font-brand text-lg font-bold">
						<!-- the whole card opens the details: this button's area covers it -->
						<button
							class="cover-link flex min-h-11 items-center text-left"
							onclick={() => onOpen(g)}
						>
							{g.name}<span class="sr-only">: details</span>
						</button>
					</h3>
					<p class="flex-1 text-[0.9375rem] leading-relaxed text-ink-soft">{g.blurb}</p>
					{#if g.soon}
						<span class="tag self-start">Soon</span>
					{:else}
						<p class="flex flex-wrap gap-1.5">
							<span class="tag"><Icon name="users" size={13} />{players(g.seats)}</span>
							<span class="tag"><Icon name="clock" size={13} />{g.time}</span>
						</p>
						<div class="relative z-10 mt-1 flex items-center gap-2">
							<button class="btn-accent h-11 px-5" onclick={() => onHost(g.id)}>Play</button>
							<button class="btn-ghost h-11 text-link" onclick={() => onOpen(g)}>
								How to play
							</button>
						</div>
					{/if}
				</div>
			</li>
		{/each}
	</ul>
</section>

<style>
	.game {
		transition: transform 0.15s var(--ease-out);
	}
	.game:hover {
		transform: translateY(-3px);
	}
	.cover-link::after {
		content: '';
		position: absolute;
		inset: 0;
	}
	.cover-link:focus-visible {
		outline: none;
	}
	.game:has(.cover-link:focus-visible) {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
</style>
