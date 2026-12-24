<!-- An opponent, one card in the row along the top: who, which way hands pass, their figures, what
     they sell you and for how much (or make, across the table), and how far their city is. A tap opens
     the whole city. `shape`: a phone's neighbour is a `cell`, a phone's player across a `chip`. -->
<script lang="ts">
	import SeatChip from '#lib/design/SeatChip.svelte';
	import { seatVar } from '#lib/design/table/seats.js';
	import type { CityView, GoodSet, Play } from '#lib/engine/colossi.js';
	import { board, goodsIn, tally } from './data.js';
	import Figures from './Figures.svelte';
	import Goods from './Goods.svelte';
	import Mark from './Mark.svelte';
	import Played from './Played.svelte';
	import Tally from './Tally.svelte';
	import type { People } from './view.js';

	interface Props {
		seat: number;
		city: CityView;
		people: People;
		/** Your neighbour on this side; null for the others. */
		side: 'left' | 'right' | null;
		/** Goods they sell you for 1, not 2. */
		cheap?: GoodSet;
		/** Hands pass this way: to them, or from them to you. */
		flow?: 'to' | 'from';
		shape?: 'card' | 'cell' | 'chip';
		/** What they just did, while everyone's cards are up. */
		play?: { play: Play; age: number } | null;
		onopen: (seat: number) => void;
	}
	let {
		seat,
		city,
		people,
		side,
		cheap = 0,
		flow = 'to',
		shape = 'card',
		play = null,
		onopen
	}: Props = $props();
	let w = $state(0);
	const chip = $derived(shape === 'chip');
	const cell = $derived(shape === 'cell');
	/** A full table's or a tablet's card: its figures get a row of their own. */
	const narrow = $derived(cell || (w > 0 && w < 345));
	const dear = $derived(city.sells.filter((u) => (u & cheap) !== u));
	const low = $derived(city.sells.filter((u) => (u & cheap) === u));
	/** The goods keep one row on a card (two in a phone's cell), however many there are. */
	const count = $derived(city.sells.reduce((n, u) => n + goodsIn(u).length, 0));
	const lots = $derived(side ? Number(low.length > 0) + Number(dear.length > 0) : 0);
	const kinds = $derived(tally(city).filter(([, n]) => n).length);
	/** Few goods: there is room to say what they are. */
	const said = $derived(!narrow && count < 4);
	const room = $derived(w - 24 - lots * 34 - (narrow ? 0 : 52 + kinds * 30) - (said ? 66 : 0));
	const goods = $derived(
		cell ? (count > 9 ? 14 : 18) : Math.max(12, Math.min(20, Math.floor(room / (count + 1.4))))
	);
	/** A tablet's card at a full table: no room for the stages, which a tap shows. */
	const slim = $derived(!cell && w > 0 && w < 150);
	const arrow = $derived((flow === 'to') === (side === 'left') ? '←' : '→');
	const tag = $derived(
		!side
			? 'Across the table'
			: `${arrow} ${flow === 'to' ? 'Takes your cards' : 'Hands you theirs'}`
	);
</script>

<button
	bind:clientWidth={w}
	class="opponent {shape}"
	class:narrow
	style:--c={seatVar(seat)}
	data-mat-seat={seat}
	data-tut={side && `near:${side}`}
	onclick={() => onopen(seat)}
	aria-label="Look at {people.name(seat)}'s city{side ? `, your ${side} neighbour` : ''}"
>
	<span class="top">
		<SeatChip
			{seat}
			name={people.name(seat)}
			avatar={people.avatar(seat)}
			bot={people.bot(seat)}
			online={people.bot(seat) || people.online(seat)}
			size={chip || slim ? 'xs' : 'sm'}
			turn={people.thinking(seat)}
		/>
		<span class="who">
			<b class="name">{people.name(seat)}</b>
			{#if shape === 'card' && (side || !narrow)}<small>{tag}</small>{/if}
		</span>
		{#if narrow || chip}
			<span data-stat="score" class="score">
				<Mark
					of="point"
					size={chip ? 15 : 18}
					n={city.points}
					label="{city.points} points as things stand"
				/>
			</span>
		{:else}<Figures {city} size={19} />{/if}
	</span>
	{#if narrow && !chip}
		<Figures {city} size={w < 200 ? 14 : 16} stages={!slim} points={false} />
	{/if}
	{#if !chip}
		<span class="low">
			<span class="sells" data-sells={seat}>
				{#if said}<span class="cap">{side ? 'Sells you' : 'Makes'}</span>{/if}
				{#if side}
					{#each [[low, 1], [dear, 2]] as const as [sets, price] (price)}
						{#if sets.length}
							<span class="lot">
								<Goods {sets} size={goods} />
								<Mark
									of="coin"
									size={15}
									n={price}
									label="{price} {price > 1 ? 'coins' : 'coin'} each"
								/>
							</span>
						{/if}
					{/each}
				{:else}<Goods sets={city.sells} size={goods} />{/if}
			</span>
			{#if !narrow}
				<span class="far">
					{#if city.side !== null}
						<Mark
							of="stage"
							size={17}
							n="{city.stages}/{board(city).length}"
							label="Stages raised"
						/>
					{/if}
					<Tally {city} />
				</span>
			{/if}
		</span>
	{/if}
	{#if play}<Played {...play} shape={cell ? 'cell' : chip ? 'dot' : 'drop'} />{/if}
</button>

<style>
	.opponent {
		position: relative;
		display: flex;
		min-width: 0;
		height: 100%;
		flex-direction: column;
		gap: 0.3rem;
		border: 2px solid var(--c);
		border-radius: var(--ui-radius-panel);
		background: var(--surface);
		padding: 0.4rem 0.6rem;
		text-align: left;
	}
	.opponent:hover {
		background: var(--surface-2);
	}
	.opponent:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.top {
		display: flex;
		min-width: 0;
		align-items: center;
		gap: 0.5rem;
	}
	.who {
		display: grid;
		min-width: 0;
		flex: 1;
	}
	.name {
		overflow: hidden;
		font-size: 0.95rem;
		line-height: 1.15;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	small {
		overflow: hidden;
		color: var(--ink-soft);
		font-size: 0.75rem;
		line-height: 1.2;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.score {
		font-size: 1.1rem;
	}
	.low {
		display: flex;
		min-width: 0;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
	}
	.card:not(.narrow) .low {
		border-top: 1px solid var(--line);
		padding-top: 0.3rem;
	}
	.sells {
		display: flex;
		min-width: 0;
		min-height: 1.4rem;
		align-items: center;
		gap: 0.2rem 0.55rem;
	}
	.cap {
		color: var(--ink-soft);
		font-size: 0.8125rem;
		white-space: nowrap;
	}
	.lot,
	.far {
		display: inline-flex;
		align-items: center;
		gap: 0.15rem 0.25rem;
	}
	.lot > :global(.goods) {
		display: contents;
	}
	/* each row one height whatever it holds, so a city that grows never moves the table */
	.card .top {
		height: 2.2rem;
	}
	.card .low {
		height: 1.9rem;
	}
	.card.narrow .low {
		height: 1.45rem;
	}
	.card.narrow > :global(.figures) {
		height: 1.2rem;
	}
	.card .sells :global(.goods) {
		flex-wrap: nowrap;
	}
	.far {
		flex: none;
		gap: 0.4rem;
		font-size: 0.8125rem;
	}
	.narrow {
		gap: 0.2rem;
		padding: 0.35rem 0.5rem;
	}
	.narrow > :global(.figures) {
		justify-content: space-between;
		gap: 0.25rem;
		font-size: 0.9rem;
	}
	.cell {
		gap: 0.15rem;
		padding: 0.25rem 0.35rem;
	}
	.cell .top {
		min-height: 2.25rem;
		gap: 0.35rem;
	}
	.cell .name {
		font-size: 0.8125rem;
	}
	.cell .sells {
		height: 2.65rem;
		flex-wrap: wrap;
		align-content: flex-start;
		row-gap: 0.15rem;
	}
	.cell .lot {
		flex-wrap: wrap;
	}
	.chip {
		min-height: 2.75rem;
		justify-content: center;
		border-width: 1.5px;
		border-radius: 0.7rem;
		padding: 0.2rem 0.3rem;
	}
	.chip .top {
		gap: 0.25rem;
	}
	.chip .name {
		font-size: 0.75rem;
	}
	.chip .score {
		font-size: 0.95rem;
	}
	@media (max-height: 540px) and (min-aspect-ratio: 4/3) {
		.cell > :global(.figures) {
			gap: 0.2rem;
			font-size: 0.8125rem;
		}
		.cell .sells {
			height: 1.9rem;
			gap: 0.1rem 0.3rem;
		}
		.cell .sells :global(:is(img, svg)) {
			width: 14px;
			height: 14px;
		}
		.cell .top {
			height: 1.8rem;
			min-height: 0;
		}
	}
</style>
