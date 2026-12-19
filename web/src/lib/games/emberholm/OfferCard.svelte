<!-- An open trade offer: who to whom, the two sides, and what you can do about it. `compact`: in your mat on a phone, where the prompt already says who it is from. -->
<script lang="ts">
	import Icon from '#lib/design/Icon.svelte';
	import OfferTimer from '#lib/design/OfferTimer.svelte';
	import SeatMark from '#lib/design/SeatMark.svelte';
	import Takers from '#lib/design/Takers.svelte';
	import { openTo } from '#lib/engine/trade.js';
	import { affords, total, type Action, type Counts, type Offer } from '#lib/engine/emberholm.js';
	import Resource from './Resource.svelte';

	interface Props {
		o: Offer;
		me: number;
		have: Counts;
		busy: boolean;
		compact?: boolean;
		/** How many sit at the table. */
		players: number;
		who: (seat: number) => string;
		send: (a: Action) => unknown;
		onaccept: (o: Offer) => void;
		oncounter: (o: Offer) => void;
	}
	let {
		o,
		me,
		have,
		busy,
		compact = false,
		players,
		who,
		send,
		onaccept,
		oncounter
	}: Props = $props();
	const mine = $derived(o.from === me);
	const toYou = $derived(o.to === me || (o.to === null && !mine));
	const canPay = $derived(openTo(o, me) && affords(have, o.want));
</script>

{#snippet counts(c: Counts, size: 'sm' | 'md' = 'sm')}
	<span class="inline-flex flex-wrap items-center gap-1.5">
		{#each c as n, r (r)}
			{#if n}<Resource resource={r} count={n} {size} />{/if}
		{/each}
		{#if total(c) === 0}<span class="text-ink-soft">nothing</span>{/if}
	</span>
{/snippet}

<div class="offer" class:toyou={toYou} class:compact>
	<p
		class="flex items-center gap-1.5 pr-8 text-xs text-ink-soft"
		class:sr-only={compact && o.to === me}
	>
		<SeatMark seat={o.from} size={10} />{who(o.from)}
		<Icon name="arrow-right" size={12} />
		{#if o.to === null}
			<Icon name="people" size={12} />Anyone
		{:else}
			<SeatMark seat={o.to} size={10} />{who(o.to)}
		{/if}
	</p>
	<div
		class={compact
			? `flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm ${o.to === me ? 'pr-8' : 'mt-1'}`
			: 'mt-2 grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2 text-sm'}
	>
		<span class="text-ink-soft">{mine ? 'You give' : toYou ? 'You get' : 'Gives'}</span>
		{@render counts(o.gives)}
		<span class="text-ink-soft">{mine ? 'You get' : toYou ? 'You give' : 'Wants'}</span>
		{@render counts(o.want)}
	</div>
	{#if o.to === null}
		<div class={compact ? 'mt-1.5' : 'mt-2.5'}>
			<Takers
				from={o.from}
				takers={o.takers.map((t) => t.seat)}
				declined={o.declined}
				others={players - 1}
				{me}
				name={who}
				{busy}
				cannot={canPay ? null : "You don't hold what it asks for."}
				ontake={() => onaccept(o)}
				onchoose={(seat) => send({ type: 'choose', id: o.id, seat })}
				onbackout={() => send({ type: 'decline', id: o.id })}
				oncounter={() => oncounter(o)}
				ondecline={() => send({ type: 'decline', id: o.id })}
			/>
			{#if mine}
				<button
					class="btn-ghost btn-sm mt-1.5 h-11"
					disabled={busy}
					onclick={() => send({ type: 'withdraw', id: o.id })}
				>
					Withdraw
				</button>
			{/if}
		</div>
	{:else if toYou || mine}
		<div class="{compact ? 'mt-1.5' : 'mt-2.5'} flex flex-wrap gap-2">
			{#if toYou}
				<button
					class="btn-accent btn-sm h-11"
					data-tut="offer-accept"
					disabled={busy || !canPay}
					onclick={() => onaccept(o)}
				>
					<Icon name="check" size={16} /> Accept
				</button>
				<button class="btn-secondary btn-sm h-11" disabled={busy} onclick={() => oncounter(o)}>
					Counter
				</button>
				<button
					class="btn-ghost btn-sm h-11"
					disabled={busy}
					onclick={() => send({ type: 'decline', id: o.id })}
				>
					Decline
				</button>
				{#if !canPay}<p class="w-full text-xs text-ink-soft">
						You don't hold what it asks for.
					</p>{/if}
			{:else}
				<span class="flex items-center gap-1.5 text-xs text-ink-soft">
					<Icon name="clock" size={14} /> Waiting for {who(o.to ?? o.from)}
				</span>
				<button
					class="btn-ghost btn-sm ml-auto h-11"
					disabled={busy}
					onclick={() => send({ type: 'withdraw', id: o.id })}
				>
					Withdraw
				</button>
			{/if}
		</div>
	{/if}
	<OfferTimer id={o.id} />
</div>

<style>
	.offer {
		position: relative;
		border-radius: 0.875rem;
		border: 1px solid var(--line);
		background: var(--surface);
		padding: 0.65rem 0.75rem;
	}
	.offer.toyou {
		border-color: var(--accent);
	}
	.offer.compact {
		padding-block: 0.5rem;
	}
</style>
