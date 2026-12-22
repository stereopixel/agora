<!--
	Quayside's rules for players, in plain words (the spec is crates/games/quayside/RULES.md),
	written with the shared rule parts (`design/rulebook`): each rule with a picture of what it
	speaks of, drawn with the table's own symbols (`symbols.ts`, `TradeTile`), and the reference
	tables: deeds by year, income by business size, trades by full size.
-->
<script lang="ts">
	import { TRADES, businessIncome, marks } from '#lib/engine/quayside.js';
	import Icon from '#lib/design/Icon.svelte';
	import Sym from '#lib/design/Sym.svelte';
	import Callout from '#lib/design/rulebook/Callout.svelte';
	import Example from '#lib/design/rulebook/Example.svelte';
	import Rule from '#lib/design/rulebook/Rule.svelte';
	import { QS } from './symbols.js';
	import TradeTile from './TradeTile.svelte';

	interface Props {
		/** Players at this table, for the deeds table. */
		seats?: number;
	}
	let { seats = 4 }: Props = $props();

	/** R3.1: [deal, keep] in year 1, years 2–3, years 4–6. */
	const DEEDS: Record<number, [number, number][]> = {
		3: [
			[7, 5],
			[6, 4],
			[6, 4]
		],
		4: [
			[6, 4],
			[5, 3],
			[5, 3]
		],
		5: [
			[5, 3],
			[5, 3],
			[4, 2]
		]
	};
	const deeds = $derived(DEEDS[seats] ?? DEEDS[4]);
</script>

<div class="rules">
	<Rule
		title="The goal"
		lead="Six years in a harbour town. The most money at the end wins; a tie goes to whoever has more shops."
	>
		<p>
			You are a merchant. Get lots, open shops on them and trade with everyone: shops of one trade
			side by side make a business, and businesses pay every year.
		</p>
	</Rule>

	<Rule title="Each year" lead="Five steps, everyone at once.">
		{#snippet art()}
			<span class="steps-art">
				<Sym set={QS} of="lot" seat={0} size={30} />
				<TradeTile trade={0} size="sm" />
				<Icon name="swap" size={26} />
				<Sym set={QS} of="shop" seat={0} size={30} />
				<Sym set={QS} of="money" size={30} />
			</span>
		{/snippet}
		<ol>
			<li>
				<b>Deeds.</b> You are dealt deeds in secret and keep some of them. Everyone chooses at once, then
				the kept deeds are shown and those lots become yours. The rest go back for later years.
			</li>
			<li>
				<b>Shop tiles.</b> Everyone draws shop tiles. Tiles are face up: everyone sees what everyone holds.
			</li>
			<li><b>Trading.</b> Everyone trades at once (below), then says done.</li>
			<li>
				<b>Building.</b> Put tiles from your hand on your own empty lots, as many as you like. A shop
				never moves once built.
			</li>
			<li><b>Income.</b> Every business you own pays you.</li>
		</ol>
		<table>
			<thead>
				<tr>
					<th>{seats} players</th>
					<th>Year 1</th>
					<th>Years 2–3</th>
					<th>Years 4–6</th>
				</tr>
			</thead>
			<tbody>
				<tr>
					<th scope="row">Dealt</th>
					{#each deeds as [deal], i (i)}<td>{deal}</td>{/each}
				</tr>
				<tr>
					<th scope="row">Kept</th>
					{#each deeds as [, keep], i (i)}<td>{keep}</td>{/each}
				</tr>
			</tbody>
		</table>
	</Rule>

	<Rule
		title="Trading"
		lead="Anything can be traded: lots, built or not, tiles from your hand and money."
	>
		{#snippet art()}
			<span class="swap-art">
				<span class="flex items-center gap-1"><TradeTile trade={4} size="md" /></span>
				<Icon name="swap" size={24} />
				<span class="flex items-center gap-1">
					<TradeTile trade={0} size="md" />
					<Sym set={QS} of="money" size={26} />
				</span>
			</span>
		{/snippet}
		<p>
			Make an offer to one player saying what you give and what you want. They can accept it,
			decline it or make a counter-offer; you can withdraw it while it waits. When an offer is
			accepted, everything in it moves at once.
		</p>
		<Example title="To anyone">
			<p>
				“Lot 23 for 30k, who wants it?” Everyone who would take it says so, and you choose who gets
				the deal. An offer to anyone asks only for money or tiles of a trade.
			</p>
		</Example>
		<p>
			An offer that can no longer be met, because someone traded away what it asks for, is dropped.
			Trading ends when everyone has said done; making an offer or a deal makes you not done again.
		</p>
	</Rule>

	<Rule
		title="Businesses and income"
		lead="Shops of one trade you own on neighbouring lots are one business. The bigger, the more it pays."
	>
		{#snippet art()}
			<span
				class="block-art"
				role="img"
				aria-label="Three bakeries side by side: one business of 3"
			>
				{#each [0, 0, null, null, 0, 1] as t, i (i)}
					<span class="cell" class:in={i === 0 || i === 1 || i === 4}>
						{#if t !== null}<TradeTile trade={t} size="sm" />{/if}
					</span>
				{/each}
			</span>
		{/snippet}
		<p>
			Neighbours share a side, in the same block. A business pays most when it is
			<b>complete</b>: exactly its trade's full size, the number on its tiles. A bigger group counts
			as complete businesses plus what is left. Tiles in hand and empty lots pay nothing.
		</p>
		<table>
			<thead>
				<tr>
					<th>Shops</th>
					<th>Pays</th>
					<th>Complete</th>
				</tr>
			</thead>
			<tbody>
				{#each [1, 2, 3, 4, 5, 6] as n (n)}
					<tr>
						<th scope="row">{n}</th>
						<td>{n < 6 ? marks(businessIncome(n, 7)) : '—'}</td>
						<td class="font-semibold">{n >= 3 ? marks(businessIncome(n, n)) : '—'}</td>
					</tr>
				{/each}
			</tbody>
		</table>
		<h4>Complete at</h4>
		<div class="fulls">
			{#each [3, 4, 5, 6] as full (full)}
				<div class="full">
					<p class="full-n">{full}</p>
					<div class="flex flex-col items-start gap-1.5">
						{#each TRADES.filter((t) => t.full === full) as t (t.id)}
							<span class="flex items-center gap-1.5 text-[0.8em] font-semibold">
								<TradeTile trade={t.id} size="sm" />
								{t.name}
							</span>
						{/each}
					</div>
				</div>
			{/each}
		</div>
	</Rule>

	<Rule title="Money" lead="Everyone starts with {marks(50_000)}.">
		<Callout>
			<p>
				You only see your own money here, as at a real table where it is kept face down. At the end,
				the results show everyone's, year by year.
			</p>
		</Callout>
	</Rule>
</div>

<style>
	.steps-art {
		display: grid;
		grid-template-columns: repeat(5, auto);
		align-items: center;
		gap: 0.4rem;
		color: var(--ink);
	}
	.swap-art {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		color: var(--ink);
	}
	/* a block of six lots: the three bakeries side by side are one business */
	.block-art {
		display: grid;
		grid-template-columns: repeat(3, 2.6rem);
		gap: 0.2rem;
		border-radius: 0.4rem;
		background: var(--qs-pavement);
		padding: 0.25rem;
	}
	.cell {
		display: grid;
		height: 2.6rem;
		place-items: center;
		border-radius: 0.25rem;
		background: var(--qs-lot);
	}
	.cell.in {
		outline: 2.5px solid var(--seat-0);
		outline-offset: -1px;
	}
	/* two by two: the column beside a rule's picture is narrow */
	.fulls {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.6em;
	}
	.full {
		display: grid;
		align-content: start;
		gap: 0.4em;
		border: 2px solid var(--rule);
		border-radius: 0.5rem;
		background: var(--surface);
		padding: 0.5em 0.6em 0.6em;
		box-shadow: 3px 3px 0 var(--shadow-ink);
	}
	.full-n {
		font-family: var(--font-brand);
		font-size: 1.6em;
		font-weight: 800;
		line-height: 1;
	}
</style>
