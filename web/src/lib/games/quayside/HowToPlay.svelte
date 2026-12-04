<!--
	Quayside's rules for players, in plain words (the spec is crates/games/quayside/RULES.md),
	with the reference tables: deeds by year, income by business size, trades by full size.
-->
<script lang="ts">
	import { TRADES, businessIncome, marks } from '#lib/engine/quayside.js';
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
	<section>
		<h3>The goal</h3>
		<p>
			You are a merchant in a harbour town. Over six years, get lots, open shops on them and trade
			with everyone. Whoever has the most money at the end wins; a tie goes to whoever has more
			shops.
		</p>
	</section>

	<section>
		<h3>Each year</h3>
		<ol class="list-decimal space-y-1.5 pl-5">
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
					<td>Dealt</td>
					{#each deeds as [deal], i (i)}<td>{deal}</td>{/each}
				</tr>
				<tr>
					<td>Kept</td>
					{#each deeds as [, keep], i (i)}<td>{keep}</td>{/each}
				</tr>
			</tbody>
		</table>
	</section>

	<section>
		<h3>Trading</h3>
		<p>
			Anything can be traded: lots (built or not), tiles from your hand and money. Make an offer to
			one player saying what you give and what you want. They can accept it, decline it or make a
			counter-offer; you can withdraw it while it waits. When an offer is accepted, everything in it
			moves at once.
		</p>
		<p class="mt-2">
			You can also offer something to anyone, asking for money or tiles of a trade ("lot 23 for 30k,
			who wants it?"). Everyone who would take it says so, and you choose who gets the deal.
		</p>
		<p class="mt-2">
			An offer that can no longer be met, because someone traded away what it asks for, is dropped.
			Trading ends when everyone has said done; making an offer or a deal makes you not done again.
		</p>
	</section>

	<section>
		<h3>Businesses and income</h3>
		<p>
			Shops of one trade that you own on neighbouring lots (sharing a side, in the same block) are
			one business. A business pays more the bigger it is, and most when it is <b>complete</b>:
			exactly its trade's full size. A bigger group counts as complete businesses plus what is left.
			Tiles in hand and empty lots pay nothing. The number on a tile is how many shops complete that
			business.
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
						<td>{n}</td>
						<td>{n < 6 ? marks(businessIncome(n, 7)) : '—'}</td>
						<td class="font-medium">{n >= 3 ? marks(businessIncome(n, n)) : '—'}</td>
					</tr>
				{/each}
			</tbody>
		</table>
		<div class="mt-3 grid grid-cols-4 gap-2">
			{#each [3, 4, 5, 6] as full (full)}
				<div class="rounded-xl bg-surface-2 p-2 text-center">
					<p class="text-xs text-ink-soft">Complete at {full}</p>
					<div class="mt-1.5 flex flex-col items-center gap-1">
						{#each TRADES.filter((t) => t.full === full) as t (t.id)}
							<span class="flex flex-col items-center text-xs">
								<TradeTile trade={t.id} size="sm" />
								{t.name}
							</span>
						{/each}
					</div>
				</div>
			{/each}
		</div>
	</section>

	<section>
		<h3>Money</h3>
		<p>
			Everyone starts with {marks(50_000)}. You only see your own money here, as at a real table
			where it is kept face down.
		</p>
	</section>
</div>
