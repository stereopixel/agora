<!--
	Everything a turn can be, in one place and nowhere else: one panel, "Choose one action", with four
	choices and OR between them. Taking cards is open from the start (its painted cards are the table's row);
	tickets, a route or a station are picked first. Each one you may do has its own moving edge; the picked one
	has the accent edge and a full dot.
	A column beside the map, or two rows under it on a phone. Nothing here changes size, whatever the
	turn: a choice says more in the place it already has.
-->
<script lang="ts">
	import { room } from './room.svelte.js';
	import ActMark from '#lib/design/ActMark.svelte';
	import type { PublicView } from '#lib/engine/mainline.js';
	import { useArt } from '#lib/skins/art.js';
	import { cardName, RULES } from './data.js';
	import type { Marks, Mode } from './marks.js';
	import { paint } from './paint.js';
	import TrainCard from './TrainCard.svelte';

	interface Props {
		pub: PublicView;
		me: number;
		marks: Marks;
		mode: Mode;
		/** The turn is still whole: any of these may be it. */
		open: boolean;
		/** Routes your cards pay for. */
		ready: number;
		canStation: boolean;
		canTickets: boolean;
		wide: boolean;
		ontake: (slot: number) => void;
		ondeck: () => void;
		ontickets: () => void;
		onmode: (mode: Mode) => void;
	}
	let {
		pub,
		me,
		marks,
		mode,
		open,
		ready,
		canStation,
		canTickets,
		wide,
		ontake,
		ondeck,
		ontickets,
		onmode
	}: Props = $props();
	const art = useArt('mainline');
	/** A phone on its side: no heading, everything a finger high. */
	const short = $derived(wide && room.short);
	/** A low window (a tablet on its side): the cards in two columns, or none would show its picture. */
	const low = $derived(wide && room.low);
	const taking = $derived(marks.deck || marks.row.size > 0);
	const looking = $derived(open && mode === 'look');
	const second = $derived(taking && !open);
	const onCards = $derived(taking && mode === 'look');
	const built = $derived(pub.players[me].stations.length);
	const draws = $derived(Math.min(3, pub.tickets));
	const stationNote = $derived(
		built >= RULES.stations ? 'none left' : `${built + 1} ${built ? 'cards' : 'card'}`
	);
</script>

{#snippet dot(on: boolean)}<span class="dot" class:on aria-hidden="true"></span>{/snippet}

{#snippet or()}<span class="or" aria-hidden="true"><i>or</i></span>{/snippet}

{#snippet choice(c: {
	id: string;
	mode: Mode;
	name: string;
	note: string;
	pic: string;
	can: boolean;
})}
	{@const on = mode === c.mode}
	<div class="choice {c.mode}" class:on class:off={!c.can} class:marked={c.can && looking}>
		<button
			class="pick"
			data-tut={c.id}
			disabled={!c.can}
			aria-pressed={on}
			onclick={() => onmode(c.mode)}
		>
			<img src={c.pic} alt="" draggable="false" data-tickets={c.mode === 'tickets' || undefined} />
			<span class="words"><b>{c.name}</b><small>{c.note}</small></span>
			{@render dot(on)}
		</button>
		{#if c.can && looking}<ActMark radius={12} inset={2} />{/if}
		{#if on && c.mode === 'tickets'}
			<button class="draw" data-tut="draw-now" onclick={ontickets}>
				Draw {draws}<ActMark radius={9} inset={3} />
			</button>
		{/if}
	</div>
{/snippet}

<div class="turn" class:wide class:low class:short>
	<div class="rail" data-tut="turn">
		{#if wide && !short}
			<header>
				<span class="chip" class:mine={open || taking}>
					{open || taking ? 'Your turn' : 'Waiting'}
				</span>
				<small>1 per turn</small>
				<h3>{second ? 'Take 1 more card' : open ? 'Choose one action' : 'Wait for your turn'}</h3>
			</header>
		{/if}

		<section
			class="choice cards"
			class:on={onCards}
			class:marked={onCards}
			aria-label="Train cards"
		>
			{#if wide && !short}
				<button class="head" disabled={!open} aria-pressed={onCards} onclick={() => onmode('look')}>
					{@render dot(onCards)}<b>Draw cards</b><span class="count num">{second ? 1 : 0}/2</span>
				</button>
			{/if}
			<div class="row" data-tut="row">
				{#each pub.row as c, i (i)}
					<div class="place" data-row={i} data-tut="row:{i}">
						{#if c}
							<TrainCard
								colour={c.colour}
								tiny={!wide || low}
								dim={marks.row.size > 0 && !marks.row.has(i)}
								label={marks.row.has(i)
									? `Take the ${cardName(c.colour)}${c.colour ? '' : ', the only card you take this turn'}`
									: cardName(c.colour)}
								onclick={marks.row.has(i) ? () => ontake(i) : undefined}
							/>
							{#if !c.colour}
								<span class="plate alone" aria-hidden="true">
									{!wide || low ? 'only 1' : second ? 'not as 2nd card' : 'only card you take'}
								</span>
							{/if}
						{/if}
					</div>
				{/each}
				<button
					class="back deck"
					data-deck
					data-tut="deck"
					disabled={!marks.deck}
					onclick={ondeck}
					aria-label="Take a card from the deck, {pub.deck} left"
					style:background-image="url({paint.cardBack(art())})"
				>
					<span class="plate num">
						{pub.deck}{#if wide && !low}{' left'}{/if}
					</span>
				</button>
			</div>
			{#if second || (looking && taking)}<ActMark long radius={12} inset={2} />{/if}
		</section>

		{@render or()}
		<div class="others">
			{@render choice({
				id: 'draw-tickets',
				mode: 'tickets',
				name: 'Tickets',
				note: mode === 'tickets' ? 'keep 1+' : `${pub.tickets} left`,
				pic: paint.ticketBack(art()),
				can: canTickets
			})}
			{@render or()}
			{@render choice({
				id: 'build',
				mode: 'route',
				name: 'Route',
				note: open ? `${ready} ready` : wide ? 'on the map' : 'on map',
				pic: paint.train(me, art()),
				can: open
			})}
			{@render or()}
			{@render choice({
				id: 'station',
				mode: 'station',
				name: 'Station',
				note: stationNote,
				pic: paint.station(me, art()),
				can: canStation
			})}
		</div>
	</div>
</div>

<style>
	.turn {
		flex: none;
		padding: 0.5rem 0.7rem;
		color: var(--ink);
	}
	.rail {
		position: relative;
		display: grid;
		gap: 0.2rem;
	}
	/* one choice: a quiet box until it is the picked one */
	.choice {
		position: relative;
		min-width: 0;
		border: 2px solid var(--line);
		border-radius: 0.75rem;
		background: var(--surface-2);
	}
	.choice.on {
		border-color: var(--accent);
		background: var(--surface);
	}
	/* the mark takes the edge's place */
	.choice.marked {
		border-color: transparent;
	}
	.dot {
		width: 0.95rem;
		height: 0.95rem;
		flex: none;
		border: 2px solid var(--line-strong);
		border-radius: 50%;
		background: var(--surface);
	}
	.dot.on {
		border-color: var(--accent);
		background: radial-gradient(circle, var(--accent-ink) 0 28%, var(--accent) 34%);
	}
	.or {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		color: var(--ink-soft);
	}
	.or::before,
	.or::after {
		height: 1px;
		flex: 1;
		background: var(--line);
		content: '';
	}
	.or i {
		font: 700 0.75rem/1 var(--font-brand);
		text-transform: uppercase;
	}

	/* the row and the deck */
	.row {
		display: grid;
		grid-template-columns: repeat(6, minmax(0, 1fr));
		gap: 0.3rem;
		padding: 0.3rem;
	}
	.place,
	.back {
		width: 100%;
		height: 2.75rem;
		min-height: 0;
		border-radius: 0.5rem;
	}
	.place {
		position: relative;
		background: color-mix(in srgb, var(--ink) 9%, transparent);
	}
	.place :global(.train-card) {
		width: 100%;
		height: 100%;
		aspect-ratio: auto;
	}
	.back {
		position: relative;
		border: 2px solid var(--ml-ink);
		background: var(--game-mainline) center / cover;
	}
	.back:enabled:hover {
		filter: brightness(1.15);
	}
	.plate {
		position: absolute;
		right: 0.2rem;
		bottom: 0.2rem;
		border-radius: 0.4rem;
		background: var(--ml-ink);
		padding: 0.15rem 0.4rem;
		color: var(--ml-paper);
		font-size: 0.75rem;
		font-weight: 700;
		line-height: 1.1;
	}

	/* a face-up locomotive is the whole turn */
	.alone {
		pointer-events: none;
		white-space: nowrap;
	}

	/* tickets, a route, a station */
	.others {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr) auto minmax(0, 1fr);
		align-items: center;
		gap: 0.25rem;
	}
	.others .or::before,
	.others .or::after {
		display: none;
	}
	.pick {
		display: flex;
		width: 100%;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.4rem;
		border-radius: 0.6rem;
		padding: 0.2rem 0.4rem;
		text-align: left;
	}
	.pick:enabled:hover {
		background: var(--accent-soft);
	}
	.off :is(img, .words, .dot) {
		opacity: 0.6;
	}
	.pick img {
		width: 1.8rem;
		height: 1.8rem;
		flex: none;
		object-fit: contain;
	}
	.words {
		min-width: 0;
		flex: 1;
		line-height: 1.1;
	}
	.words b,
	.head b {
		display: block;
		font: 750 0.9rem/1.1 var(--font-brand);
	}
	.words small {
		font-size: 0.75rem;
		white-space: nowrap;
	}
	.draw {
		position: absolute;
		right: 0.35rem;
		top: 50%;
		min-height: 2.1rem;
		translate: 0 -50%;
		border-radius: 0.5rem;
		background: var(--accent);
		padding: 0 0.4rem;
		color: var(--accent-ink);
		font: 750 0.85rem/1 var(--font-brand);
		white-space: nowrap;
	}
	.on:has(.draw) .dot {
		visibility: hidden;
	}
	.turn:not(.wide) :is(.pick .dot, .tickets.on .words) {
		display: none;
	}

	/* no room for both: the button takes the words' place */
	.turn:not(.wide) .draw {
		padding: 0 0.4rem;
	}

	/* beside the map: one paper panel as tall as it */
	.wide {
		display: flex;
		width: clamp(12.2rem, 24vh, 14rem);
		padding: 0.4rem 0.65rem 0.6rem 0.4rem;
	}
	.wide .rail {
		display: flex;
		width: 100%;
		max-height: 58rem;
		flex-direction: column;
		gap: 0.3rem;
		margin-block: auto;
		height: 100%;
		border: var(--ui-w) solid var(--ui-panel-line);
		border-radius: 0.85rem;
		background: var(--surface);
		box-shadow: var(--ui-panel-shadow);
		padding: 0.5rem;
	}
	header {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.3rem;
	}
	header small {
		color: var(--ink-soft);
		font-size: 0.75rem;
	}
	.chip {
		border-radius: 0.4rem;
		background: var(--surface-2);
		padding: 0.2rem 0.45rem;
		font: 750 0.75rem/1.1 var(--font-brand);
	}
	.chip.mine {
		background: var(--accent);
		color: var(--accent-ink);
	}
	h3 {
		width: 100%;
		font: 800 1.05rem/1.15 var(--font-brand);
	}
	.wide .cards {
		display: flex;
		min-height: 0;
		flex: 1;
		flex-direction: column;
	}
	.wide .choice.on:not(.marked) {
		box-shadow: 2px 2px 0 var(--ui-panel-line);
	}
	.head {
		display: flex;
		min-height: 1.75rem;
		flex: none;
		align-items: center;
		gap: 0.4rem;
		padding: 0.2rem 0.4rem 0;
		text-align: left;
	}
	.head b {
		flex: 1;
	}
	.count {
		border-radius: 0.35rem;
		background: var(--surface-2);
		padding: 0.1rem 0.35rem;
		font-size: 0.75rem;
		font-weight: 700;
	}
	.wide:not(.short) .row {
		min-height: 0;
		flex: 1;
		grid-template-columns: minmax(0, 1fr);
		grid-template-rows: repeat(6, minmax(0, 1fr));
	}
	.wide:not(.short) :is(.place, .back) {
		height: 100%;
	}
	.low:not(.short) .row {
		grid-template-columns: repeat(2, minmax(0, 1fr));
		grid-template-rows: repeat(3, minmax(0, 1fr));
	}
	/* the name only as wide as it is: the rest of the strip is the painting */
	.wide:not(.low) .place :global(.slab.top) {
		align-self: flex-start;
	}
	.wide .others {
		grid-template-columns: minmax(0, 1fr);
		gap: 0.3rem;
	}
	.wide .others .or::before,
	.wide .others .or::after {
		display: block;
	}
	.wide .pick {
		gap: 0.5rem;
	}
	.wide .pick img {
		width: 2.3rem;
		height: 2rem;
	}
	.short .rail {
		justify-content: space-between;
		gap: 0.25rem;
		padding: 0.3rem;
	}
	.short .cards {
		flex: none;
	}
	.short .row {
		grid-template-columns: repeat(3, minmax(0, 1fr));
	}
	.short .or {
		display: none;
	}
	.short .pick {
		padding-block: 0;
	}
</style>
