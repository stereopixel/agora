<!--
	Your hand: painted cards with everything they do on them, the same card stacked with its count.
	A card you can play now carries the moving dashes; a tap picks it up, a second one plays it.
-->
<script lang="ts">
	import type { PrivateView } from '#lib/engine/driftwake.js';
	import CardFace from '../CardFace.svelte';
	import type { Planner } from '../turn/planner.svelte.js';
	import { stacks } from './hand.js';

	interface Props {
		priv: PrivateView | null;
		plan: Planner;
		/** Cards are played now: those that can't be step back. */
		playing: boolean;
	}
	let { priv, plan, playing }: Props = $props();
	const groups = $derived(stacks(priv?.hand ?? []));
</script>

<ul class="hand" data-hand data-tut="my-hand">
	{#each groups as g (g.face)}
		{@const top = g.cards.find((c) => plan.picked.card === c.card) ?? g.cards[0]}
		{@const can = plan.playable(top)}
		<li data-hand={g.face} data-tut="card-{g.face}">
			<CardFace
				face={g.face}
				n={g.cards.length}
				on={plan.picked.card === top.card}
				lit={can}
				dim={playing && !can}
				onclick={can ? () => plan.tapCard(top) : undefined}
			/>
		</li>
	{:else}
		<li class="none">No cards in hand.</li>
	{/each}
</ul>

<style>
	.hand {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		grid-auto-rows: minmax(8.9rem, auto);
		gap: 0.5rem;
		padding-top: 0.3rem;
	}
	.none {
		grid-column: 1 / -1;
		color: var(--ink-soft);
		font-size: 0.9rem;
	}
	@media (max-width: 1023px) {
		.hand {
			display: flex;
			overflow-x: auto;
			padding: 0.45rem 0.25rem 0.3rem;
		}
		.hand li:not(.none) {
			width: 7.4rem;
			height: 8.3rem;
			flex: none;
		}
		/* an empty hand keeps its room, so the board stays put */
		.none {
			min-height: 8.3rem;
		}
		/* a crew card says more than a kind's: its picture gives way */
		.hand :global(.pic) {
			min-height: 1.6rem;
		}
	}
</style>
