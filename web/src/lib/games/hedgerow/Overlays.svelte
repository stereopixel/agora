<!-- What opens over the table to be read: a bird, the discard pile, the round goals in full. -->
<script lang="ts">
	import Sheet from '#lib/design/Sheet.svelte';
	import type { PublicView } from '#lib/engine/hedgerow.js';
	import ReadCard from '../ReadCard.svelte';
	import AllSurveys from './AllSurveys.svelte';
	import BirdCard from './BirdCard.svelte';
	import { bird } from './data.js';

	interface Props {
		pub: PublicView | null;
		name: (seat: number) => string;
		/** The bird opened. */
		reading: number | null;
		pile: boolean;
		goals: boolean;
	}
	let {
		pub,
		name,
		reading = $bindable(),
		pile = $bindable(),
		goals = $bindable()
	}: Props = $props();
</script>

{#snippet readFace()}
	{#if reading !== null}<BirdCard id={reading} whole />{/if}
{/snippet}

<ReadCard
	bind:open={
		() => reading !== null,
		(open) => {
			if (!open) reading = null;
		}
	}
	name={reading === null ? '' : bird(reading).name}
	face={readFace}
	playable={false}
/>
<Sheet bind:open={pile} title="Discarded birds" size="l">
	<div class="pile">
		{#each pub?.discards.toReversed() ?? [] as id, i (i)}<div><BirdCard {id} whole /></div>{/each}
	</div>
</Sheet>
<Sheet bind:open={goals} title="Round goals" size="l">
	{#if pub}<AllSurveys {pub} {name} />{/if}
</Sheet>

<style>
	.pile {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(9.5rem, 1fr));
		gap: 0.6rem;
	}
</style>
