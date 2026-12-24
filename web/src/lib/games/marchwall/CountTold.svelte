<!--
	The final count's card, where the tile and your claims were (there are no more turns, and the map
	stays clear): whose points are being counted, what for and what they come to, while the map shows
	what earned them (`Counting`). The points land here, on the player's card and in the bar at once.
	A tall one lists what the player has been given so far; a phone's says it in one line.
-->
<script lang="ts">
	import { seatVar } from '#lib/design/table/seats.js';
	import { useArt } from '#lib/skins/art.js';
	import type { CountScene } from './closing.js';
	import { followerHref } from './px.js';

	interface Props {
		scene: CountScene;
		who: string;
		/** Their total, as far as it has been counted. */
		total: number;
		tall: boolean;
	}
	let { scene, who, total, tall }: Props = $props();
	const art = useArt('marchwall');
</script>

<div
	class="told"
	class:tall
	role="status"
	data-count-told={scene.kinds.join(' ')}
	style:--seat={seatVar(scene.seat, 'tag')}
	style:--on-seat={seatVar(scene.seat, 'on')}
>
	<header>
		<b class="who">{who}</b><b class="sum num">{total}<small>points</small></b>
	</header>
	{#key scene.id}
		<div class="item">
			<span class="pic">
				{#each scene.kinds as kind (kind)}
					<img src={followerHref(art(), scene.seat, kind)} alt="" />
				{/each}
			</span>
			<span class="words"><b>{scene.label}</b><small>{scene.how}</small></span>
			<b class="points num" class:wait={!scene.counted}>+{scene.points}</b>
		</div>
	{/key}
	<ul>
		{#each scene.list as l, i (i)}
			<li><span>{l.label}</span><b class="num">{i ? '+' : ''}{l.points}</b></li>
		{/each}
	</ul>
</div>

<style>
	.told {
		display: flex;
		height: 100%;
		flex-direction: column;
		overflow: hidden;
		border: var(--ui-w) solid var(--ui-panel-line);
		border-radius: var(--ui-radius-panel);
		background: var(--surface);
		color: var(--ink);
	}
	/* clear of the tag that hangs from your own card */
	.tall {
		height: auto;
		margin-top: 0.7rem;
		box-shadow: var(--ui-panel-shadow);
	}
	header {
		display: flex;
		flex: none;
		align-items: baseline;
		justify-content: space-between;
		gap: 0.6rem;
		background: var(--seat);
		padding: 0.15rem 0.7rem;
		color: var(--on-seat);
	}
	.tall header {
		padding-block: 0.35rem;
	}
	header b {
		font: 800 1.05rem/1.25 var(--font-brand);
	}
	.who {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.sum {
		flex: none;
	}
	.tall .sum {
		font-size: 1.35rem;
	}
	.sum small {
		margin-left: 0.3rem;
		font: 600 0.8rem var(--font-sans);
	}
	.item {
		display: grid;
		grid-template: 'pic words points' 1fr / auto minmax(0, 1fr) auto;
		flex: none;
		align-items: center;
		gap: 0 0.6rem;
		padding: 0.3rem 0.7rem;
		animation: turn 240ms ease-out backwards;
	}
	.tall .item {
		grid-template: 'pic words' minmax(4.2rem, auto) 'points points' auto / auto minmax(0, 1fr);
		gap: 0.45rem 0.6rem;
		padding-block: 0.5rem 0.65rem;
	}
	.pic {
		display: flex;
		grid-area: pic;
		align-items: flex-end;
	}
	.pic img {
		width: 2.2rem;
		height: 2.4rem;
		object-fit: contain;
	}
	.pic img + img {
		margin-left: -0.9rem;
	}
	.tall .pic img {
		width: 2.9rem;
		height: 3.4rem;
	}
	.tall .pic img + img {
		margin-left: -1.5rem;
	}
	.words {
		grid-area: words;
		min-width: 0;
		line-height: 1.2;
	}
	.words b {
		display: block;
		font: 750 1rem/1.15 var(--font-brand);
	}
	.tall .words b {
		font-size: 1.15rem;
	}
	.words small {
		display: block;
		margin-top: 0.15rem;
		font-size: 0.8rem;
	}
	.points {
		grid-area: points;
		border-radius: 0.5rem;
		background: var(--good);
		padding: 0.2rem 0.6rem;
		color: var(--surface);
		text-align: center;
		font: 800 1.4rem/1.15 var(--font-brand);
		animation: land 340ms cubic-bezier(0.3, 0.7, 0.3, 1.5);
	}
	.points.wait {
		visibility: hidden;
		animation: none;
	}
	/* a line or two on a phone: whole entries only */
	ul {
		display: flex;
		height: 1.55rem;
		flex: none;
		flex-wrap: wrap;
		gap: 0 0.9rem;
		overflow: hidden;
		border-top: 1px solid var(--line);
		padding: 0 0.7rem;
		font-size: 0.78rem;
		line-height: 1.45rem;
	}
	@media (min-height: 780px) {
		ul {
			height: 3rem;
		}
	}
	li {
		display: flex;
		gap: 0.35rem;
	}
	/* room for every kind from the start, so the card never grows */
	.tall ul {
		display: block;
		height: 10rem;
		border-top-width: 2px;
		padding: 0.4rem 0.7rem;
		font-size: 0.86rem;
		line-height: 1.8rem;
	}
	.tall li {
		justify-content: space-between;
	}
	@keyframes turn {
		from {
			opacity: 0;
			transform: translateY(0.5rem);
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
