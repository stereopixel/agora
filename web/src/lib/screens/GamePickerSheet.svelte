<!--
	Visual game switcher opened from inside the lobby by the host: lets a group switch games
	without leaving the room or sharing a new code.
-->
<script lang="ts">
	import GameCover from '#lib/design/GameCover.svelte';
	import Icon from '#lib/design/Icon.svelte';
	import Sheet from '#lib/design/Sheet.svelte';
	import { gameTime, seatRange, type GameId, type GameInfo } from '#lib/engine/index.js';

	interface Props {
		open: boolean;
		games: (GameInfo & { id: GameId })[];
		current: string;
		/** Seated human players right now (games that cannot hold this many are disabled). */
		humanCount?: number;
		onSelect: (game: GameId) => void;
	}
	let { open = $bindable(), games, current, humanCount = 1, onSelect }: Props = $props();

	function maxPossible(g: GameInfo): number {
		return seatRange(g, g.expansions ?? [])[1];
	}
	const playersLabel = (s: [number, number]) =>
		s[0] === s[1] ? `${s[0]} players` : `${s[0]}–${s[1]} players`;
</script>

<Sheet
	bind:open
	title="Switch game"
	lead="Everyone in the room stays connected with the same code."
	class="game-picker-sheet"
>
	<div class="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Choose a game">
		{#each games as g (g.id)}
			{@const active = g.id === current}
			{@const tooSmall = humanCount > maxPossible(g)}
			<button
				type="button"
				role="radio"
				aria-checked={active}
				disabled={tooSmall}
				class="picker-card group relative flex flex-col overflow-hidden rounded-2xl border text-left transition {active
					? 'border-accent ring-2 ring-accent/35'
					: 'border-line bg-surface hover:border-line-strong'} disabled:cursor-not-allowed disabled:opacity-50"
				onclick={() => {
					if (tooSmall) return;
					onSelect(g.id);
					open = false;
				}}
			>
				<div class="relative aspect-[16/7] w-full overflow-hidden">
					<GameCover game={g.id} class="size-full" />
					<div class="cover-fade" aria-hidden="true"></div>
					{#if active}
						<span
							class="absolute top-2.5 right-2.5 inline-flex items-center gap-1 rounded-full bg-accent px-2.5 py-0.5 text-xs font-bold text-accent-ink shadow-sm"
						>
							<Icon name="check" size={13} /> Current
						</span>
					{:else if g.expansions?.length}
						<span
							class="absolute top-2.5 right-2.5 rounded-full bg-night/75 px-2.5 py-0.5 text-xs font-medium text-on-night ring-1 ring-white/15 backdrop-blur-sm"
						>
							+{g.expansions.length}
							{g.expansions.length === 1 ? 'expansion' : 'expansions'}
						</span>
					{/if}
				</div>
				<div class="flex flex-1 flex-col gap-1.5 p-3.5">
					<div class="flex items-baseline justify-between gap-2">
						<span class="font-brand text-base font-bold text-ink">{g.name}</span>
						<span class="text-xs text-ink-soft">{gameTime(g.minutes)}</span>
					</div>
					<p class="line-clamp-2 text-xs leading-relaxed text-ink-soft">{g.blurb}</p>
					<p class="mt-auto pt-1 text-xs font-medium text-ink-soft">
						{#if tooSmall}
							<span class="text-danger">Max {maxPossible(g)} players ({humanCount} seated)</span>
						{:else}
							{playersLabel(g.seats)}
						{/if}
					</p>
				</div>
			</button>
		{/each}
	</div>
</Sheet>

<style>
	:global(dialog.sheet.game-picker-sheet) {
		width: min(calc(100vw - 2rem), 46rem);
		max-height: 90dvh;
	}
	@media (max-width: 639.98px) {
		:global(dialog.sheet.game-picker-sheet) {
			width: 100%;
		}
	}
	.cover-fade {
		position: absolute;
		inset: 0;
		background: linear-gradient(
			180deg,
			transparent 40%,
			color-mix(in srgb, var(--night) 45%, transparent)
		);
	}
</style>
