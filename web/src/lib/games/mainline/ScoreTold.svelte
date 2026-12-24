<!--
	The end of the game: a card where the turns were chosen (there are none left, and the map stays
	clear) that says whose points are being counted, what for and what they come to, while the map
	draws what earned them (`Trail`). It stays from score to score; the points land once the drawing
	is done. A tall one lists what the player has been given so far.
-->
<script lang="ts">
	import { room } from './room.svelte.js';
	import { seatVar } from '#lib/design/table/seats.js';
	import { useArt } from '#lib/skins/art.js';
	import { signed, type ScoreScene } from './closing.js';
	import { isLong, ticketName, RULES } from './data.js';
	import { paint } from './paint.js';
	import TicketPic from './TicketPic.svelte';

	interface Props {
		scene: ScoreScene;
		who: string;
		wide: boolean;
	}
	let { scene, who, wide }: Props = $props();
	const art = useArt('mainline');
	const short = $derived(wide && room.short);
	const w = $derived(scene.what);
	const head = $derived(
		w.of === 'ticket'
			? `Ticket ${w.nth} of ${w.count}`
			: { routes: 'Routes', stations: 'Stations left', line: 'Longest line' }[w.of]
	);
	const name = $derived(
		w.of === 'ticket'
			? ticketName(w.ticket)
			: w.of === 'routes'
				? `${w.count} routes`
				: w.of === 'stations'
					? `${w.left} never built`
					: `${w.longest} trains in one line`
	);
	const how = $derived(
		w.of === 'ticket'
			? w.how
			: w.of === 'routes'
				? 'Counted as they were built'
				: w.of === 'stations'
					? `${RULES.stationPoints} points each`
					: 'The longest of all'
	);
	const bad = $derived(scene.points < 0);
</script>

<div class="slot" class:wide class:short>
	<div
		class="told"
		role="status"
		data-score-told={w.of}
		style:--seat={seatVar(scene.seat, 'tag')}
		style:--on-seat={seatVar(scene.seat, 'on')}
	>
		<header>
			<b>{who}</b><b class="sum num">{scene.totals[scene.seat]}<small>points</small></b>
		</header>
		{#key w}
			<div class="item">
				<span class="kind">{head}</span>
				<span class="pic" class:thing={w.of !== 'ticket'}>
					{#if w.of === 'ticket'}
						<TicketPic ticket={w.ticket} />
					{:else if w.of === 'stations'}
						{#each { length: w.left } as _, i (i)}
							<img src={paint.station(scene.seat, art())} alt="" />
						{/each}
					{:else}
						<img src={paint.train(scene.seat, art())} alt="" />
					{/if}
				</span>
				<span class="words">
					<b>
						{name}{#if w.of === 'ticket' && isLong(w.ticket)}<i>long</i>{/if}
					</b>
					<!-- how it went is said when the map has shown it -->
					<small class:wait={w.of === 'ticket' && !scene.counted}>{how}</small>
				</span>
				<b class="points num" class:bad class:wait={!scene.counted}>{signed(scene.points)}</b>
			</div>
		{/key}
		{#if wide && !short}
			<ul>
				{#each scene.list as l, i (i)}
					<li>
						<span>{l.label}</span><b class="num" class:bad={l.points < 0}>{signed(l.points)}</b>
					</li>
				{/each}
			</ul>
		{/if}
	</div>
</div>

<style>
	/* as large as the turn's panel it stands in for, so the map doesn't move */
	.slot {
		display: flex;
		height: 8.68rem;
		flex: none;
		align-items: center;
		padding: 0.5rem 0.7rem;
	}
	.slot.wide {
		width: clamp(12.2rem, 24vh, 14rem);
		height: auto;
		align-items: stretch;
		padding: 0.4rem 0.65rem 0.6rem 0.4rem;
	}
	.slot.short {
		width: 12.2rem;
	}
	.told {
		width: 100%;
		overflow: hidden;
		border: var(--ui-w) solid var(--ui-panel-line);
		border-radius: 0.85rem;
		background: var(--surface);
		box-shadow: var(--ui-panel-shadow);
		color: var(--ink);
	}
	.wide .told {
		display: flex;
		max-height: 58rem;
		flex-direction: column;
		margin-block: auto;
		height: 100%;
	}
	header {
		display: flex;
		flex: none;
		flex-wrap: wrap;
		align-items: baseline;
		justify-content: space-between;
		gap: 0 0.6rem;
		border-bottom: var(--ui-w) solid var(--ui-panel-line);
		background: var(--seat);
		padding: 0.3rem 0.7rem;
		color: var(--on-seat);
	}
	header b {
		font: 800 1.1rem/1.2 var(--font-brand);
	}
	.sum {
		font-size: 1.35rem;
	}
	.sum small {
		margin-left: 0.3rem;
		font: 600 0.8rem var(--font-sans);
	}
	.item {
		display: grid;
		grid-template: 'pic kind points' auto 'pic words points' 1fr / 4.6rem minmax(0, 1fr) auto;
		align-items: center;
		gap: 0 0.65rem;
		min-height: 4.6rem;
		padding: 0.4rem 0.7rem 0.4rem 0.45rem;
		animation: turn 240ms ease-out backwards;
	}
	.wide .item {
		grid-template: 'kind' auto 'pic' auto 'words' auto 'points' auto / minmax(0, 1fr);
		flex: none;
		gap: 0.4rem;
		padding: 0.55rem 0.7rem;
	}
	.kind {
		grid-area: kind;
		font-size: 0.8rem;
		font-weight: 600;
	}
	.pic {
		display: flex;
		grid-area: pic;
		align-items: center;
		justify-content: center;
		overflow: hidden;
		border: 1.5px solid var(--ml-ink);
		border-radius: 0.4rem;
	}
	.thing {
		border-color: transparent;
	}
	.thing img {
		min-width: 0;
		max-width: 100%;
		max-height: 4rem;
		flex: 0 1 auto;
		object-fit: contain;
	}
	/* the same height whatever is counted, so the list under it holds still */
	.wide:not(.short) .pic {
		height: 6.6rem;
	}
	.words {
		grid-area: words;
		min-width: 0;
		line-height: 1.25;
	}
	.words b {
		display: block;
		font: 750 0.95rem/1.2 var(--font-brand);
	}
	.wide:not(.short) .words {
		min-height: 6.6rem;
	}
	.wide:not(.short) .words b {
		font-size: 1.1rem;
	}
	i {
		margin-left: 0.4rem;
		font: 600 0.8rem var(--font-sans);
	}
	.words small {
		display: block;
		margin-top: 0.15rem;
		font-size: 0.78rem;
	}
	.wide .words small {
		font-size: 0.85rem;
	}
	.points {
		grid-area: points;
		border-radius: 0.6rem;
		background: var(--good);
		padding: 0.25rem 0.6rem;
		color: var(--surface);
		text-align: center;
		font: 800 1.5rem/1.1 var(--font-brand);
		animation: land 340ms cubic-bezier(0.3, 0.7, 0.3, 1.5);
	}
	.points.bad {
		background: var(--danger);
	}
	.points.wait,
	.wait {
		visibility: hidden;
		animation: none;
	}
	/* a phone on its side: the picture small, the points beside it */
	.short .item {
		grid-template: 'kind kind' auto 'pic points' auto 'words words' auto / 5rem minmax(0, 1fr);
	}
	ul {
		min-height: 0;
		flex: 1;
		overflow: hidden;
		border-top: 2px solid var(--line);
		padding: 0.45rem 0.7rem;
		font-size: 0.82rem;
		line-height: 1.2;
	}
	li {
		display: flex;
		justify-content: space-between;
		gap: 0.5rem;
		padding-block: 0.2rem;
	}
	li .bad {
		color: var(--danger);
	}
	@keyframes turn {
		from {
			opacity: 0;
			transform: translateY(0.6rem);
		}
	}
	@keyframes land {
		from {
			transform: scale(1.18);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.item,
		.points {
			animation: none;
		}
	}
</style>
