<!--
	One offer, in any game: the only offer card (a game wraps it with its own `items`). In a folding list (the trade panel over the board, or the phone's
	Offers tab) its heading row (who, how long is left, and a chevron) opens and folds it. Without
	`ontoggle` it stays open (a player's side on a phone), and `settled` shows only what it moved (a
	turned-down offer). Folded, one line says
	what each side moves. Open, it shows both sides, then what you can do: Accept, Counter or
	Decline when it's to you; I'll take it on an offer to anyone; pick who gets it, or Withdraw, when
	it's yours. Half-clear like the rest of the dock, so the board shows through.
-->
<script lang="ts">
	import { litStyle } from '#lib/design/table/seats.js';
	import Icon from '#lib/design/Icon.svelte';
	import OfferTimer from '#lib/design/OfferTimer.svelte';
	import SeatMark from '#lib/design/SeatMark.svelte';
	import type { Snippet } from 'svelte';
	import type { OfferFace, OpenOffer } from './offer-face.js';

	interface Props {
		offer: OpenOffer;
		/** How it reads to you (`offerFace`): its title, and each side's word and colour. */
		face: OfferFace;
		/** What a side moves, in the game's own symbols (`short`: on the folded line). */
		items: Snippet<['give' | 'take', boolean]>;
		/** How many other players could answer. */
		others: number;
		me: number;
		who: (seat: number) => string;
		/** Shown in full, with its answers. */
		open?: boolean;
		/** Tight, for the panel on a wide screen (mouse-sized controls); a phone keeps 44px taps. */
		dense?: boolean;
		/** Both sides on one line when open, for things small enough (goods and counts). */
		oneline?: boolean;
		/** Folds and opens it; without it, it stays open. */
		ontoggle?: () => void;
		/** Already answered (turned down): what it moved, with no timer or answers. */
		settled?: boolean;
		class?: string;
		/** It waits on your answer: edged in the accent. */
		waiting?: boolean;
		busy?: boolean;
		valid?: boolean;
		/** An offer to anyone: why you can't take it (null: you can). */
		cannot?: string | null;
		onaccept?: () => void;
		ondecline?: () => void;
		oncounter?: () => void;
		onwithdraw?: () => void;
		onchoose?: (seat: number) => void;
		onbackout?: () => void;
	}
	let {
		offer,
		face,
		items,
		others,
		me,
		who,
		open = true,
		dense = false,
		oneline = false,
		ontoggle,
		settled = false,
		class: klass = '',
		waiting = false,
		busy = false,
		valid = true,
		cannot = null,
		onaccept,
		ondecline,
		oncounter,
		onwithdraw,
		onchoose,
		onbackout
	}: Props = $props();

	/** The folded line's word for a side: "You get" is just "Get" there. */
	const brief = (word: string) => word.replace(/^You /, '').replace(/^./, (c) => c.toUpperCase());
	const takers = $derived(offer.takers.map((t) => t.seat));
	const taken = $derived(takers.includes(me));
	const wanted = $derived(
		takers.length === 0
			? ''
			: takers.length === 1
				? '1 player wants it'
				: `${takers.length} want it`
	);
</script>

<!-- a side's word, in the colour its pieces are ringed in -->
{#snippet tag(word: string, seat: number)}
	<span class="side spot-tag" style={litStyle(seat)}>
		{word}
	</span>
{/snippet}

{#snippet heading()}
	<SeatMark seat={offer.from} size={10} />
	<span class="title">{face.title}</span>
	{#if !settled}<OfferTimer id={offer.id} pill />{/if}
	{#if ontoggle}
		<Icon name="chevron" size={15} class="flex-none {open ? 'rotate-180' : ''}" />
	{/if}
{/snippet}

<article
	class="fold {klass}"
	class:open={open && !settled}
	class:waiting
	class:dense
	data-tut-keep={(open && !settled) || undefined}
>
	{#if ontoggle && !settled}
		<button class="head" aria-expanded={open} onclick={ontoggle}>{@render heading()}</button>
	{:else}
		<div class="head">{@render heading()}</div>
	{/if}

	{#if !open}
		<!-- folded: what each side moves, on one line -->
		<div class="summary">
			<span class="half">
				{@render tag(brief(face.give.word), face.give.seat)}
				{@render items('give', true)}
			</span>
			<Icon name="swap" size={13} class="flex-none text-ink-soft" />
			<span class="half">
				{@render tag(brief(face.take.word), face.take.seat)}
				{@render items('take', true)}
			</span>
		</div>
	{:else}
		<div class="strip" class:oneline>
			<div class="row">
				{@render tag(face.give.word, face.give.seat)}
				<span class="what">{@render items('give', false)}</span>
			</div>
			<div class="row">
				{@render tag(face.take.word, face.take.seat)}
				<span class="what">{@render items('take', false)}</span>
			</div>
		</div>
		{#if settled}
			<!-- answered: only what it moved -->
		{:else if !valid}
			<p class="note warn"><Icon name="alert" size={14} /> Can't be met any more</p>
		{/if}

		{#if settled}
			<!-- no answers -->
		{:else if face.open && face.mine}
			{#if takers.length}
				<p class="pick-label">Pick who gets it</p>
				<ul class="takers">
					{#each takers as s (s)}
						<li class="taker dock-solid">
							<SeatMark seat={s} size={10} />
							<span class="name">{who(s)}</span>
							<span class="ready">ready</span>
							<button
								class="btn-accent btn-sm act"
								aria-label="Trade with {who(s)}"
								disabled={busy}
								onclick={() => onchoose?.(s)}
							>
								<Icon name="check" size={15} /> Trade
							</button>
						</li>
					{/each}
				</ul>
			{/if}
			<div class="foot">
				<span class="note">
					{#if offer.declined.length}
						Declined: <b>{offer.declined.map(who).join(', ')}</b>
					{:else if takers.length}
						{wanted}
					{:else if offer.declined.length < others}
						Waiting for takers
					{/if}
					{#if !takers.length && offer.declined.length >= others}
						<span class="warn">Nobody wants it.</span>
					{/if}
				</span>
				<button class="btn-secondary btn-sm act" disabled={busy} onclick={onwithdraw}>
					Withdraw
				</button>
			</div>
		{:else if face.open && taken}
			<div class="foot">
				<span class="note">
					You're in. {who(offer.from)} is choosing{takers.length > 1
						? ` from ${takers.length}`
						: ''}.
				</span>
				<button class="btn-secondary btn-sm act" disabled={busy} onclick={onbackout}>
					Back out
				</button>
			</div>
		{:else if face.toMe}
			<div class="answers">
				<button
					class="btn-primary btn-sm act"
					data-tut="offer-accept"
					disabled={busy || !valid || (face.open && !!cannot)}
					onclick={onaccept}
				>
					{face.open ? 'Take it' : 'Accept'}
				</button>
				<button class="btn-secondary btn-sm act" disabled={busy} onclick={oncounter}>
					Counter
				</button>
				<button class="btn-secondary btn-sm act" disabled={busy} onclick={ondecline}>
					Decline
				</button>
			</div>
			{#if face.open && (wanted || cannot)}
				<p class="note">{cannot && valid ? cannot : wanted}</p>
			{/if}
		{:else if face.mine}
			<div class="foot">
				<span class="note">
					<Icon name="clock" size={14} /> Waiting for {who(offer.to ?? offer.from)}
				</span>
				<button class="btn-secondary btn-sm act" disabled={busy} onclick={onwithdraw}>
					Withdraw
				</button>
			</div>
		{/if}
	{/if}
</article>

<style>
	/* no fill of its own, like the offer form's parts: the dock's wash shows the board through it,
	   and only its chips are half-clear */
	.fold {
		display: flex;
		flex-direction: column;
		gap: 0.4rem;
		border-radius: 0.75rem;
		border: 1px solid var(--line-strong);
		padding: 0.25rem 0.5rem 0.5rem;
		font-size: 0.85rem;
		color: var(--ink);
	}
	.fold.open {
		border: var(--ui-w, 2px) solid var(--ink);
		box-shadow: 2px 2px 0 var(--ink);
	}
	.fold.waiting {
		border: var(--ui-w, 2px) solid var(--accent);
		box-shadow: 2px 2px 0 var(--accent);
	}
	.head {
		display: flex;
		min-height: 2.75rem;
		width: 100%;
		align-items: center;
		gap: 0.375rem;
		text-align: left;
	}
	.title {
		min-width: 0;
		flex: 1;
		overflow: hidden;
		font-weight: 700;
		white-space: nowrap;
		text-overflow: ellipsis;
	}
	/* folded: both sides on one line, each cut short rather than wrapping */
	.summary {
		display: flex;
		min-width: 0;
		align-items: center;
		gap: 0.35rem;
		border-top: 1px solid var(--line);
		padding-top: 0.35rem;
		font-size: 0.78rem;
	}
	.half {
		display: flex;
		min-width: 0;
		flex: 0 1 auto;
		align-items: center;
		gap: 0.25rem;
		overflow: hidden;
		white-space: nowrap;
	}
	.half:first-child {
		flex: 1 1 auto;
	}
	.strip {
		display: flex;
		flex-direction: column;
		gap: 0.3rem;
		border-radius: 0.5rem;
		border: 1px solid var(--line);
		padding: 0.35rem 0.45rem;
	}
	.oneline {
		flex-direction: row;
		flex-wrap: wrap;
		justify-content: space-between;
	}
	.oneline .row {
		justify-content: flex-start;
	}
	.row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
	}
	.what {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: flex-end;
		gap: 0.25rem;
	}
	.side {
		flex: none;
		padding: 0.1rem 0.3rem;
		font-family: var(--font-mono);
		font-size: 0.6rem;
		line-height: 1.1;
		text-shadow: none;
	}
	.pick-label {
		font-size: 0.72rem;
		font-weight: 600;
	}
	.takers {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
	}
	.taker {
		display: flex;
		align-items: center;
		gap: 0.375rem;
		border-radius: 0.5rem;
		border: 1px solid var(--line);
		padding: 0.15rem 0.15rem 0.15rem 0.5rem;
	}
	.name {
		min-width: 0;
		overflow: hidden;
		font-weight: 600;
		white-space: nowrap;
		text-overflow: ellipsis;
	}
	.ready {
		flex: 1;
		font-family: var(--font-mono);
		font-size: 0.68rem;
	}
	.foot {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		border-top: 1px solid var(--line);
		padding-top: 0.35rem;
	}
	.note {
		display: inline-flex;
		min-width: 0;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.25rem;
		font-size: 0.75rem;
	}
	.warn {
		color: var(--warn);
		font-weight: 600;
	}
	.answers {
		display: grid;
		grid-template-columns: 1.3fr 1fr 1fr;
		gap: 0.3rem;
	}
	.act {
		height: 2.75rem;
		min-width: 0;
		padding-inline: 0.5rem;
		font-size: 0.8125rem;
	}

	/* the wide panel: sized for a mouse (the tap rule is for phones), like the mockup */
	.dense {
		gap: 0.3rem;
		padding: 0.15rem 0.45rem 0.45rem;
		font-size: 0.78rem;
	}
	.dense .head {
		min-height: 1.9rem;
	}
	.dense .title {
		font-size: 0.8rem;
	}
	.dense .act {
		height: 1.9rem;
		border-radius: 0.4rem;
		font-size: 0.75rem;
	}
	.dense .taker {
		padding-block: 0.1rem;
	}
</style>
