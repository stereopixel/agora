<!-- The birds in your hand, two to a row, or three when there are many. Too many to lie apart, they
     lie over each other like a held hand, and the one you point at or pick comes up whole. On a phone
     they are a strip to swipe. -->
<script lang="ts">
	import type { HandCard } from '#lib/engine/hedgerow.js';
	import { useTutorial } from '#lib/tutorial/context.svelte.js';
	import BirdCard from './BirdCard.svelte';
	import { arrive } from './kept.js';

	interface Props {
		hand: readonly HandCard[];
		lit: ReadonlySet<number>;
		/** Picked: to play, or to drop. */
		picked: readonly number[];
		wide: boolean;
		me: number;
		/** Setting up: the birds are still on the board, to choose from. */
		waiting?: boolean;
		ontap: (card: number) => void;
		onread: (id: number) => void;
	}
	let { hand, lit, picked, wide, me, waiting = false, ontap, onread }: Props = $props();
	/** Rows at so many across: two, or three from five birds on where the side is wide enough. */
	const rows = (across: number) => Math.max(1, Math.ceil(hand.length / across));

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

<div class="hand" class:wide class:many={hand.length > 4} data-hand={me} data-tut="hand">
	<div class="cards" bind:this={strip} style:--two={rows(2) - 1} style:--three={rows(3) - 1}>
		{#each hand as c (c.card)}
			<div
				class="held"
				class:up={picked.includes(c.card)}
				data-card={c.card}
				data-tut="card:{c.bird}"
				in:arrive|global={{ key: c.card }}
			>
				<BirdCard
					id={c.bird}
					lit={lit.has(c.card)}
					on={picked.includes(c.card)}
					onclick={() => (lit.has(c.card) ? ontap(c.card) : onread(c.bird))}
				/>
			</div>
		{:else}
			<p>
				{waiting
					? 'The birds you keep come here.'
					: 'No birds in your hand. Draw some at the Mere.'}
			</p>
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
		--rows: var(--two);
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
	/* many: three across, taller for their width, so each bird has room over its words */
	@container (min-width: 17.01rem) {
		.wide.many .cards {
			--rows: var(--three);
			--least: 8.5rem;
			--whole: clamp(var(--least), var(--share), 56cqw);
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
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
