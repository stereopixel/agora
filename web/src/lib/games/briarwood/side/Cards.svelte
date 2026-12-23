<!--
	Your cards: side by side where there is room, fanned only on a phone; the Alliance's supporters
	take their place while it pays with them. What can be played or picked now has the marching
	edge. A tap picks a card for what is asked and a second tap puts it back; with nothing asked it
	opens: the same card larger, with Craft under it.
-->
<script lang="ts">
	import Hand from '#lib/design/Hand.svelte';
	import { tooltip } from '#lib/design/tooltip.js';
	import type { CardView } from '#lib/engine/briarwood.js';
	import { lowSide } from '#lib/design/table/placement.svelte.js';
	import CardFace from '../CardFace.svelte';
	import { SUIT_NAME, cardOf } from '../data.js';
	import { cardsIn } from '../draft.js';
	import { cardHelp } from '../explain.js';
	import type { Planner } from '../turn/planner.svelte.js';

	let { p, wide }: { p: Planner; wide: boolean } = $props();
	const paying = $derived(p.handMode === 'pile');
	const shown = $derived(paying ? p.pile : p.hand);
	const asking = $derived(p.myTurn && p.handMode !== 'read');
	/** Three across, so what each does is never cut; four only when that saves a third row. */
	const across = $derived(shown.length > 6 || (lowSide.current && shown.length === 4) ? 4 : 3);

	/** A second row: squarer cards, so both rows fit beside the board. */
	const rows = $derived(shown.length > across);

	let box = $state<HTMLElement>();
	// the table asks for a card: bring the hand into view if it is below the fold
	$effect(() => {
		if (asking && wide)
			box?.scrollIntoView({
				block: 'nearest',
				behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
			});
	});

	const label = (c: CardView) =>
		c.face !== null ? `${cardOf(c.face)?.name}, ${SUIT_NAME[cardOf(c.face)!.suit]}` : 'Hidden card';
	const selected = (c: CardView) =>
		p.picks.includes(c.card) ||
		p.waiting === c.card ||
		(!!p.draft && cardsIn(p.draft).includes(c.card)) ||
		!!p.purge?.cards.some((x) => x.card === c.card) ||
		p.edictPlan.some((x) => x.card === c.card) ||
		p.edictCard?.card === c.card;
	const tip = (c: CardView) => (c.face === null ? '' : cardHelp(c.face));
	const press = (c: CardView) => (p.handEnabled(c) ? p.onHand(c) : (p.reading = c));
</script>

<div data-tut="my-hand" class="cards" bind:this={box}>
	{#if !shown.length}
		<p class="px-3 py-3 text-center text-sm text-ink-soft">
			{paying ? 'No supporters.' : 'No cards in hand.'}
		</p>
	{:else if wide}
		<ul class="spread" class:rows style:--across={across} aria-label="Your hand">
			{#each shown as c (c.card)}
				{@const on = selected(c)}
				<li>
					<button
						class="one"
						class:on
						aria-pressed={asking ? on : undefined}
						aria-label={label(c)}
						data-tut="card:{c.card}"
						onclick={() => press(c)}
						{@attach tooltip(tip(c))}
					>
						<CardFace
							face={c.face}
							fanned
							fill
							alone
							selected={on}
							glow={!on && p.handLit(c)}
							dim={asking && !on && !p.handEnabled(c)}
						/>
						{#if on}<span class="tick" aria-hidden="true">✓</span>{/if}
					</button>
				</li>
			{/each}
		</ul>
	{:else}
		<Hand
			cards={shown}
			key={(c) => c.card}
			roomy
			least={78}
			most={84}
			{label}
			enabled={p.handEnabled}
			{selected}
			active={asking}
			{tip}
			onread={(c) => (p.reading = c)}
			toggles={asking}
			onpick={p.onHand}
			class="px-1 pt-4 pb-2"
		>
			{#snippet face(c)}
				<div data-tut="card:{c.card}">
					<CardFace face={c.face} fanned glow={shown.length < 5 && !selected(c) && p.handLit(c)} />
				</div>
			{/snippet}
		</Hand>
	{/if}
</div>

<style>
	.cards {
		min-width: 0;
	}
	.spread {
		display: grid;
		grid-template-columns: repeat(var(--across), minmax(0, 1fr));
		gap: 0.5rem;
		padding: 0.35rem 0.1rem 0.15rem;
	}
	.one {
		position: relative;
		display: block;
		width: 100%;
		border-radius: 0.7rem;
	}
	/* squarer, so your side fits beside the board; a card's full shape on a taller screen */
	.one {
		aspect-ratio: 1 / 1.08;
	}
	@media (min-height: 1000px) {
		.spread:not(.rows) .one {
			aspect-ratio: 5 / 7;
		}
	}
	.one:focus-visible {
		outline: 3px solid var(--accent);
		outline-offset: 2px;
	}
	.tick {
		position: absolute;
		top: -0.6rem;
		right: -0.3rem;
		z-index: 3;
		display: grid;
		width: 1.4rem;
		height: 1.4rem;
		place-items: center;
		border-radius: 99px;
		background: var(--accent);
		color: var(--accent-ink);
		font-size: 0.85rem;
		font-weight: 800;
	}
	/* a tablet on its side, or a low window: closer together, so your side fits without a scroll */
	@media (min-width: 768px) and (max-height: 820px) {
		.spread {
			padding-top: 0.2rem;
		}
		.one {
			aspect-ratio: 1 / 0.84;
		}
	}
</style>
