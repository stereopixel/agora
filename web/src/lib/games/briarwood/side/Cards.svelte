<!--
	Your cards, fanned; the Alliance's supporters take their place while it pays with them. A tap
	picks a card for what is asked, else opens it: the same card larger, with Craft under it.
-->
<script lang="ts">
	import Hand from '#lib/design/Hand.svelte';
	import CardFace from '../CardFace.svelte';
	import { SUIT_NAME, cardOf } from '../data.js';
	import { cardsIn } from '../draft.js';
	import { cardHelp } from '../explain.js';
	import type { Planner } from '../turn/planner.svelte.js';

	let { p }: { p: Planner } = $props();
	const paying = $derived(p.handMode === 'pile');
	const shown = $derived(paying ? p.pile : p.hand);
</script>

<div data-tut="my-hand" class="cards">
	{#if shown.length}
		<Hand
			cards={shown}
			key={(c) => c.card}
			roomy
			least={88}
			label={(c) =>
				c.face !== null
					? `${cardOf(c.face)?.name}, ${SUIT_NAME[cardOf(c.face)!.suit]}`
					: 'Hidden card'}
			enabled={p.handEnabled}
			selected={(c) =>
				p.picks.includes(c.card) ||
				(!!p.draft && cardsIn(p.draft).includes(c.card)) ||
				!!p.purge?.cards.some((x) => x.card === c.card) ||
				p.edictPlan.some((x) => x.card === c.card) ||
				p.edictCard?.card === c.card}
			active={p.myTurn}
			tip={(c) => (c.face === null ? '' : cardHelp(c.face))}
			onread={(c) => (p.reading = c)}
			toggles={p.handMode === 'discard' || p.handMode === 'keep' || paying}
			onpick={p.onHand}
			class="px-1 pt-3 pb-2"
		>
			{#snippet face(c)}
				<div data-tut="card:{c.card}"><CardFace face={c.face} fanned /></div>
			{/snippet}
		</Hand>
	{:else}
		<p class="px-3 py-3 text-center text-sm text-ink-soft">
			{paying ? 'No supporters.' : 'No cards in hand.'}
		</p>
	{/if}
</div>

<style>
	.cards {
		min-width: 0;
		overflow: hidden;
	}
</style>
