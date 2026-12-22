<!-- The rail's (and phones' sheet's) one scroll: offers, what became of them, talk and deals. -->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { fade } from 'svelte/transition';
	import Icon from '#lib/design/Icon.svelte';
	import SeatMark from '#lib/design/SeatMark.svelte';
	import PlayersPanel from '../PlayersPanel.svelte';
	import type { GameTable } from '../table.svelte.js';
	import type { Trading } from '../trading.svelte.js';
	import type { Action, Offer as OfferT, PrivateView, PublicView } from '#lib/engine/quayside.js';
	import MyBusinesses from './MyBusinesses.svelte';
	import { bundleText, type Refused } from './table.logic.js';

	let {
		pub,
		me,
		seats,
		phase,
		wide,
		busy,
		motion,
		watch,
		book,
		turnedDown,
		deals,
		who,
		offerCard,
		onoffer,
		onsay
	}: {
		pub: PublicView | null;
		me: number;
		seats: number[];
		phase: PublicView['phase'];
		wide: boolean;
		busy: boolean;
		motion: number;
		watch: GameTable<PublicView, PrivateView, Action>;
		book: Trading<OfferT>;
		turnedDown: Refused[];
		deals: { key: number; year: number; text: string }[];
		who: (seat: number) => string;
		offerCard: Snippet<[OfferT]>;
		onoffer: (o: OfferT) => void;
		onsay: (text: string) => void;
	} = $props();

	let saying = $state('');
	function say() {
		const text = saying.trim();
		if (!text) return;
		saying = '';
		onsay(text);
	}
</script>

{#snippet who_(seat: number)}
	<span class="inline-flex items-center gap-1"><SeatMark {seat} size={10} />{who(seat)}</span>
{/snippet}

{#if !pub}
	<p class="text-sm text-ink-soft">The table is being set up.</p>
{:else}
	{#if !wide}
		{#if pub.businesses.some((b) => b.owner === me)}
			<h3 class="mb-1.5 text-sm font-semibold">Your businesses</h3>
			<MyBusinesses {pub} {me} />
		{/if}
		<div class="mt-5 flex min-h-11 items-center gap-2">
			<h3 class="flex-1 text-sm font-semibold">Offers</h3>
		</div>
		{#if book.ordered.length}
			<div class="mt-2 space-y-2">
				{#each book.ordered as o (o.id)}
					{@render offerCard(o)}
				{/each}
			</div>
		{:else}
			<p class="mt-1 text-sm text-ink-soft">
				{phase === 'trading'
					? 'No open offers. Use Offer by a player, or tap a lot on the board, to make one.'
					: 'Offers are made while trading, after the tiles are drawn.'}
			</p>
		{/if}
	{/if}
	{#if turnedDown.length}
		<h3 class="text-sm font-semibold" class:mt-4={!wide}>Turned down</h3>
		<ul class="mt-2 space-y-1.5">
			{#each turnedDown as t (t.offer.id)}
				<li class="refused">
					<p class="flex items-start gap-1.5 text-sm">
						<span class="mt-0.5 text-warn"><Icon name="close" size={14} /></span>
						<span class="min-w-0 flex-1">
							{who(t.offer.to!)} turned down {bundleText(t.offer.give, pub.tileTrades)} for {bundleText(
								t.offer.take,
								pub.tileTrades
							)}.
						</span>
					</p>
					{#if phase === 'trading'}
						<button
							class="btn-ghost btn-sm mt-1 h-11"
							disabled={busy}
							onclick={() => onoffer(t.offer)}
						>
							Change and offer again
						</button>
					{/if}
				</li>
			{/each}
		</ul>
	{/if}

	<h3 class="text-sm font-semibold" class:mt-6={!wide || turnedDown.length > 0}>Table talk</h3>
	<ol class="mt-2 space-y-1 text-sm">
		{#each pub.chat.filter((l) => !watch.isMuted(l.seat)).slice(-30) as line, i (i)}
			<li class="rounded-lg px-2 py-1.5 odd:bg-surface-2">
				<span class="font-medium">{@render who_(line.seat)}:</span>
				{line.text}
			</li>
		{:else}
			<li class="text-ink-soft">Nothing said yet.</li>
		{/each}
	</ol>
	{#if phase === 'trading'}
		<form
			class="mt-2 flex gap-2"
			onsubmit={(e) => {
				e.preventDefault();
				say();
			}}
		>
			<input
				class="field min-w-0 flex-1"
				maxlength="200"
				placeholder="Say something"
				aria-label="Say something to the table"
				bind:value={saying}
			/>
			<button class="btn-secondary btn-icon" aria-label="Send" disabled={!saying.trim()}>
				<Icon name="send" size={18} />
			</button>
		</form>
		<p class="mt-1 text-xs text-ink-soft">{pub.saysLeft[me]} messages left this year.</p>
	{/if}
	<h3 class="mt-6 text-sm font-semibold">Deals so far</h3>
	{#if deals.length}
		<ol class="mt-2 space-y-0.5 text-sm">
			{#each deals as e (e.key)}
				<li
					class="rounded-lg px-2 py-1.5 leading-snug odd:bg-surface-2"
					in:fade={{ duration: 150 * motion }}
				>
					<span class="text-ink-soft">Year {e.year + 1}:</span>
					{e.text}
				</li>
			{/each}
		</ol>
	{:else}
		<p class="mt-1 text-sm text-ink-soft">No deals yet.</p>
	{/if}
	{#if pub.history.length}
		<details class="more mt-6">
			<summary class="text-sm font-semibold">Income by year</summary>
			<div class="mt-2 overflow-x-auto rounded-xl border border-line">
				<table class="w-full text-sm tabular-nums">
					<thead class="bg-surface-2 text-ink-soft">
						<tr>
							<th class="px-2 py-2 text-left font-medium">Year</th>
							{#each seats as s (s)}
								<th class="px-2 py-2 text-right font-medium">
									<span class="inline-flex items-center gap-1">
										<SeatMark seat={s} size={10} />{who(s).slice(0, 5)}
									</span>
								</th>
							{/each}
						</tr>
					</thead>
					<tbody>
						{#each pub.history as paid, y (y)}
							<tr class="border-t border-line">
								<td class="px-2 py-1.5 text-ink-soft">{y + 1}</td>
								{#each paid as p, s (s)}
									<td class="px-2 py-1.5 text-right {s === me ? 'font-semibold' : ''}">
										{Math.round(p / 1000)}k
									</td>
								{/each}
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</details>
	{/if}
	<details class="more mt-3">
		<summary class="text-sm font-semibold">Players and seat codes</summary>
		<div class="mt-1"><PlayersPanel {watch} {seats} chat /></div>
	</details>
{/if}

<style>
	.refused {
		border-radius: 0.875rem;
		border: 1px dashed var(--line-strong);
		padding: 0.5rem 0.65rem 0.25rem;
		color: var(--ink-soft);
	}
	.more summary {
		display: flex;
		min-height: 2.75rem;
		cursor: pointer;
		align-items: center;
	}
</style>
