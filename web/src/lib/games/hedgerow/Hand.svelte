<!-- The birds in your hand: cards, two to a row, up to four (two on a tablet); more are a list with a row for each, so
     none covers another. On a phone they are a strip to swipe. -->
<script lang="ts">
	import type { HandCard } from '#lib/engine/hedgerow.js';
	import { useTutorial } from '#lib/tutorial/context.svelte.js';
	import BirdCard from './BirdCard.svelte';
	import BirdRow from './BirdRow.svelte';
	import { arrive } from './kept.js';
	import Lacks from './Lacks.svelte';
	import type { Need } from './needs.js';

	interface Props {
		hand: readonly HandCard[];
		lit: ReadonlySet<number>;
		/** Picked: to play, or to drop. */
		picked: readonly number[];
		wide: boolean;
		me: number;
		/** Setting up: the birds are still on the board, to choose from. */
		waiting?: boolean;
		/** What each needs before it can be played, shown on those that can't be. */
		need?: (bird: number) => Need;
		ontap: (card: number) => void;
		onread: (id: number) => void;
	}
	let { hand, lit, picked, wide, me, waiting = false, need, ontap, onread }: Props = $props();
	let width = $state(400);
	/** Too many for cards that lie apart: fewer fit a tablet's narrow side. */
	const many = $derived(wide && hand.length > (width < 272 ? 2 : 4));
	const tap = (c: HandCard) => () => (lit.has(c.card) ? ontap(c.card) : onread(c.bird));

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

<div
	class="hand"
	class:wide
	class:many
	class:few={hand.length < 3}
	class:one={hand.length === 1}
	bind:clientWidth={width}
	data-hand={me}
	data-tut="hand"
>
	<div
		class="cards"
		bind:this={strip}
		style:--n={many ? hand.length : Math.max(1, Math.ceil(hand.length / 2))}
	>
		{#each hand as c (c.card)}
			{@const lacks = need?.(c.bird)}
			<div
				class="held"
				class:up={picked.includes(c.card)}
				data-card={c.card}
				data-tut="card:{c.bird}"
				in:arrive|global={{ key: c.card }}
			>
				{#if many}
					<BirdRow
						id={c.bird}
						need={lacks}
						lit={lit.has(c.card)}
						on={picked.includes(c.card)}
						onclick={tap(c)}
					/>
				{:else}
					<BirdCard
						id={c.bird}
						lit={lit.has(c.card)}
						on={picked.includes(c.card)}
						onclick={tap(c)}
					/>
					{#if lacks && lacks.type !== 'ready'}
						<span class="lack"><Lacks need={lacks} /></span>
					{/if}
				{/if}
			</div>
		{:else}
			<p>
				{waiting
					? 'The birds you keep come here.'
					: 'No birds in your hand. Draw some in the Mere.'}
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
	/* as tall as the panel allows, up to a card's own shape */
	.wide .cards {
		--gap: 0.35rem;
		--share: calc((100cqh - (var(--n) - 1) * var(--gap)) / var(--n));
		--whole: min(var(--share), 66cqw);
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		grid-auto-rows: var(--whole);
		gap: var(--gap);
		overflow: visible;
		padding: 0;
	}
	.wide.many .cards {
		--gap: 0.25rem;
		--whole: min(var(--share), 4.6rem);
		grid-template-columns: minmax(0, 1fr);
	}
	.wide.many .held {
		container-type: size;
	}
	.wide .held {
		width: auto;
		height: var(--whole);
	}
	.wide .held:is(:hover, :focus-within, .up) {
		z-index: 3;
	}
	/* few: bigger, to fill the side */
	.wide.few .cards {
		--whole: min(var(--share), 74cqw);
	}
	.wide.one .cards {
		--whole: min(var(--share), 100cqw);
		grid-template-columns: min(100%, 15rem);
		justify-content: center;
	}
	.lack {
		pointer-events: none;
		position: absolute;
		top: 38%;
		left: 50%;
		translate: -50% -50%;
	}
	p {
		grid-column: 1 / -1;
		align-self: center;
		color: var(--ink-soft);
		font-size: 0.875rem;
		text-align: center;
	}
</style>
