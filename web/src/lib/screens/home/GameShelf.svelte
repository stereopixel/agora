<!--
	The shelf: every game as a box, the new ones first. With every game shown it is a mosaic (a wide
	box and a tall one, a row of three boxes, then small "tins" in pairs); a filter shows the matching
	games as plain boxes. "Open table" opens a room at once; the name or "Rules" opens its details.
-->
<script lang="ts">
	import type { HomeGame } from '../Home.svelte';
	import GameBox from './GameBox.svelte';

	interface Props {
		games: HomeGame[];
		onHost: (game: string) => void;
		onOpen: (game: HomeGame) => void;
	}
	let { games, onHost, onOpen }: Props = $props();

	const FILTERS = [
		{ id: 'all', label: 'All', test: () => true },
		{ id: 'solo', label: 'Solo', test: (g: HomeGame) => g.seats[0] === 1 },
		{ id: 'quick', label: 'Under an hour', test: (g: HomeGame) => g.minutes[1] <= 60 },
		{ id: 'heavy', label: 'Heavy', test: (g: HomeGame) => g.weight === 'heavy' }
	] as const;
	let filter = $state<(typeof FILTERS)[number]['id']>('all');
	const shelf = $derived([...games.filter((g) => g.fresh), ...games.filter((g) => !g.fresh)]);
	const shown = $derived(shelf.filter(FILTERS.find((f) => f.id === filter)!.test));
	const count = (f: (typeof FILTERS)[number]) => games.filter(f.test).length;

	/** Its box number on the shelf, by its place in the full list. */
	const box = (g: HomeGame) => games.indexOf(g) + 1;
	/** How many are full boxes: two and three, or two and two, so the tins come in pairs. */
	const full = $derived(shown.length % 2 ? 5 : 4);
	const bigs = $derived(filter === 'all' ? shown.slice(0, full) : shown);
	const tins = $derived(filter === 'all' ? shown.slice(full) : []);
	const span = (i: number) =>
		(filter === 'all' &&
			(['md:col-span-7', 'md:col-span-5'][i] ??
				(full === 4
					? 'md:col-span-6'
					: i === 4
						? 'md:col-span-12 lg:col-span-4'
						: 'md:col-span-6 lg:col-span-4'))) ||
		'md:col-span-6 lg:col-span-4';
</script>

<section
	id="games"
	class="mx-auto flex w-full max-w-7xl scroll-mt-20 flex-col gap-7 px-4 py-12 md:px-6"
	aria-labelledby="games-title"
>
	<div class="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
		<div>
			<h2 id="games-title" class="font-brand text-3xl font-extrabold tracking-tight md:text-4xl">
				Off the shelf
			</h2>
			<p class="mt-1 text-sm text-ink-soft">
				{games.length} original boards, each on the same table bar, prompt and rulebook. Open a table
				to set the rules, add bots or invite friends.
			</p>
		</div>
		<div class="flex flex-wrap items-center gap-2" role="group" aria-label="Filter the shelf">
			{#each FILTERS as f (f.id)}
				{@const n = count(f)}
				{#if n}
					<button
						type="button"
						class="chip"
						aria-pressed={filter === f.id}
						onclick={() => (filter = f.id)}
					>
						{f.label} ({n})
					</button>
				{/if}
			{/each}
		</div>
	</div>

	<div class="grid grid-cols-1 items-stretch gap-6 md:grid-cols-12">
		{#each bigs as g, i (g.id)}
			<GameBox
				game={g}
				box={box(g)}
				size={filter === 'all' && i === 0 ? 'wide' : 'box'}
				featured={filter === 'all' && i === 0}
				class={span(i)}
				{onHost}
				{onOpen}
			/>
		{/each}
		{#if tins.length}
			{#each tins as g (g.id)}
				<GameBox game={g} box={box(g)} size="tin" class="md:col-span-6" {onHost} {onOpen} />
			{/each}
		{/if}
	</div>
</section>

<style>
	.chip {
		min-height: 2.75rem;
		padding: 0 0.875rem;
		border: 2px solid var(--rule);
		border-radius: 0.375rem;
		background: var(--surface);
		color: var(--ink);
		font-size: 0.8125rem;
		font-weight: 700;
	}
	.chip:hover {
		background: var(--surface-2);
	}
	.chip[aria-pressed='true'] {
		background: var(--ink);
		color: var(--bg);
	}
</style>
