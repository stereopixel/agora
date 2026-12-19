<!--
	A game's details, opened from its card on the landing: the cover, players and time, how it
	plays in three steps, its expansions (when it has any), and direct entry straight into a room
	(with friends, with bots, tutorial, or full rules).
-->
<script lang="ts">
	import GameCover from '#lib/design/GameCover.svelte';
	import Icon from '#lib/design/Icon.svelte';
	import Sheet from '#lib/design/Sheet.svelte';
	import type { GameId } from '#lib/engine/index.js';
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
		<div class="relative -mx-5 -mt-1 aspect-[21/9] overflow-hidden md:aspect-[3.5/1]">
			<GameCover game={game.id} class="size-full" />
			<div class="sheet-scrim" aria-hidden="true"></div>
		</div>
		<p class="mt-4 flex flex-wrap gap-2 text-sm">
			<span class="tag h-8 px-3 text-sm"><Icon name="users" size={15} />{players(game.seats)}</span>
			<span class="tag h-8 px-3 text-sm"><Icon name="clock" size={15} />{game.time}</span>
			<span class="tag h-8 px-3 text-sm"><Icon name="book" size={15} />Learn while playing</span>
		</p>

		<div class={hasExpansions ? 'md:grid md:grid-cols-2 md:gap-6' : ''}>
			<section>
				<h3 class="mt-6 font-brand text-lg font-bold">How it plays</h3>
				<ol class="mt-3 grid gap-2.5 {hasExpansions ? '' : 'sm:grid-cols-3'}">
					{#each game.howItPlays as step, i (i)}
						<li
							class="rounded-xl border border-line bg-surface-2/60 p-3.5 text-[0.9375rem] leading-snug {hasExpansions
								? 'flex items-start gap-3'
								: ''}"
						>
							<span
								class="{hasExpansions
									? ''
									: 'mb-2'} grid size-7 shrink-0 place-items-center rounded-full bg-accent text-sm font-extrabold text-accent-ink"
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
					<h3 class="mt-6 font-brand text-lg font-bold">Expansions</h3>
					<ul class="mt-3 grid gap-2.5">
						{#each game.expansions as x (x.id)}
							<li class="rounded-xl border border-line bg-surface p-3.5">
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
					<Icon name="play" size={17} /> Play with friends
				</button>
				<button class="btn-secondary" onclick={() => onPractice(game.id)}>
					<Icon name="bot" size={18} /> Play with bots
				</button>
				{#if hasTutorial(game.id)}
					<a class="btn-secondary" href="/tutorial?game={game.id}">
						<Icon name="book" size={18} /> Tutorial
					</a>
				{/if}
				<button type="button" class="btn-ghost" onclick={() => onRules(game.id)}>
					<Icon name="book" size={17} /> Play · Rules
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
	.sheet-scrim {
		position: absolute;
		inset: 0;
		background: linear-gradient(
			180deg,
			transparent 55%,
			color-mix(in srgb, var(--night) 35%, transparent)
		);
	}
</style>
