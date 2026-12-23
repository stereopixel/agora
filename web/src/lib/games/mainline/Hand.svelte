<!-- Your train cards, one picture per colour with how many you hold. -->
<script lang="ts">
	import type { Card, HandCard } from '#lib/engine/mainline.js';
	import { cardName, cardsText } from './data.js';
	import { grouped } from './pay.js';
	import TrainCard from './TrainCard.svelte';

	interface Props {
		hand: readonly HandCard[];
		me: number;
		/** The colours being paid with, or null: all. */
		using?: readonly Card[] | null;
	}
	let { hand, me, using = null }: Props = $props();
	const groups = $derived(grouped(hand));
</script>

<div class="hand" data-hand-of={me} data-mat-seat={me} data-tut="hand">
	{#each groups as g (g.colour)}
		<div data-hand={cardName(g.colour)}>
			<TrainCard
				colour={g.colour}
				dim={!!using && !using.includes(g.colour)}
				label={cardsText(g.colour, g.n)}
			>
				{#snippet stat()}{g.n}{/snippet}
			</TrainCard>
		</div>
	{:else}
		<p class="text-sm text-ink-soft">No cards yet.</p>
	{/each}
</div>

<style>
	.hand {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(5.6rem, 1fr));
		gap: 0.6rem 0.5rem;
		padding-top: 0.2rem;
	}
</style>
