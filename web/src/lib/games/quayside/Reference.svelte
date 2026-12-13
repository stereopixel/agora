<!--
	Quayside's two-faced reference card (M16 `FlipCard`): Play holds the live phase track, the
	deeds/tiles table for this player count, the business income table, and all 12 trades with their
	pixel-art tiles; Learn holds the rules (`HowToPlay`).
-->
<script lang="ts">
	import FlipCard from '#lib/design/FlipCard.svelte';
	import PhaseTrack from '#lib/design/table/PhaseTrack.svelte';
	import {
		TRADES,
		YEARS,
		businessIncome,
		deedCounts,
		marksShort,
		tilesDrawn,
		type Phase
	} from '#lib/engine/quayside.js';
	import HowToPlay from './HowToPlay.svelte';
	import TradeTile from './TradeTile.svelte';
	import { yearTrack } from './track.js';

	interface Props {
		players: number;
		/** This year, 0-based (highlighted). */
		year: number;
		/** Current phase (lights the active step on the Play face). */
		phase?: Phase;
		/** Shops of each trade on the board. */
		built: number[];
	}
	let { players, year, phase = 'trading', built }: Props = $props();

	const years = Array.from({ length: YEARS }, (_, y) => y);
	const sizes = [1, 2, 3, 4, 5, 6];
	const k = marksShort;
	const phases = $derived(yearTrack(phase));
</script>

<FlipCard
	title="Quayside"
	subtitle="Harbour ledger · Year {year + 1} of {YEARS}"
	cloth="var(--plate-sunk)"
	labels={['Play', 'Learn']}
>
	{#snippet front()}
		<div class="flex flex-col gap-5 text-sm">
			{#if phases.length}
				<section>
					<h3 class="font-display text-xs font-semibold uppercase tracking-wide">A year, in order</h3>
					<div class="mt-2">
						<PhaseTrack {phases} />
					</div>
				</section>
			{/if}

			<section>
				<h3 class="font-display text-xs font-semibold uppercase tracking-wide">
					Deeds &amp; tiles ({players} players)
				</h3>
				<table class="ref-table mt-2">
					<thead>
						<tr>
							<th scope="col">Year</th>
							{#each years as y (y)}
								<th
									scope="col"
									class="num"
									class:now={y === year}
									aria-current={y === year ? 'step' : undefined}
								>
									{y + 1}
								</th>
							{/each}
						</tr>
					</thead>
					<tbody>
						<tr>
							<th scope="row">Deeds dealt</th>
							{#each years as y (y)}<td class="num" class:now={y === year}>{deedCounts(players, y)[0]}</td>{/each}
						</tr>
						<tr>
							<th scope="row">Keep</th>
							{#each years as y (y)}<td class="num" class:now={y === year}>{deedCounts(players, y)[1]}</td>{/each}
						</tr>
						<tr>
							<th scope="row">Tiles drawn</th>
							{#each years as y (y)}<td class="num" class:now={y === year}>{tilesDrawn(players, y)}</td>{/each}
						</tr>
					</tbody>
				</table>
			</section>

			<section>
				<h3 class="font-display text-xs font-semibold uppercase tracking-wide">Income per business</h3>
				<table class="ref-table mt-2">
					<thead>
						<tr>
							<th scope="col">Shops</th>
							{#each sizes as n (n)}<th scope="col" class="num">{n}</th>{/each}
						</tr>
					</thead>
					<tbody>
						<tr>
							<th scope="row">Not full</th>
							{#each sizes as n (n)}
								<td class="num">{n < 6 ? k(businessIncome(n, 6)) : '–'}</td>
							{/each}
						</tr>
						<tr>
							<th scope="row">Full</th>
							{#each sizes as n (n)}
								<td class="full num">{n >= 3 ? k(businessIncome(n, n)) : '–'}</td>
							{/each}
						</tr>
					</tbody>
				</table>
				<p class="mt-2 text-xs opacity-80">
					A business is your shops of one trade touching side by side. It's full at its trade's
					size; more shops than that make a second business. Every business pays at the end of each
					year.
				</p>
			</section>

			<section>
				<h3 class="font-display text-xs font-semibold uppercase tracking-wide">
					Trades, by size when full
				</h3>
				<ul class="mt-2 grid grid-cols-1 gap-y-1.5 sm:grid-cols-2 sm:gap-x-4">
					{#each TRADES as t (t.id)}
						<li class="flex items-center gap-2">
							<TradeTile trade={t.id} size="sm" />
							<span class="min-w-0 flex-1 truncate">{t.name}</span>
							<span class="num text-xs opacity-80">{built[t.id] ?? 0} built</span>
						</li>
					{/each}
				</ul>
			</section>
		</div>
	{/snippet}

	{#snippet back()}
		<HowToPlay />
	{/snippet}
</FlipCard>

<style>
	.full {
		font-weight: 700;
	}
</style>
