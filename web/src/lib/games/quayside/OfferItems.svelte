<!--
	What one side of an offer moves: its lots (with the shop on them), tiles, "any" trades and money,
	each in the symbol it wears everywhere (`symbols.ts`). In a see-through dock the chips are
	half-clear like everything there (`--dock-fill`); elsewhere they sit on `surface-2`.
-->
<script lang="ts">
	import Sym from '#lib/design/Sym.svelte';
	import { TRADES, marks, marksShort, type Bundle, type PublicView } from '#lib/engine/quayside.js';
	import { QS } from './symbols.js';
	import TradeTile from './TradeTile.svelte';

	interface Props {
		bundle: Bundle;
		pub: PublicView;
		/** A one-line summary: no shop names, small tiles, money as "30k". */
		short?: boolean;
	}
	let { bundle: b, pub, short = false }: Props = $props();

	const tradeOf = (card: number) => pub.tileTrades.find(([c]) => c === card)?.[1] ?? null;
</script>

{#if !b.lots.length && !b.tiles.length && !b.money && !b.trades.length}
	<span class="text-ink-soft">nothing</span>
{/if}
{#each b.lots as lot (lot)}
	{@const shop = pub.lots[lot]?.shop ?? null}
	<span class="item" class:short>
		<Sym set={QS} of="lot" seat={pub.lots[lot]?.owner ?? null} size={16} />
		Lot {lot + 1}{#if shop !== null && !short}<span class="text-ink-soft">
				&nbsp;· {TRADES[shop].name}
			</span>{/if}
	</span>
{/each}
{#each b.tiles as card (card)}
	{@const t = tradeOf(card)}
	{#if t !== null}<TradeTile trade={t} size={short ? 'xs' : 'sm'} />{/if}
{/each}
{#each b.trades as t, i (i)}
	<span class="inline-flex items-center gap-1">
		{#if !short}<span class="text-xs text-ink-soft">any</span>{/if}<TradeTile
			trade={t}
			size={short ? 'xs' : 'sm'}
		/>
	</span>
{/each}
{#if b.money}<span class="item tabular-nums" class:short>
		<Sym set={QS} of="money" size={short ? 13 : 15} />
		{short ? marksShort(b.money) : marks(b.money)}
	</span>{/if}

<style>
	.item {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		border-radius: 0.5rem;
		background: var(--dock-fill, var(--surface-2));
		padding: 0.15rem 0.5rem;
		font-weight: 500;
		white-space: nowrap;
	}
	.item.short {
		padding: 0.05rem 0.35rem;
		font-family: var(--font-mono);
		font-size: 0.72rem;
		font-weight: 600;
	}
</style>
