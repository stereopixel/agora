<!--
	The trade panel, docked over the town's margin (`MarginDock`). On a wide screen it is where every
	offer lives while trading (`list`): those waiting on you first, then yours, others' and turned-down
	ones, so your side of the table never grows for them. Making an offer opens the form
	(`OfferForm`) in the same panel, with Send in its foot under the offer it sends. On a phone the
	offers sit in the sheet's Offers tab and the panel only makes an offer. What a trade moves is lit
	on the board, the hands and your purse by the table's spotlight.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import MarginDock from '#lib/design/table/MarginDock.svelte';
	import type { PublicView } from '#lib/engine/quayside.js';
	import OfferForm, { type Draft } from './OfferForm.svelte';

	interface Props {
		pub: PublicView;
		me: number;
		name: (seat: number) => string;
		wide: boolean;
		draft: Draft;
		side?: 'give' | 'take';
		/** The offers, when the panel lists them rather than making one. */
		list?: Snippet | null;
		/** How many offers the list holds, for its heading. */
		count?: number;
		/** Sending the offer being made (its button sits in the panel's foot). */
		send?: { label: string; disabled: boolean; onclick: () => void };
		onclose: () => void;
		height?: number;
	}
	let {
		pub,
		me,
		name,
		wide,
		draft = $bindable(),
		side = $bindable('give'),
		list = null,
		count = 0,
		send,
		onclose,
		height = $bindable(0)
	}: Props = $props();
</script>

{#snippet head()}
	{#if list}
		<p class="title">
			Offers{#if count}<span class="count">{count}</span>{/if}
		</p>
	{:else}
		<p class="title">To {draft.to === null ? 'anyone' : name(draft.to)}</p>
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
	label={list ? 'Offers' : 'Make an offer'}
	{head}
	foot={!list && send ? sendFoot : undefined}
	{wide}
	{onclose}
	bind:height
	tut={list ? 'offers-panel' : 'trade-dock'}
>
	{#if list}
		{@render list()}
	{:else}
		<OfferForm bind:draft bind:side {pub} {me} {name} />
	{/if}
</MarginDock>

<style>
	.title {
		display: flex;
		min-width: 0;
		align-items: center;
		gap: 0.4rem;
		overflow: hidden;
		font-family: var(--font-brand);
		font-size: 0.95rem;
		font-weight: 700;
		white-space: nowrap;
		text-overflow: ellipsis;
	}
	.count {
		font-family: var(--font-mono);
		font-size: 0.75rem;
		font-weight: 600;
	}
</style>
