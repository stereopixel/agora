<!--
	One offer: who to whom (or to anyone), what each side moves, and what you can do about it
	(accept, decline, counter if it's to you; take it if it's to anyone; pick a taker or withdraw
	if it's yours).
-->
<script lang="ts">
	import Icon from '#lib/design/Icon.svelte';
	import OfferTimer from '#lib/design/OfferTimer.svelte';
	import SeatMark from '#lib/design/SeatMark.svelte';
	import Takers from '#lib/design/Takers.svelte';
	import { TRADES, marks, type Bundle, type Offer, type PublicView } from '#lib/engine/quayside.js';
	import Sym from '#lib/design/Sym.svelte';
	import { QS } from './symbols.js';
	import TradeTile from './TradeTile.svelte';

	interface Props {
		offer: Offer;
		pub: PublicView;
		me: number;
		who: (seat: number) => string;
		busy?: boolean;
		/** Whether the offer can still be met (both sides own everything). */
		valid?: boolean;
		onaccept?: () => void;
		ondecline?: () => void;
		oncounter?: () => void;
		onwithdraw?: () => void;
		/** An offer to anyone: why you can't take it (null: you can). */
		cannot?: string | null;
		onchoose?: (seat: number) => void;
		onbackout?: () => void;
		/** Both sides on one line (the tray on phones). */
		compact?: boolean;
		/** No card round it: it sits in a see-through dock over the board. */
		bare?: boolean;
		class?: string;
	}
	let {
		offer,
		pub,
		me,
		who,
		busy = false,
		valid = true,
		onaccept,
		ondecline,
		oncounter,
		onwithdraw,
		cannot = null,
		onchoose,
		onbackout,
		compact = false,
		bare = false,
		class: klass = ''
	}: Props = $props();

	const tradeOf = (card: number) => pub.tileTrades.find(([c]) => c === card)?.[1] ?? null;
	const mine = $derived(offer.from === me);
	const open = $derived(offer.to === null);
	/** You'd be the one giving `take`: it's to you, or to anyone and not yours. */
	const toMe = $derived(offer.to === me || (open && !mine));
	/**
	 * Whose colour each side wears: the colour its pieces are ringed in on the board and hands
	 * (`lights.ts`), what leaves you in yours, what comes to you in theirs.
	 */
	const giveSeat = $derived(mine ? me : offer.from);
	const takeSeat = $derived(mine ? (offer.to ?? me) : toMe ? me : (offer.to ?? offer.from));
	const title = $derived(
		open
			? mine
				? 'Your offer to anyone'
				: `${who(offer.from)} offers anyone`
			: offer.to === me
				? `${who(offer.from)} offers you`
				: mine
					? `Your offer to ${who(offer.to!)}`
					: `${who(offer.from)} → ${who(offer.to!)}`
	);
</script>

<!-- a side's word, in the colour its pieces are ringed in -->
{#snippet side(text: string, seat: number)}
	<span
		class="side spot-tag"
		style="--lit: var(--seat-{seat % 8}); --lit-ink: var(--on-seat-{seat %
			8}); --lit-tag: var(--seat-tag-{seat % 8})"
	>
		{text}
	</span>
{/snippet}

{#snippet items(b: Bundle)}
	{#if !b.lots.length && !b.tiles.length && !b.money && !b.trades.length}
		<span class="text-ink-soft">nothing</span>
	{/if}
	{#each b.lots as lot (lot)}
		{@const shop = pub.lots[lot]?.shop ?? null}
		<span class="item">
			<Sym set={QS} of="lot" seat={pub.lots[lot]?.owner ?? null} size={16} />
			Lot {lot + 1}{#if shop !== null}<span class="text-ink-soft">
					&nbsp;· {TRADES[shop].name}
				</span>{/if}
		</span>
	{/each}
	{#each b.tiles as card (card)}
		{@const t = tradeOf(card)}
		{#if t !== null}<TradeTile trade={t} size="sm" />{/if}
	{/each}
	{#each b.trades as t, i (i)}
		<span class="inline-flex items-center gap-1">
			<span class="text-xs text-ink-soft">any</span><TradeTile trade={t} size="sm" />
		</span>
	{/each}
	{#if b.money}<span class="item tabular-nums">
			<Sym set={QS} of="money" size={15} />
			{marks(b.money)}
		</span>{/if}
{/snippet}

<article
	class="relative text-sm text-ink {bare
		? ''
		: `rounded-2xl border border-line bg-surface ${compact ? 'p-2.5' : 'p-3'}`} {klass}"
	class:bare
>
	<p class="flex items-center gap-1.5 pr-8 font-semibold">
		<SeatMark seat={offer.from} size={11} />
		{title}
	</p>
	{#if compact}
		<div class="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
			{@render side(toMe ? 'You get' : 'Gives', giveSeat)}
			{@render items(offer.give)}
			{@render side(toMe ? 'You give' : 'For', takeSeat)}
			{@render items(offer.take)}
		</div>
	{:else}
		<div class="mt-2 grid grid-cols-[auto_1fr] items-center gap-x-2 gap-y-1.5">
			{@render side(toMe ? 'You get' : 'Gives', giveSeat)}
			<span class="flex flex-wrap items-center gap-1.5">{@render items(offer.give)}</span>
			{@render side(toMe ? 'You give' : 'For', takeSeat)}
			<span class="flex flex-wrap items-center gap-1.5">{@render items(offer.take)}</span>
		</div>
	{/if}
	{#if !valid}
		<p class="mt-2 flex items-center gap-1.5 text-xs text-warn">
			<Icon name="alert" size={14} /> Can't be met any more
		</p>
	{/if}
	{#if open}
		<div class={compact ? 'mt-2' : 'mt-3'}>
			<Takers
				from={offer.from}
				takers={offer.takers.map((t) => t.seat)}
				declined={offer.declined}
				others={pub.money.length - 1}
				{me}
				name={who}
				{busy}
				cannot={valid ? cannot : "Can't be met any more"}
				ontake={onaccept}
				{onchoose}
				{onbackout}
				{oncounter}
				{ondecline}
			/>
			{#if mine}
				<button class="btn-ghost btn-sm mt-1.5 h-11" disabled={busy} onclick={onwithdraw}>
					Withdraw
				</button>
			{/if}
		</div>
	{:else if toMe || mine}
		<div class="flex flex-wrap gap-2 {compact ? 'mt-2' : 'mt-3'}">
			{#if toMe}
				<button
					class="btn-primary btn-sm h-11 flex-1"
					data-tut="offer-accept"
					disabled={busy || !valid}
					onclick={onaccept}
				>
					Accept
				</button>
				<button class="btn-secondary btn-sm h-11" disabled={busy} onclick={oncounter}>
					Counter
				</button>
				<button class="btn-ghost btn-sm h-11" disabled={busy} onclick={ondecline}>Decline</button>
			{:else}
				<span class="flex flex-1 items-center gap-1.5 text-xs text-ink-soft">
					<Icon name="clock" size={14} /> Waiting for {who(offer.to ?? offer.from)}
				</span>
				<button class="btn-ghost btn-sm h-11" disabled={busy} onclick={onwithdraw}>Withdraw</button>
			{/if}
		</div>
	{/if}
	<OfferTimer id={offer.id} />
</article>

<style>
	.side {
		justify-self: start;
		padding: 0.1rem 0.35rem;
		font-size: 0.62rem;
		line-height: 1.1;
		text-shadow: none;
	}
	.item {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		border-radius: 0.5rem;
		background: var(--surface-2);
		padding: 0.15rem 0.5rem;
		font-weight: 500;
	}
	/* in a see-through dock, half-clear like everything there */
	.bare .item {
		background: var(--dock-fill, var(--surface-2));
	}
</style>
