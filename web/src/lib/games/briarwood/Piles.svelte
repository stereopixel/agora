<!--
	The shared piles, in the woods' corner: the deck face down and the discards face up (anyone may
	look through them). A tap opens the pile sheet, with the dominance cards and the items to craft.
-->
<script lang="ts">
	import type { PublicView } from '#lib/engine/briarwood.js';
	import Sym from '#lib/design/Sym.svelte';
	import { BW } from './symbols.js';
	import SuitGlyph from './SuitGlyph.svelte';
	import { cardOf } from './data.js';
	import type { PileTab } from './piles.js';

	let { pub, onopen }: { pub: PublicView; onopen: (tab: PileTab) => void } = $props();

	const top = $derived(pub.discard[pub.discard.length - 1]);
	const topDef = $derived(top?.face != null ? cardOf(top.face) : undefined);
	const items = $derived(pub.items.reduce((n, [, k]) => n + k, 0));
</script>

<!-- the deck and the discards in one button; dominance and items are a tab away in its sheet -->
<button
	type="button"
	class="chip"
	aria-label="Deck {pub.deck} cards, discards {pub.discard
		.length}, {items} items left to craft. Browse the piles"
	onclick={() => onopen('discard')}
>
	<span class="count" data-deck>
		<span class="deck" aria-hidden="true"></span><b>{pub.deck}</b>
	</span>
	<span class="count" data-discard>
		{#if topDef}<SuitGlyph suit={topDef.suit} size={22} />{:else}<span class="slot"></span>{/if}
		<b>{pub.discard.length}</b>
	</span>
	{#if pub.available.length}
		<span class="count" title="Dominance cards beside the board">
			<Sym set={BW} of="point" size={20} /><b>{pub.available.length}</b>
		</span>
	{/if}
</button>

<style>
	.chip {
		display: flex;
		min-height: 3.25rem;
		align-items: center;
		gap: 0.75rem;
		border: var(--ui-w) solid var(--ui-panel-line);
		border-radius: 0.6rem;
		background: var(--surface);
		padding: 0 0.65rem;
		color: var(--ink);
		box-shadow: 3px 3px 0 var(--shadow-ink);
	}
	.chip:hover {
		border-color: var(--accent);
	}
	.chip:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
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
	.deck {
		width: 1.05rem;
		height: 1.35rem;
		border: 2px solid var(--bw-card);
		border-radius: 0.2rem;
		background: repeating-linear-gradient(
			45deg,
			var(--back-a, var(--bw-forest)) 0 4px,
			var(--back-b, var(--bw-forest-2)) 4px 8px
		);
	}
	.slot {
		width: 1.05rem;
		height: 1.35rem;
		border: 2px dashed var(--line-strong);
		border-radius: 0.2rem;
	}
</style>
