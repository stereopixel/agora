<!-- The birds in your hand, two to a row at the size of a space in your reserve. Too many to lie apart, they
     lie over each other like a held hand, and the one you point at or pick comes up whole. On a phone
     they are a strip to swipe. -->
<script lang="ts">
	import type { HandCard } from '#lib/engine/hedgerow.js';
	import { useTutorial } from '#lib/tutorial/context.svelte.js';
	import BirdCard from './BirdCard.svelte';

	interface Props {
		hand: readonly HandCard[];
		lit: ReadonlySet<number>;
		/** Picked: to play, or to drop. */
		picked: readonly number[];
		wide: boolean;
		me: number;
		ontap: (card: number) => void;
		onread: (id: number) => void;
	}
	let { hand, lit, picked, wide, me, ontap, onread }: Props = $props();
	const rows = $derived(Math.max(1, Math.ceil(hand.length / 2)));

	// the lesson points at a card further along the strip: bring it into view
	const tutorial = useTutorial();
	let strip = $state<HTMLElement>();
	$effect(() => {
		const id = tutorial?.active && !wide ? tutorial.target : null;
		if (!id?.startsWith('card:')) return;
		strip?.querySelector(`[data-tut="${CSS.escape(id)}"]`)?.scrollIntoView({
			block: 'nearest',
			inline: 'center'
		});
	});
</script>

<div class="hand" class:wide data-hand={me} data-tut="hand">
	<div class="cards" bind:this={strip} style:--rows={rows - 1}>
		{#each hand as c (c.card)}
			<div
				class="held"
				class:up={picked.includes(c.card)}
				data-card={c.card}
				data-tut="card:{c.bird}"
			>
				<BirdCard
					id={c.bird}
					lit={lit.has(c.card)}
					on={picked.includes(c.card)}
					onclick={() => (lit.has(c.card) ? ontap(c.card) : onread(c.bird))}
				/>
			</div>
		{:else}
			<p>No birds in your hand. Draw some at the Mere.</p>
		{/each}
	</div>
</div>

<style>
	.hand {
		height: 100%;
	}
	.cards {
		display: flex;
		height: 100%;
		gap: 0.4rem;
		overflow-x: auto;
		padding: 0.25rem;
	}
	.held {
		position: relative;
		width: 10.5rem;
		height: 100%;
		flex: none;
	}
	.wide {
		min-height: 9rem;
		container-type: size;
	}
	/* as tall as the panel allows, up to a card's own shape; never too low for its words, so many
	   of them overlap */
	.wide .cards {
		--gap: 0.35rem;
		--n: calc(var(--rows) + 1);
		--share: calc((100cqh - var(--rows) * var(--gap)) / var(--n));
		--whole: clamp(var(--least, 6.9rem), var(--share), 66cqw);
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		grid-template-rows: repeat(var(--rows), minmax(0, var(--whole))) var(--whole);
		gap: var(--gap);
		overflow: visible;
		padding: 0;
	}
	/* a tablet: narrow cards, so taller ones */
	@container (max-width: 17rem) {
		.wide .cards {
			--least: 8.5rem;
		}
	}
	.wide .held {
		width: auto;
		height: var(--whole);
	}
	.wide .held:is(:hover, :focus-within, .up) {
		z-index: 3;
	}
	p {
		grid-column: 1 / -1;
		align-self: center;
		color: var(--ink-soft);
		font-size: 0.875rem;
		text-align: center;
	}
</style>
