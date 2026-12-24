<!--
	The end of the game, one score at a time, in the shared row (nobody takes a card any more): whose,
	what for and what it comes to, while the birds that earned it light up in the reserve below. The
	points land once the last has. A wide one lists what the player has been given so far.
-->
<script lang="ts">
	import { seatVar } from '#lib/design/table/seats.js';
	import type { ScoreScene } from './closing.js';
	import { study } from './data.js';
	import Says from './Says.svelte';
	import { asks, pays } from './text.js';

	let { scene, who, wide }: { scene: ScoreScene; who: string; wide: boolean } = $props();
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
			<span class="how">
				{#if of}<Says says={asks(of.ask)} />: {pays(of)}{:else}{scene.how}{/if}
			</span>
		</div>
	{/key}
	{#if scene.count !== null}<b class="count num">{scene.count}</b>{/if}
	<b class="points num" class:wait={!scene.counted}>+{scene.points}</b>
	{#if wide}
		<ul>
			{#each scene.list as l (l.label)}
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
		grid-template-columns: 11rem minmax(0, 1.2fr) auto auto minmax(0, 1.6fr);
		gap: 0 1.1rem;
	}
	header {
		display: grid;
		height: 100%;
		max-width: 11rem;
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
	.wide .name {
		font-size: 1.3rem;
	}
	.how {
		font-size: 0.8125rem;
		font-weight: 600;
	}
	.count {
		font-size: 1.4rem;
	}
	.points {
		border-radius: 0.6rem;
		background: var(--hg-copse);
		padding: 0.2rem 0.6rem;
		color: var(--hg-paper);
		font: 800 1.4rem/1.15 var(--font-brand);
		animation: land 340ms cubic-bezier(0.3, 0.7, 0.3, 1.5);
	}
	.points.wait {
		visibility: hidden;
		animation: none;
	}
	ul {
		display: grid;
		max-height: 100%;
		grid-auto-flow: column;
		grid-template-rows: repeat(4, auto);
		gap: 0 1rem;
		border-left: 1px solid color-mix(in srgb, var(--hg-ink) 30%, transparent);
		padding-left: 1rem;
		font-size: 0.8125rem;
		line-height: 1.3;
	}
	li {
		display: flex;
		justify-content: space-between;
		gap: 0.5rem;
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
