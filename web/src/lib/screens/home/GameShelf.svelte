<!-- The games on offer. Play opens a room immediately; clicking the card opens game details. -->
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
</script>

<section id="games" class="scroll-mt-6 py-10 sm:py-14" aria-labelledby="games-title">
	<div class="flex flex-wrap items-end justify-between gap-2">
		<div>
			<h2 id="games-title" class="font-brand text-[1.75rem] font-bold sm:text-[2rem]">
				Pick a game
			</h2>
			<p class="mt-0.5 text-sm text-ink-soft">
				Click Play to open a room — you can customize rules, add bots, or invite friends inside.
			</p>
		</div>
		<p class="text-sm font-medium text-ink-soft">{games.length} games, more on the way</p>
	</div>
	<ul class="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
		{#each games as g (g.id)}
			<li
				class="game relative flex flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-card"
			>
				<div class="relative aspect-[16/9] overflow-hidden">
					<GameCover game={g.id} class="size-full" />
					<div class="cover-scrim" aria-hidden="true"></div>
					{#if g.expansions?.length}
						<span
							class="absolute top-3 right-3 rounded-full bg-night/75 px-2.5 py-0.5 text-xs font-semibold text-on-night ring-1 ring-white/15 backdrop-blur-sm"
						>
							+{g.expansions.length}
							{g.expansions.length === 1 ? 'expansion' : 'expansions'}
						</span>
					{/if}
					<div class="absolute inset-x-3 bottom-2.5 flex flex-wrap gap-1.5">
						<span
							class="inline-flex items-center gap-1 rounded-full bg-night/75 px-2.5 py-0.5 text-xs font-medium text-on-night ring-1 ring-white/15 backdrop-blur-sm"
						>
							<Icon name="users" size={12} />{players(g.seats)}
						</span>
						<span
							class="inline-flex items-center gap-1 rounded-full bg-night/75 px-2.5 py-0.5 text-xs font-medium text-on-night ring-1 ring-white/15 backdrop-blur-sm"
						>
							<Icon name="clock" size={12} />{g.time}
						</span>
					</div>
				</div>
				<div class="flex flex-1 flex-col gap-2 p-4 sm:p-5">
					<h3 class="font-brand text-xl font-bold">
						<!-- the whole card opens the details: this button's area covers it -->
						<button
							class="cover-link flex min-h-11 items-center text-left"
							onclick={() => onOpen(g)}
						>
							{g.name}<span class="sr-only">: details</span>
						</button>
					</h3>
					<p class="flex-1 text-[0.9375rem] leading-relaxed text-ink-soft">{g.blurb}</p>
					<div class="relative z-10 mt-2 flex items-center gap-2 pt-1">
						<button class="btn-accent h-11 flex-1 px-5" onclick={() => onHost(g.id)}>
							<Icon name="play" size={16} /> Play
						</button>
						<button class="btn-secondary h-11 px-4" onclick={() => onOpen(g)}> Details </button>
					</div>
				</div>
			</li>
		{/each}
	</ul>
</section>

<style>
	.game {
		transition:
			transform 0.18s var(--ease-out),
			border-color 0.18s var(--ease-out);
	}
	.game:hover {
		transform: translateY(-3px);
		border-color: var(--line-strong);
	}
	.cover-scrim {
		position: absolute;
		inset: 0;
		background: linear-gradient(
			180deg,
			transparent 45%,
			color-mix(in srgb, var(--night) 65%, transparent) 100%
		);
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
