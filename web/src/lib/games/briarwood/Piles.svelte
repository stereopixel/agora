<!--
	The table's shared piles, on the woods: the deck face down, the discards face up (anyone may
	look through them), the dominance cards beside the board and the items still to craft. Each
	opens the pile sheet. `compact` is the phone's chip row.
-->
<script lang="ts">
	import type { PublicView } from '#lib/engine/briarwood.js';
	import CardFace from './CardFace.svelte';
	import ItemGlyph from './ItemGlyph.svelte';
	import SuitGlyph from './SuitGlyph.svelte';
	import { cardOf } from './data.js';
	import type { PileTab } from './piles.js';

	let {
		pub,
		compact = false,
		onopen
	}: { pub: PublicView; compact?: boolean; onopen: (tab: PileTab) => void } = $props();

	const top = $derived(pub.discard[pub.discard.length - 1]);
	const topDef = $derived(top?.face != null ? cardOf(top.face) : undefined);
	const items = $derived(pub.items.reduce((n, [, k]) => n + k, 0));
</script>

{#if compact}
	<!-- the phone's one button: the deck and the discards; the rest is a tab away -->
	<button
		type="button"
		class="chip"
		data-discard
		data-deck
		aria-label="Deck {pub.deck} cards, discards {pub.discard.length}. Browse the piles"
		onclick={() => onopen('discard')}
	>
		<span class="count"><span class="deck" aria-hidden="true"></span><b>{pub.deck}</b></span>
		<span class="count">
			{#if topDef}<SuitGlyph suit={topDef.suit} size={18} />{:else}<span class="slot"></span>{/if}
			<b>{pub.discard.length}</b>
		</span>
	</button>
{:else}
	<div class="piles" role="group" aria-label="The shared piles">
		<div class="pile" data-deck title="The draw pile">
			<span class="deck" aria-hidden="true"></span>
			<span class="words"><b>{pub.deck}</b> <span>deck</span></span>
		</div>
		<button
			type="button"
			class="pile press"
			data-discard
			aria-label="Discard pile, {pub.discard.length} cards{topDef
				? `, ${topDef.name} on top`
				: ''}. Browse it"
			onclick={() => onopen('discard')}
		>
			<span class="top">
				{#if top}<CardFace face={top.face} />{:else}<span class="slot"></span>{/if}
			</span>
			<span class="words"><b>{pub.discard.length}</b> <span>discards</span></span>
		</button>
		{#if pub.available.length}
			<button
				type="button"
				class="pile press"
				aria-label="{pub.available.length} dominance cards beside the board. Look"
				onclick={() => onopen('dominance')}
			>
				<span class="flex" aria-hidden="true">
					{#each pub.available as c (c.card)}
						{@const d = c.face !== null ? cardOf(c.face) : undefined}
						{#if d}<SuitGlyph suit={d.suit} size={20} />{/if}
					{/each}
				</span>
				<span class="words"><span>dominance</span></span>
			</button>
		{/if}
		<button
			type="button"
			class="pile press"
			aria-label="{items} items left to craft. Look"
			onclick={() => onopen('items')}
		>
			<ItemGlyph item="bag" size={20} />
			<span class="words"><b>{items}</b> <span>items</span></span>
		</button>
	</div>
{/if}

<style>
	.piles {
		display: flex;
		width: 5.75rem;
		flex-direction: column;
		gap: 0.5rem;
		align-items: stretch;
		border-radius: 0.9rem;
		background: var(--surface);
		padding: 0.35rem;
		color: var(--ink);
		box-shadow: var(--shadow-float);
	}
	.pile {
		display: flex;
		min-width: 3.5rem;
		min-height: 3.5rem;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.2rem;
		border-radius: 0.6rem;
		padding: 0.25rem 0.6rem;
		font-size: 0.8rem;
		line-height: 1.1;
	}
	.press {
		background: var(--surface-2);
		cursor: pointer;
	}
	.press:hover {
		outline: 2px solid var(--accent);
	}
	.press:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.words b {
		font-size: 1rem;
		font-variant-numeric: tabular-nums;
	}
	.deck {
		width: 1.35rem;
		height: 1.75rem;
		border-radius: 0.25rem;
		border: 2px solid var(--bw-card);
		background: repeating-linear-gradient(
			45deg,
			var(--back-a, var(--bw-forest)) 0 4px,
			var(--back-b, var(--bw-forest-2)) 4px 8px
		);
		box-shadow:
			2px 2px 0 var(--bw-forest-2),
			0 0 0 1px var(--line);
	}
	.top {
		display: block;
		width: 4.25rem;
		height: 5.95rem;
		text-align: left;
	}
	.slot {
		display: block;
		height: 100%;
		min-height: 1.75rem;
		min-width: 1.35rem;
		border-radius: 0.25rem;
		border: 2px dashed var(--line-strong);
	}
	.chip {
		display: flex;
		min-height: 52px;
		align-items: center;
		gap: 0.6rem;
		border-radius: 0.8rem;
		background: var(--surface);
		padding: 0 0.65rem;
		color: var(--ink);
		box-shadow: var(--shadow-float);
	}
	.count {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.15rem;
		font-size: 0.8rem;
		line-height: 1;
		font-variant-numeric: tabular-nums;
	}
	.chip .deck {
		width: 0.9rem;
		height: 1.15rem;
		box-shadow: none;
	}
	.chip .slot {
		height: 1.15rem;
		min-width: 0.9rem;
	}
</style>
