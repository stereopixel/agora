<!--
	Looking through the shared piles, laid out as cards: the discards newest first (by suit if you
	like), the dominance cards beside the board, the items left. While a card is being taken from the
	discards (`take`), those that can be taken say so.
-->
<script lang="ts">
	import Sheet from '#lib/design/Sheet.svelte';
	import SheetTabs from '#lib/design/SheetTabs.svelte';
	import type { PublicView, Suit } from '#lib/engine/briarwood.js';
	import CardFace from './CardFace.svelte';
	import ItemGlyph from './ItemGlyph.svelte';
	import SuitGlyph from './SuitGlyph.svelte';
	import { ITEM_NAME, SUITS, SUIT_NAME, cardOf } from './data.js';
	import { bySuit, suitCounts, type PileTab } from './piles.js';

	interface Props {
		/** The tab shown; null while closed. */
		tab: PileTab | null;
		pub: PublicView;
		/** Cards that can be taken from the discards now, and taking one. */
		take?: { cards: number[]; run: (card: number) => void } | null;
	}
	let { tab = $bindable(), pub, take = null }: Props = $props();

	let suit = $state<Suit | null>(null);
	$effect(() => {
		if (tab === null) suit = null;
	});
	const counts = $derived(suitCounts(pub.discard));
	const shown = $derived(tab === 'dominance' ? pub.available : bySuit(pub.discard, suit));
	const items = $derived(pub.items.reduce((n, [, k]) => n + k, 0));
</script>

<Sheet
	bind:open={() => tab !== null, (v) => (tab = v ? tab : null)}
	size="l"
	title="The shared piles"
	lead="{pub.deck} cards left in the deck. Anyone may look through the discards."
>
	<div class="grid gap-3">
		<SheetTabs
			label="Pile"
			value={tab}
			onpick={(id) => (tab = id)}
			tabs={[
				{ id: 'discard', label: 'Discards', count: pub.discard.length },
				{ id: 'dominance', label: 'Dominance', count: pub.available.length },
				{ id: 'items', label: 'Items', count: items }
			]}
		/>

		{#if tab === 'items'}
			<ul class="items">
				{#each pub.items as [item, n] (item)}
					<li class:none={!n}>
						<ItemGlyph {item} size={44} />
						<b class="num">{n}</b>
						<span>{ITEM_NAME[item]}</span>
					</li>
				{/each}
			</ul>
		{:else}
			{#if tab === 'discard' && pub.discard.length}
				<div class="flex flex-wrap gap-1" role="group" aria-label="Show one suit">
					{#each SUITS as s (s)}
						<button
							type="button"
							class="suit"
							aria-pressed={suit === s}
							aria-label="{SUIT_NAME[s]}, {counts[s]} cards"
							disabled={!counts[s]}
							onclick={() => (suit = suit === s ? null : s)}
						>
							<SuitGlyph suit={s} size={22} /><b class="num">{counts[s]}</b>
						</button>
					{/each}
				</div>
			{/if}
			{#if shown.length}
				<ul class="cards">
					{#each shown as c (c.card)}
						<li>
							<CardFace face={c.face} />
							{#if take?.cards.includes(c.card)}
								<button
									type="button"
									class="btn-primary h-11 w-full justify-center"
									aria-label="Take {(c.face !== null && cardOf(c.face)?.name) || 'it'}"
									onclick={() => {
										take.run(c.card);
										tab = null;
									}}
								>
									Take
								</button>
							{/if}
						</li>
					{/each}
				</ul>
			{:else}
				<p class="text-sm text-ink-soft">
					{tab === 'dominance'
						? 'No dominance cards beside the board.'
						: 'Nothing discarded yet. Cards land here once they are spent.'}
				</p>
			{/if}
		{/if}
	</div>
</Sheet>

<style>
	.cards {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(9.4rem, 46%), 1fr));
		align-items: start;
		gap: 0.6rem;
	}
	.cards li {
		display: grid;
		gap: 0.4rem;
	}
	.items {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(6.5rem, 1fr));
		gap: 0.5rem;
	}
	.items li {
		display: grid;
		grid-template-columns: auto auto;
		align-items: center;
		justify-content: center;
		justify-items: center;
		gap: 0.1rem 0.5rem;
		border-radius: 0.6rem;
		background: var(--surface-2);
		padding: 0.6rem 0.4rem;
	}
	.items b {
		font: 800 1.5rem/1 var(--font-brand);
	}
	.items span {
		grid-column: 1 / -1;
		font-size: 0.85rem;
		font-weight: 600;
	}
	.none {
		opacity: 0.45;
	}
	.suit {
		display: inline-flex;
		min-width: 3.6rem;
		min-height: 2.75rem;
		align-items: center;
		justify-content: center;
		gap: 0.35rem;
		border-radius: 0.5rem;
		padding: 0 0.6rem;
	}
	.suit:hover:not(:disabled) {
		background: var(--surface-2);
	}
	.suit[aria-pressed='true'] {
		background: var(--ink);
		color: var(--bg);
	}
	.suit:disabled {
		opacity: 0.4;
	}
</style>
