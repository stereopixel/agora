<!--
	Trading, docked over the town's margin (`MarginDock`): the offer you are making (`OfferForm`),
	or else the offers waiting on you, one at a time (‹ 1/2 ›). What it moves is lit on the
	board, the hands and your purse by the table's spotlight. Sending the offer is the dock's own
	foot, under the offer it sends.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import MarginDock from '#lib/design/table/MarginDock.svelte';
	import type { Offer, PublicView } from '#lib/engine/quayside.js';
	import OfferForm, { type Draft } from './OfferForm.svelte';

	interface Props {
		pub: PublicView;
		me: number;
		name: (seat: number) => string;
		wide: boolean;
		/** Making an offer: the draft, else the offers waiting on you. */
		composing: boolean;
		draft: Draft;
		side?: 'give' | 'take';
		queue: Offer[];
		at?: number;
		offerCard: Snippet<[Offer]>;
		/** Sending the offer being made (its button sits in the dock's foot). */
		send?: { label: string; disabled: boolean; onclick: () => void };
		onclose: () => void;
		height?: number;
	}
	let {
		pub,
		me,
		name,
		wide,
		composing,
		draft = $bindable(),
		side = $bindable('give'),
		queue,
		at = $bindable(0),
		offerCard,
		send,
		onclose,
		height = $bindable(0)
	}: Props = $props();

	const shown = $derived(queue[Math.min(at, queue.length - 1)]);
</script>

{#snippet head()}
	{#if composing}
		<p class="title">
			Offer to {draft.to === null ? 'anyone' : name(draft.to)}
		</p>
	{:else if shown}
		<p class="title">{queue.length > 1 ? 'Offers to you' : 'An offer to you'}</p>
	{/if}
{/snippet}

{#snippet sendFoot()}
	{#if send}
		<button
			class="btn-primary w-full"
			data-tut="offer-send"
			disabled={send.disabled}
			onclick={send.onclick}
		>
			{send.label}
		</button>
	{/if}
{/snippet}

<MarginDock
	label={composing ? 'Make an offer' : 'Offers to you'}
	{head}
	foot={composing && send ? sendFoot : undefined}
	{wide}
	{onclose}
	bind:height
	tut="trade-dock"
	queue={composing
		? null
		: {
				at,
				of: queue.length,
				onstep: (by) => (at = Math.max(0, Math.min(queue.length - 1, at + by)))
			}}
>
	{#if composing}
		<OfferForm bind:draft bind:side {pub} {me} {name} />
	{:else if shown}
		{@render offerCard(shown)}
	{/if}
</MarginDock>

<style>
	.title {
		overflow: hidden;
		font-family: var(--font-brand);
		font-size: 0.95rem;
		font-weight: 700;
		white-space: nowrap;
		text-overflow: ellipsis;
	}
</style>
