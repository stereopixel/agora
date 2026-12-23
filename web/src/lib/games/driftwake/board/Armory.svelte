<!-- The Armory: ship parts and crew for sale, and what is left in the decks. -->
<script lang="ts">
	import { tooltip } from '#lib/design/tooltip.js';
	import type { PublicView } from '#lib/engine/driftwake.js';
	import { useArt } from '#lib/skins/art.js';
	import CardFace from '../CardFace.svelte';
	import ShipPartCard from '../ShipPartCard.svelte';
	import { crewOf } from '../data.js';
	import { DECK_HELP } from '../explain.js';
	import { paint } from '../paint.js';
	import type { Planner } from '../turn/planner.svelte.js';

	let { pub, me, plan }: { pub: PublicView; me: number; plan: Planner } = $props();
	const art = useArt('driftwake');
	const buying = $derived(pub.phase === 'buying' && pub.missionLeader === me && plan.myMove);
	const decks = $derived([
		{ label: 'Contracts', n: pub.contractsLeft, help: DECK_HELP.contracts },
		{ label: 'Ship parts', n: pub.shipPartsLeft, help: DECK_HELP.shipParts },
		{ label: 'Crew', n: pub.crewLeft, help: DECK_HELP.crew }
	]);
</script>

<ul class="armory" data-tut="armory">
	{#each pub.armory as id, slot (slot)}
		{@const s = { kind: 'part', slot } as const}
		<li data-armory={slot} data-tut="armory-{slot}">
			{#if id !== null}
				{@const can = plan.marks.slots.has(slot)}
				<ShipPartCard
					{id}
					shop
					on={plan.isPicked(s)}
					lit={can}
					dim={buying && !can}
					onclick={plan.canTap(s) ? () => plan.tap(s) : undefined}
				/>
			{/if}
		</li>
	{/each}
	{#each pub.crewRow as c (c.card)}
		{@const s = { kind: 'crew', card: c.card } as const}
		{@const cost = crewOf(c.face)?.cost ?? 0}
		<li data-crew={c.card} data-tut="crew-{c.face}">
			<CardFace
				face={c.face}
				price={{ credits: cost }}
				on={plan.isPicked(s)}
				lit={plan.marks.crew.has(c.card)}
				dim={buying && !plan.marks.crew.has(c.card)}
				onclick={plan.canTap(s) ? () => plan.tap(s) : undefined}
			/>
		</li>
	{/each}
	<li class="decks">
		{#each decks as d (d.label)}
			<span {@attach tooltip(d.help)}>
				<img src={paint.cardBack(art())} alt="" /><b class="num">{d.n}</b><small>{d.label}</small>
			</span>
		{/each}
	</li>
</ul>

<style>
	.armory {
		display: grid;
		min-height: 100%;
		grid-template-columns: repeat(6, minmax(0, 1fr));
		grid-auto-rows: minmax(12rem, 1fr);
		gap: 0.6rem;
	}
	.decks {
		display: flex;
		grid-column: span 3;
		align-items: center;
		justify-content: space-evenly;
	}
	.decks span {
		display: grid;
		justify-items: center;
		line-height: 1.2;
	}
	.decks img {
		width: 3.8rem;
		margin-bottom: 0.3rem;
		border-radius: 0.4rem;
	}
	@container scene (max-width: 52rem) {
		.armory {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
	}
	@container scene (max-width: 44rem) {
		.armory {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
		.decks {
			min-height: 7rem;
			grid-column: span 1;
		}
		.decks img {
			width: 2.1rem;
		}
	}
</style>
