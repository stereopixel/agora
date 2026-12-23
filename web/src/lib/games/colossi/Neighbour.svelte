<!-- A neighbour's city: who, their figures, what they sell you and for how much, and what stands
     there. `tight`: a phone's cell, without the buildings (a tap opens the whole city). -->
<script lang="ts">
	import SeatChip from '#lib/design/SeatChip.svelte';
	import { seatVar } from '#lib/design/table/seats.js';
	import type { CityView, GoodSet, Play } from '#lib/engine/colossi.js';
	import { goodsIn } from './data.js';
	import Figures from './Figures.svelte';
	import Goods from './Goods.svelte';
	import Mark from './Mark.svelte';
	import MonumentView from './MonumentView.svelte';
	import Buildings from './Buildings.svelte';
	import Played from './Played.svelte';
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
		/** What they just did, while everyone's cards are up. */
		play?: { play: Play; age: number } | null;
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
		play = null,
		onopen,
		oncard
	}: Props = $props();
	let w = $state(0);
	/** A tablet's or a small window's column: figures under the name, the stages as a number. */
	const narrow = $derived(w > 0 && w < 330);
	const dear = $derived(city.sells.filter((u) => (u & cheap) !== u));
	const low = $derived(city.sells.filter((u) => (u & cheap) === u));
	/** A phone's cell keeps two rows for goods, however many there are, so the table never moves. */
	const count = $derived(city.sells.reduce((n, u) => n + goodsIn(u).length, 0));
	const goods = $derived(!tight ? 22 : count > 9 ? 14 : 18);
	const turn = $derived(people.thinking(seat));
	const arrow = $derived((flow === 'to') === (side === 'left') ? '←' : '→');
</script>

<section
	bind:clientWidth={w}
	class="near {side}"
	class:narrow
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
			{#if !tight && !narrow}
				<small>{flow === 'to' ? `${arrow} takes your cards` : `${arrow} hands you theirs`}</small>
			{/if}
		</span>
		{#if !tight && !narrow}<Figures {city} {score} size={19} />
		{:else}<span data-stat="score" class="score">
				<Mark
					of="point"
					size={tight ? 17 : 20}
					n={score ?? city.points}
					label="{score ?? city.points} points as things stand"
				/>
			</span>{/if}
	</button>
	{#if tight || narrow}<Figures {city} size={tight ? 16 : 18} stages points={false} />{/if}
	<div class="sells" data-sells={seat}>
		{#if !tight && !narrow}<span class="cap">Sells you</span>{/if}
		{#if low.length}
			<span class="lot">
				<Goods sets={low} size={goods} /><Mark of="coin" size={15} n={1} label="1 coin each" />
			</span>
		{/if}
		{#if dear.length}
			<span class="lot">
				<Goods sets={dear} size={goods} /><Mark of="coin" size={15} n={2} label="2 coins each" />
			</span>
		{/if}
	</div>
	{#if !tight}
		<div class="body">
			{#if !narrow}<MonumentView {city} {seat} small />{/if}
			<Buildings {city} from="names" {oncard} />
		</div>
	{/if}
	{#if play}<Played {...play} shape={tight ? 'cell' : 'card'} />{/if}
</section>

<style>
	.near {
		position: relative;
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
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: 0.95rem;
		line-height: 1.15;
	}
	small {
		color: var(--ink-soft);
		font-size: 0.75rem;
		line-height: 1.2;
	}
	.score {
		font-size: 1.1rem;
	}
	.tight > :global(.figures) {
		justify-content: space-between;
		font-size: 0.95rem;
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
		flex-wrap: wrap;
		align-items: center;
		gap: 0.15rem 0.2rem;
	}
	.lot > :global(.goods) {
		display: contents;
	}
	.body {
		display: grid;
		min-height: 0;
		flex: 1;
		grid-template-columns: 4.5rem minmax(0, 1fr);
		gap: 0.4rem;
	}
	.tight {
		gap: 0.15rem;
		padding: 0.25rem 0.35rem;
	}
	.narrow .body {
		grid-template-columns: minmax(0, 1fr);
	}
	.body > :global(.monument) {
		aspect-ratio: 3 / 4;
		align-self: start;
	}
	.tight .sells {
		height: 2.65rem;
		align-content: flex-start;
		row-gap: 0.15rem;
	}
	.tight .head {
		min-height: 2.75rem;
		gap: 0.35rem;
	}
	.tight .name {
		font-size: 0.8125rem;
	}
	@media (max-height: 540px) and (min-aspect-ratio: 4/3) {
		.tight > :global(.figures) {
			gap: 0.2rem;
			font-size: 0.8125rem;
		}
		.tight .sells {
			height: 1.9rem;
			gap: 0.1rem 0.3rem;
		}
		.tight .sells :global(:is(img, svg)) {
			width: 14px;
			height: 14px;
		}
		.tight .head {
			min-height: 2rem;
		}
	}
</style>
