<!-- The players who are not your neighbours: one slim card each, since neither their armies nor
     their goods touch you. A tap opens their city. -->
<script lang="ts">
	import SeatChip from '#lib/design/SeatChip.svelte';
	import { seatVar } from '#lib/design/table/seats.js';
	import type { Play, PublicView } from '#lib/engine/colossi.js';
	import Figures from './Figures.svelte';
	import Mark from './Mark.svelte';
	import Played from './Played.svelte';
	import type { People } from './view.js';

	interface Props {
		pub: PublicView;
		seats: readonly number[];
		people: People;
		scores?: readonly number[] | null;
		/** A phone: name over score. */
		tight?: boolean;
		picks?: { plays: readonly Play[]; age: number } | null;
		onopen: (seat: number) => void;
	}
	let { pub, seats, people, scores = null, tight = false, picks = null, onopen }: Props = $props();
	let w = $state(0);
	/** No room for every figure: strength and points. */
	const brief = $derived(tight || (w > 0 && w / seats.length < 330));
</script>

<div class="others" bind:clientWidth={w} class:tight style:--n={seats.length}>
	{#each seats as s (s)}
		{@const c = pub.cities[s]}
		{@const play = picks?.plays.find((p) => p.seat === s)}
		<button
			class="other"
			style:--c={seatVar(s)}
			data-mat-seat={s}
			onclick={() => onopen(s)}
			aria-label="Look at {people.name(s)}'s city"
		>
			<SeatChip
				seat={s}
				name={people.name(s)}
				avatar={people.avatar(s)}
				bot={people.bot(s)}
				online={people.bot(s) || people.online(s)}
				size={tight ? 'xs' : 'sm'}
				turn={people.thinking(s)}
			/>
			<b class="name">{people.name(s)}</b>
			{#if brief}
				{#if !tight}<Mark of="strength" size={18} n={c.arms} />{/if}
				<span data-stat="score"><Mark of="point" size={15} n={scores?.[s] ?? c.points} /></span>
			{:else}
				<Figures city={c} score={scores?.[s]} size={18} stages />
			{/if}
			{#if play && picks}<Played {play} age={picks.age} shape={tight ? 'dot' : 'strip'} />{/if}
		</button>
	{/each}
</div>

<style>
	.others {
		display: grid;
		grid-template-columns: repeat(var(--n), minmax(0, 27rem));
		justify-content: center;
		gap: 0.4rem;
	}
	.other {
		position: relative;
		display: flex;
		min-width: 0;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.45rem;
		border: 1.5px solid var(--c);
		border-radius: 0.7rem;
		background: var(--surface);
		padding: 0.25rem 0.5rem;
		text-align: left;
	}
	.other:hover {
		background: var(--surface-2);
	}
	.other:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.name {
		min-width: 0;
		flex: 1;
		overflow: hidden;
		font-size: 0.875rem;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.tight .other {
		gap: 0.25rem;
		padding: 0.2rem 0.3rem;
	}
	.tight .name {
		font-size: 0.75rem;
	}
</style>
