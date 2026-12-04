<!--
	The Vagabond's board: its turn down the left; its relationships, satchel and damaged box in the
	middle; its character and the quests on the right.
-->
<script lang="ts">
	import type { PublicView, WItem } from '#lib/engine/briarwood.js';
	import ItemGlyph from '../ItemGlyph.svelte';
	import SuitGlyph from '../SuitGlyph.svelte';
	import { CHARACTER, ITEM_NAME, SUITS, SUIT_NAME, questOf } from '../data.js';
	import type { Guide } from '../faction.js';
	import { pack } from '../model.js';
	import Relationships from './Relationships.svelte';
	import TurnGuide from './TurnGuide.svelte';

	let { pub, guide }: { pub: PublicView; guide: Guide } = $props();
	const w = $derived(pub.vagabond!);
	const room = $derived(pack(w.items));
	const done = (suit: string) =>
		w.done.filter((c) => c.face !== null && questOf(c.face)?.suit === suit).length;
</script>

{#snippet items(list: WItem[], none: string)}
	<ul class="flex flex-wrap justify-center gap-1">
		{#each list as x, i (i)}
			<li class="item" class:down={!x.up}>
				<ItemGlyph item={x.item} size={22} />
				<span>{ITEM_NAME[x.item]}</span>
				{#if !x.up}<span class="sr-only">, exhausted</span>{/if}
			</li>
		{:else}
			<li class="text-ink-soft">{none}</li>
		{/each}
	</ul>
{/snippet}

<div class="cols">
	<section class="bw-paper"><TurnGuide {guide} /></section>
	<div class="flex min-w-0 flex-col gap-3 text-xs">
		<section class="bw-paper">
			<h4>Relationships</h4>
			<Relationships {pub} />
		</section>
		<section class="bw-paper">
			<h4>Satchel</h4>
			{@render items(
				w.items.filter((x) => !x.damaged),
				'Empty.'
			)}
			<p class="mt-1 text-center text-ink-soft">
				Dashed items are exhausted. The pack holds {room.held} of {room.limit}.
			</p>
		</section>
		<section class="bw-paper">
			<h4>Damaged</h4>
			{@render items(
				w.items.filter((x) => x.damaged),
				'Nothing damaged.'
			)}
		</section>
	</div>
	<div class="flex min-w-0 flex-col gap-3 text-xs">
		<section class="bw-paper">
			<h4>Character</h4>
			{#if w.character}
				{@const c = CHARACTER[w.character]}
				<p class="text-center text-sm font-bold">{c.name}</p>
				<p class="mt-1"><b>{c.special}.</b> {c.text}</p>
			{:else}
				<p class="text-center text-ink-soft">Not chosen yet.</p>
			{/if}
		</section>
		<section class="bw-paper">
			<h4>Quests</h4>
			<ul class="flex flex-col gap-1.5">
				{#each w.quests as card (card.card)}
					{@const q = card.face !== null ? questOf(card.face) : undefined}
					{#if q}
						<li class="flex items-center gap-1.5">
							<SuitGlyph suit={q.suit} size={18} />
							<span class="min-w-0 flex-1">
								{q.name}<span class="sr-only">, {SUIT_NAME[q.suit]}</span>
							</span>
							{#each q.items as it, k (k)}
								<span role="img" aria-label={ITEM_NAME[it]}><ItemGlyph item={it} size={18} /></span>
							{/each}
						</li>
					{/if}
				{/each}
			</ul>
			<p class="mt-2 flex flex-wrap items-center gap-x-2">
				Done:
				{#each SUITS.filter((x) => x !== 'bird') as suit (suit)}
					<span class="flex items-center gap-0.5 tabular-nums">
						<SuitGlyph {suit} size={14} /><span class="sr-only">{SUIT_NAME[suit]}</span>{done(suit)}
					</span>
				{/each}
				<span class="text-ink-soft">{w.questDeck} left</span>
			</p>
		</section>
	</div>
</div>

<style>
	.cols {
		display: grid;
		gap: 0.75rem;
	}
	@container (min-width: 46rem) {
		.cols {
			grid-template-columns: minmax(0, 5fr) minmax(0, 6fr) minmax(0, 4fr);
		}
	}
	.item {
		display: flex;
		width: 3.2rem;
		flex-direction: column;
		align-items: center;
		gap: 1px;
		border-radius: 0.4rem;
		border: 1px solid var(--line-strong);
		background: var(--surface-2);
		padding: 0.25rem 0;
		font-size: 0.6rem;
	}
	.item.down {
		border-style: dashed;
		background: var(--sunken);
		color: var(--ink-soft);
	}
</style>
