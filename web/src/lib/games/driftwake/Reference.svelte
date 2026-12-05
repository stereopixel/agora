<!-- Driftwake's player aid: the cards, the dice, hired hands and solo ranks, from the engine's tables. -->
<script lang="ts">
	import Glyph from './Glyph.svelte';
	import { KINDS, KIND_NAME, KIND_TEXT, MAKER_NAME, RULES, reqOfKind } from './data.js';

	const count = (list: [string, number][], k: string) => list.find(([x]) => x === k)?.[1] ?? 0;
	const sortedShipParts = [...RULES.shipParts].sort(
		(a, b) => a.cost - b.cost || a.name.localeCompare(b.name)
	);
	const sortedCrew = [...RULES.crew].sort(
		(a, b) => a.cost - b.cost || a.name.localeCompare(b.name)
	);
	const faces = RULES.dieFaces.join(', ');
</script>

<div class="flex flex-col gap-6 text-sm">
	<section>
		<h3 class="font-semibold">Action cards</h3>
		<table class="ref-table mt-2">
			<thead>
				<tr><th>Card</th><th>Does</th><th>Start</th><th>Supply</th></tr>
			</thead>
			<tbody>
				{#each KINDS as k (k)}
					<tr>
						<th scope="row">
							<span class="flex items-center gap-1">
								<Glyph name={reqOfKind(k) ?? 'miss'} size={14} tone />{KIND_NAME[k]}
							</span>
						</th>
						<td>{KIND_TEXT[k]}</td>
						<td>{count(RULES.startDeck, k)}</td>
						<td>{count(RULES.supply, k)}</td>
					</tr>
				{/each}
			</tbody>
		</table>
		<p class="mt-1 text-xs text-ink-soft">
			Every card played costs 1 Action; you start each contract with 1. You start with {RULES.startCredits}
			Credits and draw up to {RULES.hand} cards ({RULES.wideHand} with Wide Rack).
		</p>
	</section>
	<section>
		<h3 class="font-semibold">Hazard dice</h3>
		<p class="mt-1">
			Faces {faces}. Each hazard not blocked by a Shield (or negated) costs its holder 1 Prestige,
			success or not.
		</p>
	</section>
	{#if RULES.mercDeck.length}
		<section>
			<h3 class="font-semibold">Hired hands (two players, solo)</h3>
			<p class="mt-1">
				Only the Mission Leader hires, paying from their share of the contract: a crew card costs 1
				Prestige, an action card 1 Credits plus 1 for each hired hand already used this round. A
				hired hand takes no Action and counts toward requirements only; hired Shields block nothing.
			</p>
		</section>
	{/if}
	<section>
		<h3 class="font-semibold">Solo ranks</h3>
		<table class="ref-table mt-2">
			<tbody>
				{#each RULES.soloRanks as [rank, at] (rank)}
					<tr><th scope="row">{rank}</th><td>{at}+</td></tr>
				{/each}
			</tbody>
		</table>
		<p class="mt-1 text-xs text-ink-soft">
			Score after {RULES.soloRounds} rounds: Prestige ×10, plus Credits and the cost of your shipParts
			and crew.
		</p>
	</section>
	<section>
		<h3 class="font-semibold">Ship Parts</h3>
		<ul class="ref-list mt-2">
			{#each sortedShipParts as m (m.id)}
				<li>
					<b>{m.name}</b> <span class="text-ink-soft">· {MAKER_NAME[m.maker]} · {m.cost}</span><br
					/>{m.text}
				</li>
			{/each}
		</ul>
	</section>
	<section>
		<h3 class="font-semibold">Crew</h3>
		<ul class="ref-list mt-2">
			{#each sortedCrew as c (c.id)}
				<li>
					<b>{c.name}</b>
					<span class="text-ink-soft">· {c.role} · {MAKER_NAME[c.maker]} · {c.cost}</span><br
					/>{c.text}
				</li>
			{/each}
		</ul>
	</section>
	<section>
		<h3 class="font-semibold">Objectives</h3>
		<ul class="ref-list mt-2">
			{#each RULES.objectives as a (a.id)}
				<li><b>{a.name}</b>: {a.text}</li>
			{/each}
		</ul>
	</section>
</div>

<style>
	.ref-list {
		display: grid;
		gap: 0.5rem;
	}
</style>
