<!--
	The trade panel over the sea's right edge (`MarginDock`, see-through): the open offers, or the
	trade you're putting together. The bank is one more partner in the same form: with a player you
	tap cards onto each side, with the bank a set to give and the card to get.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { litStyle } from '#lib/design/table/seats.js';
	import MarginDock from '#lib/design/table/MarginDock.svelte';
	import { GOOD_NAMES, type Counts } from '#lib/engine/emberholm.js';
	import GoodCard from './GoodCard.svelte';
	import type { Trade } from './trade.svelte.js';

	interface Props {
		trade: Trade;
		goods: number;
		have: Counts;
		/** Cards of each good left in the bank. */
		bank: Counts;
		me: number;
		myTurn: boolean;
		name: (seat: number) => string;
		wide: boolean;
		busy: boolean;
		/** The offers, when the panel lists them rather than making one. */
		list: Snippet | null;
		count: number;
		onclose: () => void;
	}
	let { trade, goods, have, bank, me, myTurn, name, wide, busy, list, count, onclose }: Props =
		$props();

	const to = $derived(
		trade.bank ? 'the bank' : trade.partner === null ? 'anyone' : name(trade.partner)
	);
	const ready = $derived(trade.bank ? trade.bankReady : trade.offerReady);
	const picked = (side: 'give' | 'want', r: number) =>
		!trade.bank
			? trade[side][r]
			: side === 'give'
				? trade.bankGive === r
					? trade.ratios[r]
					: 0
				: trade.bankTake === r
					? 1
					: 0;
	const cant = (side: 'give' | 'want', r: number) =>
		side === 'give'
			? trade.bank
				? have[r] < trade.ratios[r]
				: have[r] === 0
			: trade.bank && (bank[r] === 0 || trade.bankGive === r);
</script>

{#snippet head()}
	<p class="title">
		{#if list}Offers{#if count}<span class="num text-xs">{count}</span>{/if}{:else}{trade.bank
				? 'With the bank'
				: `To ${to}`}{/if}
	</p>
{/snippet}

{#snippet foot()}
	<button
		class="btn-primary w-full"
		data-tut={trade.bank ? 'bank-confirm' : 'offer-send'}
		disabled={busy || !ready}
		onclick={() => (trade.bank ? trade.sendBank() : trade.sendOffer())}
	>
		{trade.bank ? 'Trade with the bank' : `Send to ${to}`}
	</button>
{/snippet}

{#snippet side(which: 'give' | 'want', word: string, seat: number | null)}
	<div class="side">
		<p class="line">
			<!-- the giver's colour; plain ink when that is nobody in particular (anyone, the bank) -->
			<span
				class="word spot-tag"
				class:nobody={seat === null}
				style={seat === null ? undefined : litStyle(seat)}
			>
				{word}
			</span>
			{#if trade.bank}<small class="dock-solid">
					{which === 'give' ? 'a set of one kind' : 'any 1 card'}
				</small>{/if}
		</p>
		<div class="picks" class:eight={goods > 5}>
			{#each Array(goods) as _, r (r)}
				{@const n = picked(which, r)}
				{@const good = GOOD_NAMES[r].toLowerCase()}
				<span class="pick" class:on={n > 0}>
					<button
						class="card"
						data-tut={trade.bank ? `bank-${which === 'give' ? 'give' : 'take'}:${r}` : undefined}
						aria-label="{which === 'give' ? 'Give' : 'Get'} {trade.bank && which === 'give'
							? trade.ratios[r]
							: 'one more'} {good}{n ? `, ${n} picked` : ''}"
						disabled={busy || cant(which, r)}
						onclick={() => trade.add(which, r)}
					>
						<GoodCard
							{r}
							pick
							off={cant(which, r)}
							n={n || (trade.bank && which === 'give' ? trade.ratios[r] : null)}
						/>
					</button>
					{#if n}
						<button
							class="less"
							aria-label="One {good} less"
							disabled={busy}
							onclick={() => trade.less(which, r)}
						>
							<span>−</span>
						</button>
					{/if}
				</span>
			{/each}
		</div>
	</div>
{/snippet}

<MarginDock
	label={list ? 'Offers' : 'Make a trade'}
	{head}
	foot={list ? undefined : foot}
	{wide}
	{onclose}
	tut={list ? 'offers-panel' : 'trade-dock'}
>
	{#if list}
		{@render list()}
	{:else}
		<div class="partners" role="group" aria-label="Trade with">
			{#if !trade.second}
				{#if myTurn}
					<button
						class="dock-solid"
						aria-pressed={!trade.bank && trade.partner === null}
						onclick={() => ((trade.bank = false), (trade.partner = null))}
					>
						Anyone
					</button>
				{/if}
				{#each trade.partners as s (s)}
					<button
						class="dock-solid"
						aria-pressed={!trade.bank && trade.partner === s}
						onclick={() => ((trade.bank = false), (trade.partner = s))}
					>
						{name(s)}
					</button>
				{/each}
			{/if}
			{#if myTurn}
				<button
					class="dock-solid"
					data-tut="trade-bank"
					aria-pressed={trade.bank}
					onclick={() => (trade.bank = true)}
				>
					Bank
				</button>
			{/if}
		</div>
		{@render side('give', 'You give', me)}
		{@render side('want', 'You get', trade.bank ? null : trade.partner)}
	{/if}
</MarginDock>

<style>
	.title {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		overflow: hidden;
		font-family: var(--font-brand);
		font-size: 0.95rem;
		font-weight: 700;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.partners {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem;
		margin-bottom: 0.5rem;
	}
	.partners button {
		min-height: 1.9rem;
		border: 1px solid var(--line-strong);
		border-radius: 0.4rem;
		padding: 0 0.45rem;
		font-size: 0.75rem;
		font-weight: 700;
	}
	.partners [aria-pressed='true'] {
		background: var(--ink);
		color: var(--surface);
		text-shadow: none;
	}
	.side {
		margin-bottom: 0.4rem;
		border: 1px solid var(--line-strong);
		border-radius: 0.6rem;
		padding: 0.4rem;
	}
	.line {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-bottom: 0.45rem;
	}
	.word {
		padding: 0.1rem 0.3rem;
		font-family: var(--font-mono);
		font-size: 0.6875rem;
		line-height: 1.1;
		text-shadow: none;
	}
	.word.nobody {
		background: var(--ink);
		color: var(--surface);
	}
	small {
		border-radius: 0.3rem;
		padding: 0.05rem 0.35rem;
		font-size: 0.72rem;
	}
	.picks {
		display: grid;
		grid-template-columns: repeat(5, minmax(0, 1fr));
		gap: 0.3rem;
	}
	.picks.eight {
		grid-template-columns: repeat(4, minmax(0, 1fr));
	}
	.pick {
		position: relative;
		height: 3.7rem;
		border-radius: 0.5rem;
	}
	.pick.on {
		outline: 3px solid var(--accent);
	}
	.card {
		display: block;
		width: 100%;
		height: 100%;
	}
	/* outside the card's corner; the round face is small, its target is not */
	.less {
		position: absolute;
		z-index: 2;
		top: -0.85rem;
		right: -0.8rem;
		display: grid;
		width: 1.75rem;
		height: 1.75rem;
		place-items: center;
	}
	.less span {
		display: grid;
		width: 1.15rem;
		height: 1.15rem;
		place-items: center;
		border: 1.5px solid var(--ink);
		border-radius: 99px;
		background: var(--surface);
		color: var(--ink);
		font-weight: 800;
		line-height: 1;
		text-shadow: none;
	}
	/* a phone: thumbs, and both sides in view over the lower part of the board, so each side's word
	   runs up its left edge */
	:global(.margin-dock:not(.wide):has(.partners)) {
		max-height: calc(100% - 0.75rem);
	}
	:global(.margin-dock:not(.wide)) .partners {
		margin-bottom: 0.3rem;
	}
	:global(.margin-dock:not(.wide)) .partners button {
		min-width: 2.75rem;
		min-height: 2.75rem;
	}
	:global(.margin-dock:not(.wide)) .side {
		display: flex;
		align-items: center;
		gap: 0.3rem;
		margin-bottom: 0.25rem;
		padding: 0.2rem;
	}
	:global(.margin-dock:not(.wide)) .line {
		margin: 0;
		rotate: 180deg;
		writing-mode: vertical-rl;
	}
	:global(.margin-dock:not(.wide)) .line small {
		display: none;
	}
	:global(.margin-dock:not(.wide)) .picks {
		flex: 1;
	}
	:global(.margin-dock:not(.wide)) .pick {
		height: 2.75rem;
	}
	:global(.margin-dock:not(.wide)) .word {
		padding: 0.25rem 0.1rem;
		font-size: 0.625rem;
	}
	:global(.margin-dock:not(.wide)) .less {
		top: -1rem;
		right: -0.9rem;
		width: 2.25rem;
		height: 2.25rem;
	}
</style>
