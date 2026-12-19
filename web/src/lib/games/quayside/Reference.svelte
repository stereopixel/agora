<!--
	Quayside's quick reference, the Play page of its rulebook: the live phase track, the deeds and
	tiles of each year for this player count, the business income table, and all 12 trades with
	their tiles. The rules themselves are the Learn page (HowToPlay).
-->
<script lang="ts">
	import StepCards, { type Step } from '#lib/design/rulebook/StepCards.svelte';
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
	import { YEAR_STEPS, yearTrack } from './track.js';

	interface Props {
		players?: number;
		/** This year, 0-based (highlighted when in a live game). */
		year?: number | null;
		/** Current phase (lights the active step when in a live game). */
		phase?: Phase;
		/** Shops of each trade on the board (omitted outside a live game). */
		built?: number[];
	}
	let { players = 4, year = null, phase, built }: Props = $props();

	const years = Array.from({ length: YEARS }, (_, y) => y);
	const sizes = [1, 2, 3, 4, 5, 6];
	const k = marksShort;
	const STEP_TEXT = [
		'Choose which new lot deeds to keep and return the rest.',
		'Buy, sell and swap lots, shops and marks freely with anyone.',
		'Place your shop tiles on your lots, then collect income from every business.'
	] as const;
	const steps = $derived<Step[]>(
		(phase ? yearTrack(phase) : YEAR_STEPS.map((label) => ({ label, state: undefined }))).map(
			(p, i) => ({
				title: p.label,
				text: STEP_TEXT[i] ?? '',
				state: p.state
			})
		)
	);
</script>

<div class="rules">
	{#if steps.length}
		<section>
			<h3>A year, in order</h3>
			<StepCards {steps} />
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
		{#if year !== null}
			<p class="soft">This year is year {year + 1}, lit in the table.</p>
		{/if}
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
					{#if built}
						<span class="built">{built[t.id] ?? 0} built</span>
					{:else}
						<span class="built">full at {t.full}</span>
					{/if}
				</li>
			{/each}
		</ul>
	</section>
</div>

<style>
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
