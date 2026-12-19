<!--
	What you hold: the Vagabond's items, then your hand (or the Alliance's supporters while they are
	being spent). Beside the board each is its own labelled zone.
-->
<script lang="ts">
	import Hand from '#lib/design/Hand.svelte';
	import Zone from '#lib/design/table/Zone.svelte';
	import CardFace from '../CardFace.svelte';
	import { RULES, SUIT_NAME, asWanderer, cardOf, isWanderer } from '../data.js';
	import { cardsIn } from '../draft.js';
	import { cardHelp } from '../explain.js';
	import Satchel from '../Satchel.svelte';
	import type { Planner } from '../turn/planner.svelte.js';
	import { CARDS_ZONE, ITEMS_ZONE, SUPPORTERS_ZONE } from '../zones.js';

	let { p, side }: { p: Planner; side: boolean } = $props();
	const supporting = $derived(p.handMode === 'pile');
	const shown = $derived(supporting ? p.pile : p.hand);
</script>

{#snippet items()}
	{#if p.pub}
		<Satchel
			pub={asWanderer(p.pub, p.faction)}
			part="items"
			pickable={p.itemMode ? p.itemOk : null}
			picked={p.itemPicks}
			onpick={p.onItem}
		/>
	{/if}
{/snippet}

{#snippet cards()}
	{#if shown.length}
		<Hand
			cards={shown}
			key={(c) => c.card}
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
			toggles={p.handMode === 'discard' || p.handMode === 'keep' || supporting}
			onpick={p.onHand}
			rows={side}
			roomy
			class="mx-auto max-w-3xl px-1 pt-3 pb-2"
		>
			{#snippet face(c)}
				<div data-tut="card:{c.card}"><CardFace face={c.face} /></div>
			{/snippet}
		</Hand>
	{:else}
		<p class="px-3 py-6 text-center text-sm text-ink-soft">
			{supporting ? 'No supporters.' : 'No cards in hand.'}
		</p>
	{/if}
{/snippet}

{#if isWanderer(p.faction) && p.pub}
	{#if side}
		<div class="mb-2" data-tut="satchel">
			<Zone {...ITEMS_ZONE}>{@render items()}</Zone>
		</div>
	{:else}
		<div class="px-2 pt-2" data-tut="satchel">{@render items()}</div>
	{/if}
{/if}
{#if side}
	<div data-tut="my-hand">
		<Zone
			{...supporting ? SUPPORTERS_ZONE : CARDS_ZONE}
			note={supporting ? `${p.pile.length}` : `${p.hand.length} / ${RULES.handLimit}`}
		>
			{@render cards()}
		</Zone>
	</div>
{:else}
	<div data-tut="my-hand">{@render cards()}</div>
{/if}
