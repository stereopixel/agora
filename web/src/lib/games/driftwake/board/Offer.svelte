<!--
	Terms on the table: what each named player gets and who has agreed, with your answer on the card
	itself (several may lie here at once). Agreed by all, the Mission Leader launches it from here,
	picking who plays first.
-->
<script lang="ts">
	import { seatVar } from '#lib/design/table/seats.js';
	import type { Action, Proposal } from '#lib/engine/driftwake.js';
	import { ofType } from '../plan.js';
	import type { Seat } from './seat.js';
	import Share from './Share.svelte';

	interface Props {
		offer: Proposal;
		me: number;
		legal: Action[];
		busy: boolean;
		seat: (s: number) => Seat;
		onsend: (a: Action) => void;
		/** Puts it in the form, to change it; null when you may not propose. */
		onchange: (() => void) | null;
	}
	let { offer, me, legal, busy, seat, onsend, onchange }: Props = $props();
	const mine = $derived(offer.from === me);
	const accept = $derived(ofType(legal, 'accept').find((a) => a.id === offer.id));
	const decline = $derived(ofType(legal, 'decline').find((a) => a.id === offer.id));
	const launches = $derived(ofType(legal, 'launch').filter((a) => a.id === offer.id));
	const starters = $derived([...new Set(launches.map((a) => a.order[0]))]);
	let first = $state<number | null>(null);
	const starts = $derived(first !== null && starters.includes(first) ? first : me);
	const launch = $derived(launches.find((a) => a.order[0] === starts) ?? launches[0]);
</script>

<article class="offer" class:asks={!!accept || !!launch} data-offer={offer.id}>
	<h4>{mine ? 'Your terms' : `${seat(offer.from).name}'s terms`}</h4>
	<ul>
		{#each offer.shares as s (s.seat)}
			{@const yes = offer.accepted.includes(s.seat)}
			<li style:--c={seatVar(s.seat)}>
				<span class="name">{seat(s.seat).name}</span>
				<small class:yes>{yes ? 'agrees' : 'thinking'}</small>
				<Share share={s} dice />
			</li>
		{/each}
	</ul>
	{#if launch}
		{#if starters.length > 1}
			<div class="first" role="radiogroup" aria-label="Who plays first">
				<small>First to play</small>
				{#each starters as s (s)}
					<button
						type="button"
						role="radio"
						aria-checked={starts === s}
						onclick={() => (first = s)}
					>
						{seat(s).name}
					</button>
				{/each}
			</div>
		{/if}
		<button
			type="button"
			class="btn-accent h-11 w-full justify-center"
			data-tut="btn-launch"
			disabled={busy}
			onclick={() => onsend(launch)}
		>
			Launch
		</button>
	{/if}
	{#if accept || decline || onchange}
		<div class="answers">
			{#if decline}
				<button
					type="button"
					class="btn-ghost h-11"
					data-tut="btn-decline"
					disabled={busy}
					onclick={() => onsend(decline)}
				>
					{mine ? 'Withdraw' : 'Decline'}
				</button>
			{/if}
			{#if onchange}
				<button type="button" class="btn-ghost h-11" onclick={onchange}>Change it</button>
			{/if}
			{#if accept}
				<button
					type="button"
					class="btn-accent h-11"
					data-tut="btn-accept"
					disabled={busy}
					onclick={() => onsend(accept)}
				>
					Agree
				</button>
			{/if}
		</div>
	{/if}
</article>

<style>
	.offer {
		border: 2px solid var(--line-strong);
		border-radius: 0.6rem;
		background: var(--surface);
		padding: 0.55rem 0.6rem;
		color: var(--ink);
		font-size: 0.85rem;
	}
	.asks {
		border-color: var(--accent);
		box-shadow: 3px 3px 0 var(--shadow-ink);
	}
	h4 {
		font-weight: 800;
	}
	li {
		display: flex;
		min-height: 1.7rem;
		align-items: center;
		gap: 0.4rem;
		margin-block: 0.3rem;
		border-left: 4px solid var(--c);
		padding-left: 0.45rem;
	}
	.name {
		overflow: hidden;
		font-weight: 700;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	small {
		color: var(--ink-soft);
	}
	small.yes {
		color: var(--good);
		font-weight: 700;
	}
	li :global(.share) {
		margin-left: auto;
	}
	.answers {
		display: flex;
		justify-content: flex-end;
		gap: 0.4rem;
		margin-top: 0.4rem;
	}
	.answers button {
		padding-inline: 0.6rem;
	}
	/* too narrow for three in a row: the answer that matters gets its own */
	@container scene (min-width: 44rem) {
		.answers {
			display: grid;
			grid-auto-flow: row;
			grid-template-columns: repeat(auto-fit, minmax(5.5rem, 1fr));
		}
		.answers button:last-child {
			grid-column: 1 / -1;
			order: -1;
		}
	}
	.first {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.3rem;
		margin: 0.4rem 0;
	}
	.first small {
		width: 100%;
	}
	.first button {
		min-height: 2.25rem;
		border: 2px solid var(--line-strong);
		border-radius: 0.4rem;
		padding: 0 0.6rem;
		font-weight: 700;
	}
	.first [aria-checked='true'] {
		border-color: var(--ink);
		background: var(--ink);
		color: var(--surface);
	}
</style>
