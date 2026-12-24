<!--
	Setting up: the five birds you were dealt, large over your still empty reserve, with the foods and
	the two studies under them, so the first choice is made in one place. The bird tray and the round goals stay
	in sight above. On a phone the birds need the whole board: the surveys fill the sixth place, and
	the foods lie under them and the studies in your side below. What you keep flies to your hand (`kept.ts`).
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { StudyView } from '#lib/engine/hedgerow.js';
	import BirdCard from './BirdCard.svelte';
	import { leave } from './kept.js';
	import type { Moves } from './moves.svelte.js';
	import StudyCard from './StudyCard.svelte';

	interface Props {
		moves: Moves;
		studies: readonly StudyView[];
		wide: boolean;
		foods: Snippet;
		surveys: Snippet;
	}
	let { moves, studies, wide, foods, surveys }: Props = $props();
	const can = $derived(moves.keeping);
</script>

<div class="setup" class:wide data-tut="setup">
	<div class="birds">
		{#each moves.hand as c (c.card)}
			<div data-tut="card:{c.bird}" out:leave|global={{ key: c.card }}>
				<BirdCard
					id={c.bird}
					lit={can}
					on={moves.kept.includes(c.card)}
					onclick={can ? () => moves.keepBird(c.card) : undefined}
				/>
			</div>
		{/each}
		{#if !wide}{@render surveys()}{/if}
	</div>
	{#if !wide}{@render foods()}{/if}
	{#if wide}
		<div class="rest">
			<section class="foods">
				<h3>Foods: one fewer for each bird</h3>
				{@render foods()}
			</section>
			<section class="studies">
				<h3>Field studies: keep one</h3>
				{#each studies as s (s.card)}
					<div data-tut="study:{s.study}">
						<StudyCard
							of={s}
							fresh
							lit={can}
							on={moves.study === s.card}
							onclick={can ? () => moves.pickStudy(s.card) : undefined}
						/>
					</div>
				{/each}
			</section>
		</div>
	{/if}
</div>

<style>
	.setup {
		pointer-events: auto;
		position: absolute;
		inset: 0;
		display: grid;
		grid-template-rows: minmax(0, 1fr) auto;
		gap: 0.3rem;
		background: var(--hg-table);
		padding: 0.35rem;
	}
	.birds {
		display: grid;
		min-height: 0;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		grid-template-rows: repeat(2, minmax(0, 1fr));
		gap: 0.3rem;
	}
	.birds > div {
		min-width: 0;
		min-height: 0;
	}
	.wide {
		/* what everyone shares stays in sight (`Centre`) */
		top: calc((100% - 3.7rem) * 0.294 + 0.6rem);
		grid-template-rows: minmax(0, 1.55fr) minmax(0, 1fr);
		gap: 0.5rem;
		padding: 0.4rem 0.6rem 0.6rem;
	}
	.wide .birds {
		grid-template-columns: repeat(5, minmax(0, 1fr));
		grid-template-rows: minmax(0, 1fr);
		gap: 0.6rem;
	}
	.rest {
		display: grid;
		min-height: 0;
		grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
		gap: 0.6rem;
	}
	section {
		display: grid;
		min-height: 0;
		grid-template-rows: auto minmax(0, 1fr);
		gap: 0.3rem 0.6rem;
	}
	.studies {
		grid-template-columns: repeat(2, minmax(0, 1fr));
	}
	.studies > div {
		min-height: 0;
	}
	h3 {
		grid-column: 1 / -1;
		color: var(--hg-ink);
		font: 800 0.9rem/1.2 var(--font-brand);
	}
	.foods :global(.foods) {
		max-height: 7rem;
	}
	.foods :global(.food > :not(.act-edge)) {
		zoom: 1.5;
	}
	/* nothing to count yet: what each asks is all there is to know */
	.birds :global(.mine) {
		display: none;
	}
	/* a phone on its side: the whole board, as every pixel of height counts */
	@media (max-height: 480px) {
		.wide {
			top: 0;
			grid-template-rows: minmax(0, 1.15fr) minmax(0, 1fr);
		}
	}
</style>
