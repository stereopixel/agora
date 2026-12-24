<!--
	The end of the game, one score at a time, in the shared row (nobody takes a card any more): whose,
	what for and what it comes to, while the birds that earned it light up in the reserve below. The
	points land once the last has, and join the list of what the player has been given so far.
-->
<script lang="ts">
	import { seatVar } from '#lib/design/table/seats.js';
	import type { PublicView } from '#lib/engine/hedgerow.js';
	import { folded, type ScoreScene } from './closing.js';
	import { RULES, study } from './data.js';
	import { TWITCHER } from './mat.js';
	import Says from './Says.svelte';
	import { asks, pays } from './text.js';

	interface Props {
		scene: ScoreScene;
		pub: PublicView;
		who: string;
		wide: boolean;
	}
	let { scene, pub, who, wide }: Props = $props();
	/** The Twitcher's board under this keeps their list itself. */
	const theirs = $derived(!!pub.twitcher && scene.seat === TWITCHER);
	const list = $derived(wide && scene.list.length <= 8 ? scene.list : folded(scene.list));
	const of = $derived(scene.study === null ? null : study(scene.study));
</script>

<div
	class="told"
	class:wide
	role="status"
	data-score-told
	style:--seat={seatVar(scene.seat, 'tag')}
	style:--on-seat={seatVar(scene.seat, 'on')}
>
	<header>
		<b>{who}</b>
		<b class="sum num">{scene.totals[scene.seat]}</b>
	</header>
	{#key scene.name}
		<div class="item">
			<b class="name">{scene.name}</b>
			{#if scene.surveys}
				<span class="rounds">
					{#each scene.surveys as n, i (i)}
						<span class:none={!n}>
							{#if wide}<Says says={asks(RULES.surveys[pub.surveys[i].survey])} />{:else}{i +
									1}:{/if}
							<b class="num">+{n}</b>
						</span>
					{/each}
				</span>
			{:else}
				<span class="how">
					{#if of}<Says says={asks(of.ask)} />: {pays(of)}{:else}{scene.how}{/if}
				</span>
			{/if}
		</div>
	{/key}
	<!-- a study says how many, then what that pays; the rest is points from the start -->
	{#if scene.tally && wide}<span class="count num"><b>{scene.count}</b> counted</span>{/if}
	{#key scene.counted}
		<b
			class="points num"
			class:run={!scene.counted}
			class:wait={!scene.counted && (scene.tally || !scene.count)}
		>
			+{scene.counted ? scene.points : scene.count}
		</b>
	{/key}
	{#if scene.list.length && !theirs}
		<ul>
			{#each list as l (l.label)}
				<li><span>{l.label}</span><b class="num">{l.points}</b></li>
			{/each}
		</ul>
	{/if}
</div>

<style>
	.told {
		display: grid;
		min-width: 0;
		min-height: 0;
		grid-column: 1 / -1;
		grid-template-columns: auto minmax(0, 1fr) auto auto;
		align-items: center;
		gap: 0 0.6rem;
		overflow: hidden;
		border: 2px solid var(--hg-ink);
		border-radius: 0.7rem;
		background: var(--hg-paper);
		padding-right: 0.6rem;
		color: var(--hg-ink);
	}
	.wide {
		grid-template-columns: clamp(7.5rem, 12vw, 11rem) minmax(0, 1.2fr) auto auto minmax(0, 1.7fr);
		gap: 0 1.1rem;
	}
	header {
		display: grid;
		height: 100%;
		max-width: 11rem;
		grid-row: 1 / -1;
		align-content: center;
		justify-items: center;
		background: var(--seat);
		padding: 0.2rem 0.6rem;
		color: var(--on-seat);
		font: 800 0.95rem/1.15 var(--font-brand);
		text-align: center;
	}
	.wide header {
		font-size: 1.15rem;
	}
	.sum {
		font-size: 1.5em;
	}
	.item {
		min-width: 0;
		animation: turn 240ms ease-out backwards;
	}
	.name {
		display: block;
		font: 800 1rem/1.15 var(--font-brand);
	}
	.told:not(.wide) .how {
		display: block;
		font-size: 0.75rem;
		line-height: 1.15;
	}
	.wide .name {
		font-size: 1.3rem;
	}
	.how {
		font-size: 0.8125rem;
		font-weight: 600;
	}
	.rounds {
		display: flex;
		flex-wrap: wrap;
		gap: 0.1rem 0.7rem;
		font-size: 0.8125rem;
		font-weight: 600;
		line-height: 1.3;
	}
	.rounds > span {
		white-space: nowrap;
	}
	.none {
		opacity: 0.7;
	}
	.count {
		font-size: 0.8125rem;
		font-weight: 600;
		text-align: center;
	}
	.count b {
		display: block;
		font: 800 1.4rem/1 var(--font-brand);
	}
	.points {
		border-radius: 0.6rem;
		background: var(--hg-copse);
		padding: 0.2rem 0.6rem;
		color: var(--hg-paper);
		font: 800 1.4rem/1.15 var(--font-brand);
		animation: land 340ms cubic-bezier(0.3, 0.7, 0.3, 1.5);
	}
	.points.run {
		background: transparent;
		color: var(--hg-ink);
		animation: none;
	}
	.points.wait {
		visibility: hidden;
	}
	ul {
		display: flex;
		grid-column: 2 / -1;
		flex-wrap: wrap;
		align-self: start;
		gap: 0 0.7rem;
		font-size: 0.75rem;
		line-height: 1.25;
	}
	li {
		display: flex;
		justify-content: space-between;
		gap: 0.3rem;
		white-space: nowrap;
	}
	.wide ul {
		display: grid;
		max-height: 100%;
		grid-column: -2 / -1;
		grid-auto-flow: column;
		grid-template-rows: repeat(4, auto);
		grid-template-columns: repeat(2, minmax(0, 9.5rem));
		align-self: center;
		gap: 0 1rem;
		border-left: 1px solid color-mix(in srgb, var(--hg-ink) 30%, transparent);
		padding-left: 1rem;
		font-size: 0.8125rem;
		line-height: 1.3;
	}
	li span {
		overflow: hidden;
		text-overflow: ellipsis;
	}
	@keyframes turn {
		from {
			opacity: 0;
			transform: translateY(0.4rem);
		}
	}
	@keyframes land {
		from {
			transform: scale(1.2);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.item,
		.points {
			animation: none;
		}
	}
</style>
