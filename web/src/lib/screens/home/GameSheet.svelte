<!--
	A game's details, opened from its box on the shelf: the cover, players and time, its turn in
	three steps, its expansions (when it has any), and straight into a room (with friends, with
	bots, the tutorial, or the full rules).
-->
<script lang="ts">
	import GameCover from '#lib/design/GameCover.svelte';
	import Icon from '#lib/design/Icon.svelte';
	import Sheet from '#lib/design/Sheet.svelte';
	import { gameTime, type GameId } from '#lib/engine/index.js';
	import { hasTutorial } from '#lib/tutorial/registry.js';
	import type { HomeGame } from '../Home.svelte';

	interface Props {
		game: HomeGame | null;
		onclose: () => void;
		onHost: (game: string) => void;
		onPractice: (game: string) => void;
		onRules: (game: GameId, expansion?: string) => void;
	}
	let { game, onclose, onHost, onPractice, onRules }: Props = $props();

	const players = (s: [number, number]) =>
		s[0] === s[1] ? `${s[0]} players` : `${s[0]}–${s[1]} players`;
	const hasExpansions = $derived(!!game?.expansions?.length);
</script>

{#if game}
	<Sheet open title={game.name} lead={game.blurb} {onclose} class="game-sheet">
		<div class="overflow-hidden rounded-lg border-2 border-rule">
			<GameCover game={game.id} class="aspect-[21/9] w-full md:aspect-[3.5/1]" />
		</div>
		<p class="mt-4 flex flex-wrap gap-2">
			<span class="tag"><Icon name="users" size={14} />{players(game.seats)}</span>
			<span class="tag"><Icon name="clock" size={14} />{gameTime(game.minutes)}</span>
			<span class="tag">{game.genre}</span>
		</p>

		<div class={hasExpansions ? 'md:grid md:grid-cols-2 md:gap-6' : ''}>
			<section>
				<h3 class="stamp mt-6 text-ink">How a game goes</h3>
				<ol class="mt-2 grid gap-2 rounded-lg border-2 border-rule bg-bg p-4">
					{#each game.howItPlays as step, i (i)}
						<li class="flex items-start gap-3 text-[0.9375rem] leading-snug">
							<span
								class="grid size-6 shrink-0 place-items-center rounded border-2 border-rule bg-accent font-mono text-xs font-bold text-accent-ink"
							>
								{i + 1}
							</span>
							<span>{step}</span>
						</li>
					{/each}
				</ol>
			</section>
			{#if hasExpansions && game.expansions}
				<section>
					<h3 class="stamp mt-6 text-ink">Expansions</h3>
					<ul class="mt-2 grid gap-2">
						{#each game.expansions as x (x.id)}
							<li class="rounded-lg border-2 border-rule bg-surface px-3.5 py-2.5">
								<button
									type="button"
									class="inline-flex min-h-11 items-center gap-1.5 text-left font-semibold text-link hover:underline"
									onclick={() => onRules(game.id, x.id)}
								>
									{x.name}
								</button>
								<p class="mt-0.5 text-sm leading-relaxed text-ink-soft">{x.blurb}</p>
							</li>
						{/each}
					</ul>
				</section>
			{/if}
		</div>

		{#snippet footer()}
			<div class="flex flex-wrap items-center gap-2">
				<button class="btn-accent" onclick={() => onHost(game.id)}>
					<Icon name="play" size={17} /> Host a table
				</button>
				<button class="btn-secondary" onclick={() => onPractice(game.id)}>
					<Icon name="bot" size={18} /> Practice with bots
				</button>
				{#if hasTutorial(game.id)}
					<a class="btn-secondary" href="/tutorial?game={game.id}">
						<Icon name="book" size={18} /> Tutorial
					</a>
				{/if}
				<button type="button" class="btn-ghost" onclick={() => onRules(game.id)}>
					<Icon name="book" size={17} /> Full rules
				</button>
			</div>
		{/snippet}
	</Sheet>
{/if}

<style>
	:global(dialog.sheet.game-sheet) {
		width: min(calc(100vw - 2rem), 52rem);
		max-height: 92dvh;
	}
	@media (max-width: 639.98px) {
		:global(dialog.sheet.game-sheet) {
			width: 100%;
		}
	}
</style>
