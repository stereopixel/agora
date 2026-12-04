<!--
	What happens now, at the top of your player mat: a quiet card with an edge in the accent on your
	turn (the seat's colour while you wait on someone), a headline (what is going on: "Your turn")
	and a hint (how to do it: "Tap a glowing corner for your settlement"), the turn's steps as a small
	stepper where there is room, and the one button that moves the game on (Roll, End turn, Done),
	the only solid accent in it.

	Its height is fixed per screen size (the hint gets two lines on phones, one beside the steps on
	wider screens), so a long hint never moves the board.

	`big` is the taller bar with a larger headline and button. With an `urgency` it calls for you:
	an accent border, a tint and a glow that pulses (`urgent` until you act, `open` a few times).

	A notice (someone dropped out, a vote) floats just above it, over the board's edge.
-->
<script lang="ts" module>
	export interface PromptStep {
		label: string;
		/** The step the turn is on. */
		now?: boolean;
		/** Already behind you. */
		done?: boolean;
	}
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import { fly } from 'svelte/transition';
	import { prefersReducedMotion } from 'svelte/motion';
	import SeatMark from './SeatMark.svelte';

	interface Props {
		headline: string;
		hint?: string;
		tone: 'turn' | 'wait' | 'work';
		/** Seats being waited on (their marks lead the headline). */
		seats?: number[];
		/** The turn's steps ("Roll", "Trade and build", "End turn"). */
		steps?: PromptStep[];
		/** The button that moves the game on. */
		action?: Snippet;
		notice?: Snippet;
		/**
		 * For a narrow column (your mat beside the board): headline, the whole hint, the steps as
		 * a row of their own and the button full width below.
		 */
		stacked?: boolean;
		/** A taller bar with a larger headline and button, always with two lines of hint. */
		big?: boolean;
		/**
		 * The bar holds every answer, so several buttons: their labels wrap, and on phones they
		 * have a row of their own. Set it for the whole table: the bar keeps one height.
		 */
		answers?: boolean;
		/** Something is being decided: the words and buttons need the stepper's room. */
		deciding?: boolean;
		/** How hard it calls for you; nothing while it isn't your move. */
		urgency?: 'urgent' | 'open';
		class?: string;
	}
	let {
		headline,
		hint = '',
		tone,
		seats = [],
		steps = [],
		action,
		notice,
		stacked = false,
		big = false,
		answers = false,
		deciding = false,
		urgency,
		class: klass = ''
	}: Props = $props();
	const motion = $derived(prefersReducedMotion.current ? 0 : 1);
	const edge = $derived(
		tone === 'turn'
			? 'var(--accent)'
			: seats.length
				? `var(--seat-${seats[0] % 8})`
				: 'var(--line-strong)'
	);
</script>

<div class="relative w-full {klass}" class:holds={answers}>
	{#if notice}
		<div
			class="absolute inset-x-2 bottom-full z-20 mb-2 rounded-2xl border border-line bg-surface px-4 py-3 text-sm text-ink shadow-float"
			transition:fly={{ y: 10, duration: 200 * motion }}
			role="status"
		>
			{@render notice()}
		</div>
	{/if}
	<div
		class="prompt {tone} {urgency ?? ''}"
		class:stacked
		class:big
		class:answers
		class:deciding
		style="--edge: {edge}"
		aria-live="polite"
	>
		<span class="lead" aria-hidden="true">
			{#if tone === 'work'}
				<span
					class="size-3.5 animate-spin rounded-full border-2 border-current border-t-transparent opacity-70 motion-reduce:animate-none"
				></span>
			{:else if tone === 'wait' && seats.length}
				<span class="flex flex-col gap-0.5">
					{#each seats.slice(0, 3) as s (s)}<SeatMark seat={s} size={12} />{/each}
				</span>
			{:else if tone === 'turn'}
				<span class="dot"></span>
			{/if}
		</span>
		<span class="body min-w-0 flex-1">
			<span class="top flex items-center gap-3">
				<span class="headline">{headline}</span>
				{#if steps.length}
					<ol class="steps" aria-label="This turn">
						{#each steps as s, i (i)}
							<li class:now={s.now} class:done={s.done} aria-current={s.now ? 'step' : undefined}>
								<span class="tick" aria-hidden="true">
									{#if s.done}
										<svg viewBox="0 0 12 12" width="10" height="10">
											<path
												d="M2.5 6.2 5 8.6 9.6 3.6"
												fill="none"
												stroke="currentColor"
												stroke-width="1.8"
												stroke-linecap="round"
												stroke-linejoin="round"
											/>
										</svg>
									{/if}
								</span>
								<span class="name">{s.label}</span>
								{#if s.done}<span class="sr-only">(done)</span>{/if}
							</li>
						{/each}
					</ol>
				{/if}
			</span>
			<span class="hint">{hint}</span>
		</span>
		{#if action}<span class="act flex shrink-0 items-center gap-1.5">{@render action()}</span>{/if}
	</div>
	{#if urgency}
		<!-- a layer of its own, so a new pulse never remounts the button or loses focus -->
		{#key urgency}<span class="glow {urgency}" aria-hidden="true"></span>{/key}
	{/if}
</div>

<style>
	.prompt {
		position: relative;
		display: flex;
		align-items: center;
		gap: 0.7rem;
		/* two hint lines on phones, one on wider screens: always this tall */
		height: 4.25rem;
		overflow: hidden;
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--surface);
		padding: 0.45rem 0.5rem 0.45rem 1.05rem;
		color: var(--ink);
		box-shadow: 0 1px 0 var(--line);
	}
	/* the edge: whose moment it is */
	.prompt::before {
		content: '';
		position: absolute;
		inset: 0 auto 0 0;
		width: 4px;
		background: var(--edge);
		transition: background-color 0.2s;
	}
	@media (min-width: 640px) {
		.prompt {
			height: 3.6rem;
		}
	}
	.lead {
		display: grid;
		width: 0.85rem;
		flex: none;
		place-items: center;
	}
	.dot {
		width: 0.6rem;
		height: 0.6rem;
		border-radius: 999px;
		background: var(--accent);
		box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 25%, transparent);
	}
	@media (prefers-reduced-motion: no-preference) {
		.turn .dot {
			animation: beat 1.8s ease-in-out infinite;
		}
	}
	@keyframes beat {
		50% {
			box-shadow: 0 0 0 6px color-mix(in srgb, var(--accent) 0%, transparent);
		}
	}
	.headline {
		display: block;
		overflow: hidden;
		font-size: 1.05rem;
		font-weight: 650;
		line-height: 1.3;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.hint {
		display: -webkit-box;
		overflow: hidden;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		color: var(--ink-soft);
		font-size: 0.8125rem;
		line-height: 1.25;
	}
	@media (min-width: 640px) {
		.hint {
			-webkit-line-clamp: 1;
			line-clamp: 1;
		}
	}
	/* the stepper: done (a tick), now (a filled dot, bold), next (a ring), joined by a rule */
	.steps {
		display: none;
		margin-left: auto;
		flex: none;
		align-items: center;
		font-size: 0.75rem;
		color: var(--ink-soft);
	}
	@media (min-width: 640px) {
		.steps {
			display: flex;
		}
	}
	.steps li {
		display: flex;
		align-items: center;
		gap: 0.3rem;
		white-space: nowrap;
	}
	.steps li + li::before {
		content: '';
		width: 0.9rem;
		height: 1px;
		margin: 0 0.4rem;
		background: var(--line-strong);
	}
	.tick {
		display: grid;
		width: 0.8rem;
		height: 0.8rem;
		flex: none;
		place-items: center;
		border: 1.5px solid var(--line-strong);
		border-radius: 999px;
	}
	.steps li.done .tick {
		border-color: transparent;
		background: var(--surface-2);
		color: var(--ink-soft);
	}
	.steps li.now {
		color: var(--ink);
		font-weight: 650;
	}
	.steps li.now .tick {
		border-color: var(--accent);
		background: var(--accent);
		box-shadow: inset 0 0 0 2px var(--surface);
	}
	.prompt.big {
		container-type: inline-size;
		height: 4.75rem;
		padding-right: 0.65rem;
	}
	.big .headline {
		font-size: 1.15rem;
		font-weight: 750;
	}
	.big .hint {
		-webkit-line-clamp: 2;
		line-clamp: 2;
	}
	@media (min-width: 640px) {
		.prompt.big {
			height: 5.5rem;
			padding-right: 0.9rem;
		}
		.big .headline {
			font-size: 1.35rem;
		}
		.big .hint {
			font-size: 0.875rem;
		}
	}
	/* a narrower bar keeps the headline whole: only the step you're on is named */
	@container (max-width: 44rem) {
		.steps li:not(.now) .name {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
		}
		.steps li + li::before {
			width: 0.5rem;
			margin: 0 0.25rem;
		}
	}
	.deciding .steps {
		display: none;
	}
	.answers .act {
		min-width: 0;
		flex-shrink: 1;
	}
	.answers .act > :global(*) {
		display: flex;
		min-width: 0;
	}
	.answers .act :global(button > span) {
		padding-inline: 0.8rem;
		line-height: 1.1;
		text-align: center;
		white-space: normal;
	}
	.answers.deciding .body {
		flex: 1 0 11rem;
	}
	.answers.deciding .headline {
		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		white-space: normal;
		line-height: 1.15;
	}
	.answers.deciding .hint {
		-webkit-line-clamp: 1;
		line-clamp: 1;
	}
	.holds {
		container: answers / inline-size;
	}
	/* a narrow bar: the words, and under them a row for the buttons; always this tall */
	@container answers (max-width: 40rem) {
		.prompt.answers.big {
			flex-wrap: wrap;
			align-content: center;
			row-gap: 0.25rem;
			height: 7.5rem;
		}
		.answers .body,
		.answers.deciding .body {
			flex: 1 0 calc(100% - 2rem);
		}
		.answers .headline,
		.answers.deciding .headline {
			-webkit-line-clamp: 1;
			line-clamp: 1;
		}
		.answers .hint,
		.answers.deciding .hint {
			-webkit-line-clamp: 2;
			line-clamp: 2;
		}
		.answers .act {
			width: 100%;
		}
		.answers .act > :global(*) {
			flex: 1 1 0;
		}
		.answers .act :global(button) {
			flex: 1;
		}
		.answers .act :global(button > span) {
			padding-inline: 0.3rem;
			font-size: 0.95rem;
		}
	}
	/* calling for you: border and tint carry it, with or without motion */
	.prompt.urgent,
	.prompt.open {
		border: 2px solid var(--accent);
		background: var(--accent-soft);
	}
	.urgent::before,
	.open::before {
		width: 6px;
	}
	.urgent .hint,
	.open .hint,
	.urgent .steps,
	.open .steps {
		color: var(--ink);
	}
	.glow {
		position: absolute;
		inset: 0;
		border-radius: 1rem;
		pointer-events: none;
		box-shadow: 0 0 14px 1px color-mix(in srgb, var(--accent) 55%, transparent);
	}
	@media (prefers-reduced-motion: no-preference) {
		.glow {
			animation: glow 1.3s ease-in-out infinite;
		}
		.glow.open {
			animation-iteration-count: 3;
		}
	}
	@keyframes glow {
		0%,
		100% {
			box-shadow: 0 0 6px 0 color-mix(in srgb, var(--accent) 30%, transparent);
		}
		50% {
			box-shadow:
				0 0 0 4px color-mix(in srgb, var(--accent) 45%, transparent),
				0 0 24px 8px color-mix(in srgb, var(--accent) 55%, transparent);
		}
	}
	/* the column: one line per part, the stepper on a row of its own, the button full width */
	.prompt.stacked {
		display: grid;
		grid-template-columns: 0.85rem 1fr;
		align-items: start;
		gap: 0.35rem 0.6rem;
		height: auto;
		padding: 0.8rem 0.8rem 0.8rem 1.05rem;
	}
	.stacked .lead {
		height: 1.35rem;
	}
	.stacked .top {
		flex-direction: column;
		align-items: flex-start;
		gap: 0.5rem;
	}
	.stacked .headline {
		white-space: normal;
	}
	.stacked .steps {
		order: 2;
		margin-left: 0;
		flex-wrap: wrap;
		row-gap: 0.25rem;
		font-size: 0.72rem;
	}
	.stacked .steps li + li::before {
		width: 0.6rem;
		margin: 0 0.3rem;
	}
	.stacked .hint {
		margin-top: 0.15rem;
		-webkit-line-clamp: 4;
		line-clamp: 4;
	}
	.stacked .act {
		grid-column: 1 / -1;
		margin-top: 0.35rem;
	}
	.stacked .act > :global(*) {
		flex: 1;
	}
</style>
