<!-- A neighbour's city: who, their figures, what they sell you and for how much, and what stands
     there. `tight`: a phone's cell, without the buildings (a tap opens the whole city). -->
<script lang="ts">
	import SeatChip from '#lib/design/SeatChip.svelte';
	import { seatVar } from '#lib/design/table/seats.js';
	import type { CityView, GoodSet } from '#lib/engine/colossi.js';
	import { standing } from './data.js';
	import Figures from './Figures.svelte';
	import Goods from './Goods.svelte';
	import Mark from './Mark.svelte';
	import MonumentView from './MonumentView.svelte';
	import Slab from './Slab.svelte';
	import type { People } from './view.js';

	interface Props {
		seat: number;
		city: CityView;
		people: People;
		side: 'left' | 'right';
		/** Goods they sell you for 1, not 2. */
		cheap: GoodSet;
		/** Hands pass this way: to them, or from them to you. */
		flow: 'to' | 'from';
		score?: number;
		tight?: boolean;
		onopen: (seat: number) => void;
		oncard: (id: number) => void;
	}
	let {
		seat,
		city,
		people,
		side,
		cheap,
		flow,
		score,
		tight = false,
		onopen,
		oncard
	}: Props = $props();
	const built = $derived(standing(city));
	const dear = $derived(city.sells.filter((u) => (u & cheap) !== u));
	const low = $derived(city.sells.filter((u) => (u & cheap) === u));
	const turn = $derived(people.thinking(seat));
	const arrow = $derived((flow === 'to') === (side === 'left') ? '←' : '→');
</script>

<section
	class="near {side}"
	class:tight
	style:--c={seatVar(seat)}
	data-mat-seat={seat}
	data-tut="near:{side}"
	aria-label="{people.name(seat)}, your {side} neighbour"
>
	<button class="head" onclick={() => onopen(seat)} aria-label="Look at {people.name(seat)}'s city">
		<SeatChip
			{seat}
			name={people.name(seat)}
			avatar={people.avatar(seat)}
			bot={people.bot(seat)}
			online={people.bot(seat) || people.online(seat)}
			size="sm"
			{turn}
		/>
		<span class="who">
			<b class="name">{people.name(seat)}</b>
			{#if !tight}
				<small>
					{flow === 'to' ? `${arrow} gets your cards next` : `${arrow} passes you theirs`}
				</small>
			{/if}
		</span>
		<Figures {city} {score} size={tight ? 16 : 19} />
	</button>
	<div class="sells" data-sells={seat}>
		{#if !tight}<span class="cap">Sells you</span>{/if}
		{#if low.length}
			<span class="lot">
				<Goods sets={low} size={tight ? 18 : 22} /><Mark
					of="coin"
					size={15}
					n={1}
					label="1 coin each"
				/>
			</span>
		{/if}
		{#if dear.length}
			<span class="lot">
				<Goods sets={dear} size={tight ? 18 : 22} /><Mark
					of="coin"
					size={15}
					n={2}
					label="2 coins each"
				/>
			</span>
		{/if}
	</div>
	{#if !tight}
		<div class="body">
			<MonumentView {city} {seat} small />
			<div class="slabs">
				{#each built as id (id)}<Slab {id} onopen={oncard} />{/each}
			</div>
		</div>
	{/if}
</section>

<style>
	.near {
		display: flex;
		min-width: 0;
		min-height: 0;
		flex-direction: column;
		gap: 0.4rem;
		border: 2px solid var(--c);
		border-radius: var(--ui-radius-panel);
		background: var(--surface);
		padding: 0.45rem;
	}
	.head {
		display: flex;
		width: 100%;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.5rem;
		text-align: left;
	}
	.head:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.who {
		display: grid;
		min-width: 0;
		flex: 1;
	}
	.name {
		overflow-wrap: anywhere;
		font-size: 0.95rem;
		line-height: 1.15;
	}
	small {
		color: var(--ink-soft);
		font-size: 0.75rem;
		line-height: 1.2;
	}
	.sells {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.25rem 0.6rem;
		min-height: 1.6rem;
	}
	.cap {
		color: var(--ink-soft);
		font-size: 0.8125rem;
	}
	.lot {
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
	}
	.body {
		display: grid;
		min-height: 0;
		flex: 1;
		grid-template-columns: 4.5rem minmax(0, 1fr);
		gap: 0.4rem;
	}
	.slabs {
		display: grid;
		align-content: start;
		grid-template-columns: repeat(auto-fill, minmax(6.2rem, 1fr));
		gap: 0.25rem;
	}
	.tight {
		gap: 0.15rem;
		padding: 0.25rem 0.35rem;
	}
	.tight .head {
		gap: 0.35rem;
	}
	.tight .name {
		font-size: 0.8125rem;
	}
</style>
