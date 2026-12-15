<!--
	A game's details, opened from its card on the landing: the cover, players and time, how it
	plays in three steps, its expansions, and the ways in (host, bots, the full rules).
-->
<script lang="ts">
	import GameCover from '#lib/design/GameCover.svelte';
	import Icon from '#lib/design/Icon.svelte';
	import Sheet from '#lib/design/Sheet.svelte';
	import type { HomeGame } from '../Home.svelte';
	import { HOW_IT_PLAYS } from './howto.js';

	interface Props {
		game: HomeGame | null;
		onclose: () => void;
		onHost: (game: string) => void;
		onPractice: (game: string) => void;
	}
	let { game, onclose, onHost, onPractice }: Props = $props();

	const players = (s: [number, number]) =>
		s[0] === s[1] ? `${s[0]} players` : `${s[0]}–${s[1]} players`;
</script>

{#if game}
	<Sheet open title={game.name} lead={game.blurb} {onclose} class="game-sheet">
		<GameCover game={game.id} class="-mx-5 -mt-1 aspect-[21/9] md:aspect-[4/1]" />
		<p class="mt-4 flex flex-wrap gap-2 text-sm">
			<span class="tag h-8 px-3 text-sm"><Icon name="users" size={15} />{players(game.seats)}</span>
			<span class="tag h-8 px-3 text-sm"><Icon name="clock" size={15} />{game.time}</span>
			<span class="tag h-8 px-3 text-sm"><Icon name="book" size={15} />Learn while playing</span>
		</p>

		<div class="md:grid md:grid-cols-2 md:gap-6">
			<section>
				<h3 class="mt-6 font-brand text-lg font-bold">How it plays</h3>
				<ol class="mt-3 grid gap-2.5 sm:grid-cols-3 md:grid-cols-1">
					{#each HOW_IT_PLAYS[game.id] as step, i (i)}
						<li
							class="rounded-xl bg-surface-2 p-3.5 text-[0.9375rem] leading-snug md:flex md:items-start md:gap-3"
						>
							<span
								class="mb-2 grid size-7 shrink-0 place-items-center rounded-full bg-accent text-sm font-extrabold text-accent-ink md:mb-0"
							>
								{i + 1}
							</span>
							{step}
						</li>
					{/each}
				</ol>
			</section>
			<section>
				<h3 class="mt-6 font-brand text-lg font-bold">Expansions</h3>
				{#if game.expansions?.length}
					<ul class="mt-3 grid gap-2">
						{#each game.expansions as x (x.id)}
							<li class="rounded-xl border border-line p-3.5">
								<a
									class="inline-flex min-h-11 items-center font-semibold text-link hover:underline"
									href="/rules?game={game.id}&expansion={x.id}"
								>
									{x.name}
								</a>
								<p class="mt-0.5 text-[0.9375rem] text-ink-soft">{x.blurb}</p>
							</li>
						{/each}
					</ul>
				{:else}
					<p class="mt-2 text-ink-soft">None yet.</p>
				{/if}
			</section>
		</div>

		{#snippet footer()}
			{#if !game.soon}
				<div class="flex flex-wrap gap-2">
					<button class="btn-accent" onclick={() => onHost(game.id)}>Host a table</button>
					<button class="btn-secondary" onclick={() => onPractice(game.id)}>
						<Icon name="bot" size={18} /> Play with bots
					</button>
					<a class="btn-ghost" href="/rules?game={game.id}">Full how to play</a>
				</div>
			{/if}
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
