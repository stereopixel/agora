<!-- A rival's faction in one row on their card (`facts.ts`): counts, the Edict, or their items. -->
<script lang="ts">
	import Sym from '#lib/design/Sym.svelte';
	import { tooltip } from '#lib/design/tooltip.js';
	import type { Column, PublicView } from '#lib/engine/briarwood.js';
	import { COLUMN_NAME, ITEM_NAME, SUIT_NAME, cardOf } from '../data.js';
	import ItemGlyph from '../ItemGlyph.svelte';
	import SuitGlyph from '../SuitGlyph.svelte';
	import { BW, type BwSymbol } from '../symbols.js';
	import { sideOf, type Fact } from './facts.js';

	let { pub, seat }: { pub: PublicView; seat: number } = $props();
	const side = $derived(sideOf(pub, seat));
	const COLUMN_SYM: Record<Column, BwSymbol> = {
		recruit: 'warrior',
		move: 'boots',
		battle: 'sword',
		build: 'hammer'
	};
	const suitsOf = (c: PublicView['edict'][number]) => [
		...Array.from({ length: c.stewards }, () => 'bird' as const),
		...c.cards.flatMap((x) => (x.face === null ? [] : [cardOf(x.face)!.suit]))
	];
	const now = $derived(
		pub.turn?.seat === seat && pub.turn.stage.type === 'day' ? pub.turn.column : -1
	);
</script>

{#snippet facts(list: Fact[])}
	{#each list as f (f.id)}
		<span class="fact" {@attach tooltip(f.tip)}>
			<span class="sr-only">{f.tip}.</span>
			{#if 'suits' in f}
				{#if f.sym}<Sym set={BW} of={f.sym} {seat} size={22} />{/if}
				{#each f.suits as s (s)}<SuitGlyph suit={s} size={18} />{:else}<b>–</b>{/each}
			{:else}
				<Sym set={BW} of={f.sym} {seat} size={22} /><b>{f.value}</b>
			{/if}
		</span>
	{/each}
{/snippet}

<span class="side">
	{#if side?.kind === 'facts'}
		{@render facts(side.facts)}
	{:else if side?.kind === 'edict'}
		{#each pub.edict as c, i (c.column)}
			{@const suits = suitsOf(c)}
			<span
				class="fact column"
				class:now={now === i}
				{@attach tooltip(
					`Edict, ${COLUMN_NAME[c.column]}: ${suits.map((s) => SUIT_NAME[s]).join(', ') || 'empty'}`
				)}
			>
				<span class="sr-only">{COLUMN_NAME[c.column]}: {suits.length}.</span>
				<Sym set={BW} of={COLUMN_SYM[c.column]} {seat} size={18} />
				<span class="fan">
					{#each suits as s, k (k)}<SuitGlyph suit={s} size={18} />{:else}<b>–</b>{/each}
				</span>
			</span>
		{/each}
	{:else if side?.kind === 'items'}
		<span class="fan items">
			{#each side.items as x, i (i)}
				<span
					class="item"
					class:down={!x.up}
					class:broken={x.damaged}
					role="img"
					aria-label="{ITEM_NAME[x.item]}, {x.damaged ? 'damaged' : x.up ? 'ready' : 'used'}"
				>
					<ItemGlyph item={x.item} size={20} />
				</span>
			{/each}
		</span>
		{@render facts(side.more)}
	{/if}
</span>

<style>
	.side {
		display: flex;
		width: 100%;
		min-width: 0;
		height: 2rem;
		align-items: center;
		gap: 0.7rem;
		container-type: inline-size;
	}
	/* four rivals on a tablet: smaller, so nothing runs out of the card */
	@media (max-width: 1100px) {
		.side {
			gap: 0.3rem;
		}
	}
	@container (max-width: 10.5rem) {
		/* the Edict's four columns touch, to leave the suits their size */
		.side > .column {
			flex: 1 1 auto;
			gap: 0.05rem;
			margin-left: -0.15rem;
			padding-left: 0.15rem;
		}
		.column > :global(:is(img, svg)) {
			width: 14px;
		}
		.fact:not(.column) {
			gap: 0.05rem;
			font-size: 0.78rem;
		}
		.fact:not(.column) :global(:is(img, svg)) {
			width: 15px;
			height: 18px;
			object-fit: contain;
		}
	}
	.fact {
		display: inline-flex;
		min-width: 0;
		align-items: center;
		gap: 0.2rem;
		font-size: 0.85rem;
		font-variant-numeric: tabular-nums;
	}
	.column {
		flex: 1 1 0;
	}
	.column + .column {
		border-left: 1px solid var(--line);
		padding-left: 0.4rem;
	}
	.column.now {
		box-shadow: inset 0 -2px 0 var(--accent);
	}
	/* a long column or satchel overlaps, never wraps */
	.fan {
		display: flex;
		min-width: 0;
	}
	.fan > :global(*) {
		flex: 0 1 auto;
		min-width: 0.55rem;
		overflow: visible;
	}
	.items {
		flex: 0 1 auto;
		gap: 2px;
	}
	.item {
		display: grid;
		width: 1.7rem;
		height: 1.7rem;
		place-items: center;
		border: 1px solid var(--line-strong);
		border-radius: 0.35rem;
		background: var(--surface-2);
	}
	.item.down {
		border-style: dashed;
		opacity: 0.5;
	}
	.item.broken {
		border-color: var(--danger);
		opacity: 0.6;
	}
</style>
