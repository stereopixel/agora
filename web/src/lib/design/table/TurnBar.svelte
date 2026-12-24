<!--
	The turn bar under the board (M16 table standard, the plate version of `Prompt`): where the turn
	is (`PhaseTrack`) on top, then what to do in large type with how to do it under it, and every
	answer on the right. One bar holds every answer (never a second place to look). Its height is
	fixed per screen size, so a long hint never moves the board.

	The edge says whose moment it is: the accent on your turn, the seat's colour while you wait.
	`urgency` pulses the edge until you act (none under reduced motion).
-->
<script lang="ts">
	import { seatVar } from './seats.js';
	import type { Snippet } from 'svelte';
	import { fly } from 'svelte/transition';
	import { prefersReducedMotion } from 'svelte/motion';
	import SeatMark from '../SeatMark.svelte';
	import PhaseTrack, { type TrackPhase } from './PhaseTrack.svelte';
	import Deco from './Deco.svelte';

	interface Props {
		headline: string;
		hint?: string;
		tone: 'turn' | 'wait' | 'work';
		/** Seats being waited on (their marks lead the headline). */
		seats?: number[];
		phases?: TrackPhase[];
		/** The answers. */
		action?: Snippet;
		notice?: Snippet;
		urgency?: 'urgent' | 'open';
		/** Narrow column layout: stack action controls below the headline/hint. */
		stacked?: boolean;
		/** One row on a wide screen (steps, words, answers side by side), so the board gets the height. */
		slim?: boolean;
		/** The answers are on the table itself, so the bar is mostly words: lower on a phone. */
		low?: boolean;
		class?: string;
	}
	let {
		headline,
		hint = '',
		tone,
		seats = [],
		phases = [],
		action,
		notice,
		urgency,
		stacked = false,
		slim = false,
		low = false,
		class: klass = ''
	}: Props = $props();
	const motion = $derived(prefersReducedMotion.current ? 0 : 1);
	const edge = $derived(
		tone === 'turn' ? 'var(--on-plate-hot)' : seats.length ? seatVar(seats[0]) : 'var(--plate-line)'
	);
</script>

<div class="relative w-full {klass}">
	{#if notice}
		<div
			class="plate absolute inset-x-2 bottom-full z-20 mb-2 px-4 py-3 text-sm"
			transition:fly={{ y: 10, duration: 200 * motion }}
			role="status"
		>
			{@render notice()}
		</div>
	{/if}
	<Deco part="bar" puff={tone === 'turn'} />
	<div
		class="bar plate {tone} {urgency ?? ''}"
		class:stacked
		class:low
		class:slim={slim && !stacked}
		style="--edge: {edge}"
		aria-live="polite"
	>
		{#if phases.length}<PhaseTrack {phases} class="track-row" />{/if}
		<div class="main">
			<div class="words">
				<p class="headline">
					{#if tone === 'work'}
						<span
							class="mr-1.5 inline-block size-3.5 animate-spin rounded-full border-2 border-current border-t-transparent align-[-0.1em] opacity-70 motion-reduce:animate-none"
							aria-hidden="true"
						></span>
					{:else if tone === 'wait' && seats.length}
						<span class="mr-1.5 inline-flex gap-0.5 align-middle" aria-hidden="true">
							{#each seats.slice(0, 3) as s (s)}<SeatMark seat={s} size={14} />{/each}
						</span>
					{/if}{headline}
				</p>
				{#if hint}<p class="hint">{hint}</p>{/if}
			</div>
			{#if action}<div class="act">{@render action()}</div>{/if}
		</div>
	</div>
</div>

<style>
	.bar {
		position: relative;
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: 0.45rem;
		/* fixed: the board above never resizes as the words change */
		height: 7.5rem;
		container-type: inline-size;
		overflow: hidden;
		padding: 0.5rem 0.75rem 0.55rem 1.05rem;
	}
	.bar.low {
		height: 5.4rem;
	}
	/* clear of what a theme hangs on the bar's ends (`Deco.svelte`) */
	.main {
		margin-inline: var(--deco-bar-pad, 0px);
	}
	@media (min-width: 1024px) {
		.bar,
		.bar.low {
			height: 6.6rem;
			padding-inline: 1.15rem 0.9rem;
		}
	}
	.bar::before {
		content: '';
		position: absolute;
		inset: 0 auto 0 0;
		width: 5px;
		border-radius: var(--plate-radius) 0 0 var(--plate-radius);
		background: var(--edge);
	}
	.bar :global(.track-row) {
		flex-wrap: nowrap;
		overflow: hidden;
		border-bottom: 1px solid var(--plate-line);
		padding-bottom: 0.4rem;
		white-space: nowrap;
	}
	.main {
		display: flex;
		min-height: 0;
		align-items: center;
		gap: 0.6rem;
	}
	.words {
		min-width: 0;
		flex: 1;
	}
	.headline {
		overflow: hidden;
		font-family: var(--font-table);
		font-size: 1.2rem;
		font-weight: 600;
		line-height: 1.2;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	/* on a phone a long headline takes a second line, and the hint gives up one of its own */
	@media (max-width: 1023px) {
		.words {
			max-height: 4.05rem;
			overflow: hidden;
		}
		.headline {
			display: -webkit-box;
			-webkit-box-orient: vertical;
			-webkit-line-clamp: 2;
			line-clamp: 2;
			white-space: normal;
		}
	}
	@media (min-width: 1024px) {
		.headline {
			font-size: 1.4rem;
		}
	}
	.hint {
		display: -webkit-box;
		overflow: hidden;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		color: var(--on-plate-soft);
		font-size: 0.875rem;
		line-height: 1.3;
	}
	.hint :global(b) {
		color: var(--on-plate);
	}
	.act {
		display: flex;
		flex: none;
		flex-wrap: nowrap;
		align-items: center;
		justify-content: flex-end;
		gap: 0.4rem;
	}
	@media (min-width: 1024px) {
		.bar.slim {
			height: 4.1rem;
			flex-direction: row;
			align-items: center;
			justify-content: flex-start;
			gap: 1.1rem;
		}
		.bar.slim > .main {
			flex: 1;
		}
		.bar.slim :global(.track-row) {
			flex: none;
			border: 0;
			padding: 0;
		}
		.bar.slim .headline {
			font-size: 1.25rem;
		}
	}
	.bar.stacked {
		height: auto;
		min-height: 6.5rem;
		padding-block: 0.65rem;
	}
	/* upright on a phone: two lines of hint and a row of answers, always that tall */
	@media (max-width: 1023px) and (orientation: portrait) {
		.bar.stacked {
			height: 9rem;
		}
		/* one line of each and a row of answers */
		.bar.stacked.low {
			height: 7.9rem;
			min-height: 0;
			padding-block: 0.5rem;
		}
		.bar.stacked.low .main {
			gap: 0.4rem;
		}
		.bar.stacked.low :is(.headline, .hint) {
			-webkit-line-clamp: 1;
			line-clamp: 1;
		}
	}
	.bar.stacked .main {
		flex-direction: column;
		align-items: stretch;
	}
	.bar.stacked .act {
		max-width: none;
		flex-wrap: wrap;
		justify-content: flex-start;
	}
	@media (prefers-reduced-motion: no-preference) {
		.bar.urgent::before {
			animation: edge 1.6s ease-in-out infinite;
		}
		.bar.open::before {
			animation: edge 1.6s ease-in-out 3;
		}
	}
	@keyframes edge {
		50% {
			box-shadow: 0 0 14px 3px var(--edge);
		}
	}
</style>
