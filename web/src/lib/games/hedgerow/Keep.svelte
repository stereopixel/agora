<!-- Setting up: the birds, the food and the study you keep. Every bird kept costs a food. It takes the
     board's place until everyone has chosen. -->
<script lang="ts">
	import { FOODS, type HandCard, type StudyView } from '#lib/engine/hedgerow.js';
	import BirdCard from './BirdCard.svelte';
	import FoodRow from './FoodRow.svelte';
	import type { Moves } from './moves.svelte.js';
	import StudyCard from './StudyCard.svelte';

	interface Props {
		hand: readonly HandCard[];
		offered: readonly StudyView[];
		moves: Moves;
		wide: boolean;
	}
	let { hand, offered, moves, wide }: Props = $props();
	const room = $derived(5 - moves.kept.length);
	const food = $derived(
		FOODS.map((f) => (moves.foods.includes(f) ? 1 : 0)) as [number, number, number, number, number]
	);
</script>

<div class="keep" class:wide data-tut="keep">
	<section class="birds" aria-label="Birds to keep">
		<h3>Birds <small>{moves.kept.length} kept</small></h3>
		<div class="row">
			{#each hand as c (c.card)}
				<div data-tut="keep:{c.bird}">
					<BirdCard
						id={c.bird}
						on={moves.kept.includes(c.card)}
						lit={moves.keeping}
						onclick={() => moves.keepBird(c.card)}
					/>
				</div>
			{/each}
		</div>
	</section>
	<section class="food" aria-label="Food to keep">
		<h3>Food <small>{moves.foods.length} of {room}</small></h3>
		<FoodRow {food} lit={new Set(moves.keeping && room ? FOODS : [])} onfood={moves.keepFood} />
	</section>
	<section class="studies" aria-label="A study to keep">
		<h3>Field study <small>{moves.study === null ? 'pick 1' : '1 kept'}</small></h3>
		<div class="row">
			{#each offered as o (o.card)}
				<div data-tut="study:{o.study}">
					<StudyCard
						of={o}
						fresh
						on={moves.study === o.card}
						lit={moves.keeping}
						onclick={() => (moves.study = moves.study === o.card ? null : o.card)}
					/>
				</div>
			{/each}
		</div>
	</section>
</div>

<style>
	.keep {
		display: grid;
		height: 100%;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		grid-template-rows: minmax(0, 1.5fr) minmax(0, 1fr);
		gap: 0.6rem 1rem;
		padding: 0.6rem;
	}
	section {
		display: flex;
		min-width: 0;
		min-height: 0;
		flex-direction: column;
		gap: 0.3rem;
		border: 2px solid var(--hg-ink);
		border-radius: 0.8rem;
		background: color-mix(in srgb, var(--hg-paper) 92%, transparent);
		padding: 0.4rem 0.6rem 0.6rem;
		color: var(--hg-ink);
	}
	.birds {
		grid-column: 1 / -1;
	}
	.birds .row {
		grid-template-columns: repeat(5, minmax(0, 1fr));
	}
	h3 {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		font: 800 1.05rem/1.2 var(--font-brand);
	}
	small {
		font: 650 0.875rem/1.2 var(--font-sans);
	}
	.row {
		display: grid;
		min-height: 0;
		flex: 1;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		grid-auto-rows: minmax(0, 1fr);
		gap: 0.5rem;
	}
	.row > div {
		min-width: 0;
		min-height: 0;
	}
	.food :global(.foods) {
		flex: 1;
		align-items: center;
		max-height: 4.5rem;
	}
	.keep:not(.wide) {
		grid-template-columns: minmax(0, 1fr);
		grid-template-rows: minmax(0, 2.5fr) auto minmax(0, 1fr);
		gap: 0.3rem;
		padding: 0.3rem;
	}
	.keep:not(.wide) section {
		border-width: 1.5px;
		padding: 0.15rem 0.35rem 0.35rem;
	}
	.keep:not(.wide) .birds .row {
		grid-template-columns: repeat(6, minmax(0, 1fr));
		gap: 0.3rem;
	}
	.keep:not(.wide) .birds .row > div {
		grid-column: span 2;
	}
	.keep:not(.wide) .birds .row > div:nth-child(n + 4) {
		grid-column: span 3;
	}
</style>
