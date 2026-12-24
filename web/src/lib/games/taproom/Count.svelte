<!--
	The end of the game, over the tavern: a row for each player with the cards they ended with, one kind
	at a time and everyone at once. The cards are laid out, then their points land beside them and in the
	total; last the rows sort themselves and say what each kind brought. A big deck overlaps more, and a
	very big one stacks equal cards.
-->
<script lang="ts">
	import { flip } from 'svelte/animate';
	import { paced } from '#lib/design/motion/paced.svelte.js';
	import { seatVar } from '#lib/design/table/seats.js';
	import { KINDS, KIND_NAME } from '#lib/engine/taproom.js';
	import { DEAL, FIRST, piles, pointsOn, type CountScene } from './closing.js';
	import { seatedOf } from './data.js';
	import { paint } from './paint.js';
	import { seatedImg } from './story.js';

	interface Props {
		scene: CountScene;
		who: (seat: number) => string;
	}
	let { scene, who }: Props = $props();
	let width = $state(0);
	const narrow = $derived(width < 560);
	/** The width left for the cards, and what each needs for its points to show from under the next. */
	const room = $derived(width - (narrow ? 150 : 320));
	const shows = $derived(narrow ? 18 : 22);
	/** One deck too big to lay out card by card stacks everyone's, so the rows compare. */
	const stack = $derived(scene.rows.some((r) => r.cards.length * shows > room));

	const picture = (face: number) =>
		face < KINDS.length ? paint.card({ kind: KINDS[face] }) : seatedImg(face);
	const called = (face: number) =>
		face < KINDS.length
			? KIND_NAME[KINDS[face]]
			: seatedOf(face)?.type === 'noble'
				? 'Noble'
				: 'Guest';
	const delay = (i: number, n: number) => FIRST + Math.min(150, DEAL / n) * i;
</script>

<section
	class="count"
	aria-label="The final count"
	data-count={scene.what ?? 'winner'}
	bind:clientWidth={width}
>
	<header><b>{scene.title}</b><span>{scene.how}</span></header>
	<ol>
		{#each scene.rows as row (row.seat)}
			{@const laid = piles(row.cards, stack)}
			<li
				class:won={scene.won.includes(row.seat)}
				style:--seat={seatVar(row.seat, 'tag')}
				style:--on-seat={seatVar(row.seat, 'on')}
				animate:flip={{ duration: 700 }}
			>
				<b class="who"><span>{who(row.seat)}</span></b>
				{#key scene.what}
					<div class="fan" {@attach paced}>
						{#each laid as c, i (i)}
							<span class="slot">
								<span
									class="one"
									role="img"
									aria-label="{c.n > 1 ? `${c.n} times ` : ''}{called(c.face)}, {pointsOn(c.face)}"
									style:--d="{delay(i, laid.length)}ms"
								>
									<img src={picture(c.face)} alt="" />
									<b class="vp num">{pointsOn(c.face)}</b>
									{#if c.n > 1}<b class="many num">×{c.n}</b>{/if}
								</span>
							</span>
						{/each}
						{#each row.list as l (l.title)}
							<span class="part">{l.title} <b class="num">{l.points}</b></span>
						{/each}
					</div>
				{/key}
				<b class="points num" class:wait={!scene.counted || !scene.what}>+{row.points}</b>
				<b class="total num">{scene.counted ? row.after : row.before}</b>
			</li>
		{/each}
	</ol>
</section>

<style>
	.count {
		position: absolute;
		inset: 0.6rem;
		z-index: 5;
		display: flex;
		flex-direction: column;
		overflow: hidden;
		border: var(--ui-w) solid var(--ui-panel-line);
		border-radius: 0.85rem;
		background: var(--surface);
		box-shadow: var(--ui-panel-shadow);
		color: var(--ink);
		container: count / inline-size;
	}
	header {
		display: flex;
		flex: none;
		align-items: baseline;
		justify-content: space-between;
		gap: 0 1rem;
		background: var(--tp-ink);
		padding: 0.55rem 1rem;
		color: var(--tp-paper);
	}
	header b {
		font: 800 1.4rem/1.2 var(--font-brand);
	}
	header span {
		text-align: right;
		font-weight: 600;
	}
	ol {
		display: flex;
		min-height: 0;
		flex: 1;
		flex-direction: column;
	}
	li {
		display: grid;
		min-height: 0;
		max-height: 11rem;
		flex: 1;
		grid-template: 'who fan points total' minmax(0, 1fr) / 7.5rem minmax(0, 1fr) 4rem 3.6rem;
		align-items: center;
		gap: 0 0.8rem;
		border-left: 0.6rem solid var(--seat);
		border-bottom: 1.5px solid var(--line);
		background: var(--surface);
		padding: 0.5rem 1rem 0.5rem 0.8rem;
	}
	.who {
		grid-area: who;
		min-width: 0;
		font: 750 1.15rem/1.2 var(--font-brand);
	}
	.who span {
		display: inline-block;
		max-width: 100%;
		overflow: hidden;
		border-radius: 0.5rem;
		padding: 0.15rem 0;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.won .who span {
		background: var(--seat);
		padding-inline: 0.55rem;
		color: var(--on-seat);
	}
	/* each card gives way to the next one, the last is whole */
	.fan {
		display: flex;
		grid-area: fan;
		height: 100%;
		align-items: center;
		gap: 0;
		container-type: size;
	}
	.slot {
		width: calc(min(100cqh, 9.6rem) * 2 / 3 + 0.35rem);
		min-width: 0;
		flex: 0 1 auto;
	}
	.slot:last-child {
		flex-shrink: 0;
	}
	.one {
		position: relative;
		display: block;
		height: min(100cqh, 9.6rem);
		width: calc(min(100cqh, 9.6rem) * 2 / 3);
		overflow: hidden;
		border: 2px solid var(--tp-ink);
		border-radius: 0.45rem;
		background: var(--tp-paper);
		animation: laid 320ms cubic-bezier(0.2, 0.7, 0.3, 1) var(--d) backwards;
	}
	.one img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		object-position: 50% 18%;
	}
	.vp,
	.many {
		position: absolute;
		left: 0;
		background: var(--tp-ink);
		color: var(--tp-paper);
		text-align: center;
		line-height: 1.3;
	}
	.vp {
		top: 0;
		min-width: 1.5rem;
		border-bottom-right-radius: 0.4rem;
		padding: 0 0.25rem;
		font-size: 1.05rem;
	}
	.many {
		bottom: 0;
		border-top-right-radius: 0.4rem;
		padding: 0 0.35rem;
		font-size: 0.95rem;
	}
	.part {
		flex: 1;
		font-size: 0.95rem;
	}
	.part b {
		font: 800 1.2rem var(--font-brand);
	}
	.points {
		grid-area: points;
		justify-self: center;
		border-radius: 0.6rem;
		background: var(--good);
		padding: 0.25rem 0.6rem;
		color: var(--surface);
		font: 800 1.35rem/1.1 var(--font-brand);
		animation: land 340ms cubic-bezier(0.3, 0.7, 0.3, 1.5);
	}
	.wait {
		visibility: hidden;
		animation: none;
	}
	.total {
		grid-area: total;
		text-align: right;
		font: 800 1.9rem/1 var(--font-brand);
	}
	/* a phone: what a kind brings stands over the total, so the cards keep the row's height */
	@container count (max-width: 35rem) {
		header {
			padding: 0.35rem 0.7rem;
		}
		header b {
			font-size: 1.1rem;
		}
		header span {
			font-size: 0.85rem;
		}
		li {
			grid-template: 'who fan points' 1fr 'who fan total' 1fr / 3.6rem minmax(0, 1fr) 3rem;
			gap: 0 0.5rem;
			padding: 0.3rem 0.6rem 0.3rem 0.4rem;
		}
		.who {
			font-size: 0.95rem;
		}
		.won .who span {
			padding-inline: 0.3rem;
		}
		.points {
			justify-self: end;
			padding: 0.1rem 0.4rem;
			font-size: 1.05rem;
		}
		.total {
			font-size: 1.4rem;
		}
		.vp {
			min-width: 1.05rem;
			padding: 0 0.1rem;
			font-size: 0.85rem;
		}
		.many {
			padding: 0 0.2rem;
			font-size: 0.8rem;
		}
		.part {
			font-size: 0.8rem;
			line-height: 1.2;
		}
		.part b {
			display: block;
			font-size: 1.1rem;
		}
	}
	/* the tavern's edges never peep out beside it */
	@media (max-width: 1023px) and (orientation: portrait),
		(max-height: 540px) and (min-aspect-ratio: 4/3) {
		.count {
			inset: 0.35rem;
		}
	}
	@keyframes laid {
		from {
			opacity: 0;
			transform: translateY(0.8rem) rotate(4deg);
		}
	}
	@keyframes land {
		from {
			transform: scale(1.18);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.one,
		.points {
			animation: none;
		}
	}
</style>
