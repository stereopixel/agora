<!--
	Looking through the shared piles: the discards newest first (by suit if you like), each card
	opening to what it does and costs; the dominance cards beside the board; the items left. While
	a card is being taken from the discards (`take`), those that can be taken say so.
-->
<script lang="ts">
	import Sheet from '#lib/design/Sheet.svelte';
	import type { PublicView, Suit } from '#lib/engine/briarwood.js';
	import CardFace from './CardFace.svelte';
	import ItemGlyph from './ItemGlyph.svelte';
	import SuitGlyph from './SuitGlyph.svelte';
	import { ITEM_NAME, SUITS, SUIT_NAME, cardOf, cardText, costText } from './data.js';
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
	let open = $state<number | null>(null);
	$effect(() => {
		if (tab === null) {
			suit = null;
			open = null;
		}
	});
	const counts = $derived(suitCounts(pub.discard));
	const shown = $derived(tab === 'dominance' ? pub.available : bySuit(pub.discard, suit));
	const TABS: [PileTab, string][] = [
		['discard', 'Discards'],
		['dominance', 'Dominance'],
		['items', 'Items']
	];
</script>

<Sheet
	bind:open={() => tab !== null, (v) => (tab = v ? tab : null)}
	variant="side"
	title="The shared piles"
	lead="{pub.deck} cards left in the deck. Anyone may look through the discards."
>
	<div class="flex flex-col gap-3">
		<div class="grid grid-cols-3 gap-1" role="tablist">
			{#each TABS as [id, label] (id)}
				<button
					type="button"
					role="tab"
					aria-selected={tab === id}
					class="btn-secondary h-11 px-1 text-sm aria-selected:border-accent aria-selected:bg-accent/15"
					onclick={() => ((tab = id), (open = null))}
				>
					{label}
				</button>
			{/each}
		</div>

		{#if tab === 'items'}
			<ul class="grid grid-cols-2 gap-1.5 text-sm">
				{#each pub.items as [item, n] (item)}
					<li class="flex h-11 items-center gap-2 rounded-lg bg-surface-2 px-2">
						<ItemGlyph {item} size={18} />
						<span class="flex-1" class:text-ink-soft={!n}>{ITEM_NAME[item]}</span>
						<span class="font-semibold tabular-nums">{n}</span>
					</li>
				{/each}
			</ul>
		{:else}
			{#if tab === 'discard' && pub.discard.length}
				<div class="flex flex-wrap gap-1" role="group" aria-label="Show one suit">
					<button
						type="button"
						class="btn-secondary h-11 px-3 text-sm aria-pressed:border-accent aria-pressed:bg-accent/15"
						aria-pressed={suit === null}
						onclick={() => (suit = null)}
					>
						All {pub.discard.length}
					</button>
					{#each SUITS as s (s)}
						<button
							type="button"
							class="btn-secondary flex h-11 items-center gap-1.5 px-3 text-sm aria-pressed:border-accent aria-pressed:bg-accent/15"
							aria-pressed={suit === s}
							aria-label="{SUIT_NAME[s]}, {counts[s]} cards"
							onclick={() => (suit = suit === s ? null : s)}
						>
							<SuitGlyph suit={s} size={18} />
							<span class="tabular-nums">{counts[s]}</span>
						</button>
					{/each}
				</div>
			{/if}
			{#if shown.length}
				<ul class="flex flex-col gap-1.5">
					{#each shown as c (c.card)}
						{@const d = c.face !== null ? cardOf(c.face) : undefined}
						<li class="rounded-lg bg-surface-2 p-1.5">
							<button
								type="button"
								class="block min-h-11 w-full text-left"
								aria-expanded={open === c.card}
								onclick={() => (open = open === c.card ? null : c.card)}
							>
								<CardFace face={c.face} small />
								{#if d}
									<span
										class="mt-1 block px-1 text-xs text-ink-soft"
										class:truncate={open !== c.card}
									>
										{cardText(d)}
									</span>
								{/if}
							</button>
							{#if open === c.card && d}
								<p class="px-1 pt-1 text-xs text-ink-soft">
									{SUIT_NAME[d.suit]} card · costs {costText(d.cost)}
								</p>
							{/if}
							{#if take?.cards.includes(c.card)}
								<button
									type="button"
									class="btn-primary mt-1.5 h-11 w-full"
									onclick={() => {
										take.run(c.card);
										tab = null;
									}}
								>
									Take {d?.name ?? 'it'}
								</button>
							{/if}
						</li>
					{/each}
				</ul>
			{:else}
				<p class="text-sm text-ink-soft">
					{tab === 'dominance'
						? 'No dominance cards beside the board.'
						: suit
							? `No ${SUIT_NAME[suit]} cards in the discards.`
							: 'The discard pile is empty.'}
				</p>
			{/if}
		{/if}
	</div>
</Sheet>
