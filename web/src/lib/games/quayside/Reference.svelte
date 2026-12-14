<!--
	Quayside's quick reference, the Play page of its rulebook: the live phase track, the deeds and
	tiles of each year for this player count, the business income table, and all 12 trades with
	their tiles. The rules themselves are the Learn page (HowToPlay).
-->
<script lang="ts">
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
	import TradeTile from './TradeTile.svelte';
	import { yearTrack } from './track.js';

	interface Props {
		players: number;
		/** This year, 0-based (highlighted). */
		year: number;
		/** Current phase (lights the active step). */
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

<div class="rules">
	{#if phases.length}
		<section>
			<h3>A year, in order</h3>
			<div class="plate track">
				<PhaseTrack {phases} />
			</div>
		</section>
	{/if}

	<section>
		<h3>Deeds &amp; tiles ({players} players)</h3>
		<table>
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
		<p class="soft">This year is year {year + 1}, lit in the table.</p>
	</section>

	<section>
		<h3>Income per business</h3>
		<table>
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
		<p class="example">
			A business is your shops of one trade touching side by side. It's full at its trade's size;
			more shops than that make a second business. Every business pays at the end of each year.
		</p>
	</section>

	<section>
		<h3>Trades, by size when full</h3>
		<ul class="plain trades">
			{#each TRADES as t (t.id)}
				<li>
					<TradeTile trade={t.id} size="sm" />
					<span class="name">{t.name}</span>
					<span class="built">{built[t.id] ?? 0} built</span>
				</li>
			{/each}
		</ul>
	</section>
</div>

<style>
	.track {
		width: fit-content;
		max-width: 100%;
		border-radius: 0.6rem;
		padding: 0.6rem 0.75rem;
	}
	.now {
		background: var(--accent-soft);
		font-weight: 700;
	}
	.full {
		font-weight: 700;
	}
	.soft {
		margin-top: 0.4em;
		font-size: 0.9em;
		color: var(--ink-soft);
	}
	.trades {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(15rem, 1fr));
		gap: 0.5rem 1.25rem;
	}
	.trades li {
		display: flex;
		align-items: center;
		gap: 0.6rem;
	}
	.name {
		min-width: 0;
		flex: 1;
	}
	.built {
		font-size: 0.85em;
		font-variant-numeric: tabular-nums;
		color: var(--ink-soft);
	}
</style>
