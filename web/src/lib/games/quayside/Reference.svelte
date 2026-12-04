<!--
	Quayside's player aid: the numbers you'd otherwise look up in the rules. How many deeds and
	tiles each year brings (for this player count), what a business pays, and every trade's size.
	All of it comes from the engine's own tables (`#lib/engine/quayside.ts`).
-->
<script lang="ts">
	import {
		TRADES,
		YEARS,
		businessIncome,
		deedCounts,
		marksShort,
		tilesDrawn
	} from '#lib/engine/quayside.js';
	import TradeTile from './TradeTile.svelte';

	interface Props {
		players: number;
		/** This year, 0-based (highlighted). */
		year: number;
		/** Shops of each trade on the board. */
		built: number[];
	}
	let { players, year, built }: Props = $props();

	const years = Array.from({ length: YEARS }, (_, y) => y);
	const sizes = [1, 2, 3, 4, 5, 6];
	/** "40k", so the income table fits a phone. */
	const k = marksShort;
</script>

<div class="flex flex-col gap-6 text-sm">
	<section>
		<h3 class="font-semibold">A year, in order</h3>
		<ol class="ref-steps mt-2">
			<li>Deeds are dealt; keep some, in secret</li>
			<li>Draw shop tiles</li>
			<li>Trade anything with anyone</li>
			<li>Build in secret; all shops show at once</li>
			<li>Every business pays income</li>
		</ol>
	</section>

	<section>
		<h3 class="font-semibold">Deeds and tiles, {players} players</h3>
		<table class="ref-table mt-2">
			<thead>
				<tr>
					<th scope="col">Year</th>
					{#each years as y (y)}
						<th scope="col" class:now={y === year} aria-current={y === year ? 'step' : undefined}>
							{y + 1}
						</th>
					{/each}
				</tr>
			</thead>
			<tbody>
				<tr>
					<th scope="row">Deeds dealt</th>
					{#each years as y (y)}<td class:now={y === year}>{deedCounts(players, y)[0]}</td>{/each}
				</tr>
				<tr>
					<th scope="row">Keep</th>
					{#each years as y (y)}<td class:now={y === year}>{deedCounts(players, y)[1]}</td>{/each}
				</tr>
				<tr>
					<th scope="row">Tiles drawn</th>
					{#each years as y (y)}<td class:now={y === year}>{tilesDrawn(players, y)}</td>{/each}
				</tr>
			</tbody>
		</table>
	</section>

	<section>
		<h3 class="font-semibold">Income per business</h3>
		<table class="ref-table mt-2">
			<thead>
				<tr>
					<th scope="col">Shops</th>
					{#each sizes as n (n)}<th scope="col">{n}</th>{/each}
				</tr>
			</thead>
			<tbody>
				<tr>
					<th scope="row">Not full</th>
					{#each sizes as n (n)}
						<td>{n < 6 ? k(businessIncome(n, 6)) : '–'}</td>
					{/each}
				</tr>
				<tr>
					<th scope="row">Full</th>
					{#each sizes as n (n)}
						<td class="full">{n >= 3 ? k(businessIncome(n, n)) : '–'}</td>
					{/each}
				</tr>
			</tbody>
		</table>
		<p class="mt-2 text-xs text-ink-soft">
			A business is your shops of one trade touching side by side. It's full at its trade's size;
			more shops than that make a second business. Every business pays at the end of each year.
		</p>
	</section>

	<section>
		<h3 class="font-semibold">Trades, by size when full</h3>
		<ul class="mt-2 grid grid-cols-1 gap-y-1.5 sm:grid-cols-2 sm:gap-x-4 lg:grid-cols-1">
			{#each TRADES as t (t.id)}
				<li class="flex items-center gap-2">
					<TradeTile trade={t.id} size="sm" />
					<span class="min-w-0 flex-1 truncate">{t.name}</span>
					<span class="text-xs text-ink-soft tabular-nums">{built[t.id] ?? 0} built</span>
				</li>
			{/each}
		</ul>
	</section>
</div>

<style>
	.full {
		font-weight: 600;
	}
</style>
