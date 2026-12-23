<!--
	The strip at the tavern's foot where dice wait: your coaster while everyone picks, then the dice
	still to place. It keeps its room all evening, and beside it is what bears on them: the coaster
	that comes to you next, or your deck.
-->
<script lang="ts">
	import ActMark from '#lib/design/ActMark.svelte';
	import type { PublicView } from '#lib/engine/taproom.js';
	import CardFace from '../CardFace.svelte';
	import Die from '../Die.svelte';
	import type { Marks } from '../marks.js';
	import { loose } from '../plan.js';
	import type { Planner } from '../planner.svelte.js';

	interface Props {
		pub: PublicView;
		seat: number;
		me: number;
		plan: Planner;
		marks: Marks | null;
		name: (seat: number) => string;
		/** The dice tumble (a story's step). */
		rolling: boolean;
	}
	let { pub, seat, me, plan, marks, name, rolling }: Props = $props();
	const p = $derived(pub.players[seat]);
	const yours = $derived(seat === me);
	const drafting = $derived(pub.phase === 'draft');
	const coaster = $derived(pub.coasters[seat] ?? []);
	const waiting = $derived(loose(p));
	/** Coasters pass left: the next one you get is the one before you. */
	const from = $derived((seat - 1 + pub.players.length) % pub.players.length);
	const coming = $derived(pub.coasters[from] ?? []);
	const heading = $derived(
		drafting
			? yours
				? 'Your coaster'
				: `${name(seat)}'s coaster`
			: pub.phase === 'plan' || waiting.length
				? 'Dice to place'
				: 'Dice'
	);
	const nothing = $derived(
		pub.phase === 'plan'
			? 'All placed'
			: pub.phase === 'serve'
				? 'None left over'
				: 'Rolled once the guests are in'
	);
</script>

<div
	class="tray"
	class:rolling
	class:many={waiting.length > 6}
	data-tut={yours ? 'tray' : undefined}
>
	<span class="heading">{heading}</span>
	<span class="dice">
		{#if drafting}
			{#key `${pub.round}`}
				<span class="coaster">
					{#each coaster as value, i (i)}
						{@const picked = yours && plan.pick === i}
						<span class="die" data-tut-keep style="--i: {i}">
							<Die
								{value}
								size={null}
								selected={picked}
								label="Take the {value}"
								tut={yours ? `coaster:${i}` : undefined}
								onclick={yours && plan.myMove ? () => plan.tapCoaster(i) : undefined}
							/>
						</span>
					{/each}
				</span>
			{/key}
		{/if}
		{#if waiting.length}
			{#if drafting}<span class="heading taken">Taken</span>{/if}
			{#each waiting as d, i (d.id)}
				<span class="die" class:small={drafting} data-tut-keep style="--i: {i}">
					<Die
						value={d.value}
						seat={d.white ? null : seat}
						size={null}
						selected={plan.die === d.id}
						label="A {d.value} to place"
						tut={yours ? `die:${d.id}` : undefined}
						onclick={yours && !drafting && plan.myMove ? () => plan.tapDie(d) : undefined}
					/>
					{#if !drafting && marks?.dice.has(d.id)}
						<ActMark radius={11} inset={4} still={marks.still} />
					{/if}
				</span>
			{/each}
		{:else if !drafting}
			<span class="nothing">{nothing}</span>
		{/if}
	</span>
	{#if drafting && coming.length && pub.players.length > 1}
		<span class="next" title="The coaster you get next">
			<span class="heading">Next, from {name(from)}</span>
			<span class="row">
				{#each coming as value, i (i)}<Die {value} size={20} />{/each}
			</span>
		</span>
	{/if}
	<span
		class="deck"
		data-deck
		data-tut={yours ? 'deck-slot' : undefined}
		title="Cards you draw next evening come from the top"
	>
		<CardFace back width={30} />
		<span class="heading">
			Deck <b class="num">{p.deck}</b><br />Used <b class="num">{p.discard}</b>
		</span>
	</span>
</div>

<style>
	.tray {
		--die: 2.75rem;
		display: flex;
		min-height: 4.1rem;
		align-items: center;
		gap: 0.7rem;
		border: var(--ui-w) solid var(--ui-panel-line);
		border-radius: 0.6rem;
		background: var(--surface);
		padding: 0.3rem 0.7rem;
	}
	.heading {
		flex: none;
		color: var(--ink-soft);
		font-family: var(--font-mono);
		font-size: 0.7rem;
		font-weight: 600;
		line-height: 1.25;
	}
	.heading b {
		color: var(--ink);
	}
	.dice {
		display: flex;
		min-width: 0;
		flex: 1;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.55rem;
	}
	.coaster {
		display: flex;
		gap: 0.55rem;
		animation: pass 0.35s ease-out;
	}
	.taken {
		margin-left: 0.5rem;
	}
	.die {
		position: relative;
		display: inline-flex;
	}
	.small {
		--die: 1.6rem;
	}
	.nothing {
		color: var(--ink-soft);
		font-size: 0.85rem;
	}
	.next {
		display: grid;
		gap: 0.2rem;
	}
	.row {
		display: flex;
		gap: 0.2rem;
	}
	.deck {
		display: flex;
		align-items: center;
		gap: 0.4rem;
	}
	.rolling .die {
		animation: tumble 0.85s cubic-bezier(0.2, 0.7, 0.3, 1) both;
		animation-delay: calc(var(--i) * 70ms);
	}
	@keyframes tumble {
		from {
			opacity: 0;
			transform: translate(-3rem, -4rem) rotate(-540deg) scale(1.3);
		}
		70% {
			opacity: 1;
			transform: translate(0, 0.2rem) rotate(12deg);
		}
	}
	@keyframes pass {
		from {
			opacity: 0;
			transform: translateX(3rem);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.coaster,
		.rolling .die {
			animation: none;
		}
	}
	@media (max-width: 1023px) and (orientation: portrait),
		(max-height: 540px) and (min-aspect-ratio: 4/3) {
		.tray {
			min-height: 3.5rem;
			gap: 0.4rem;
			padding: 0.25rem 0.4rem;
		}
		.tray > .heading {
			display: none;
		}
		.tray {
			--die: 2.75rem;
		}
		/* seven or eight dice: smaller, so they stay in one row */
		.many {
			--die: 2.15rem;
		}
		.deck > :global(.tp-wrap) {
			display: none;
		}
		.dice,
		.coaster {
			gap: 0.35rem;
		}
		.small {
			--die: 1.2rem;
		}
		.next,
		.taken {
			display: none;
		}
	}
	@media (max-height: 540px) and (min-aspect-ratio: 4/3) {
		.tray {
			--die: 2.2rem;
			min-height: 2.8rem;
			padding-block: 0.15rem;
		}
	}
</style>
