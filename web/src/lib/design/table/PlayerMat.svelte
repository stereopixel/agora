<!--
	Your side of the table, below the board: what happens now (the prompt), who you are and your
	score, what you hold (`hand`) and what you can do (`actions`). Everything of yours is here, in
	rows that stay put all game; the mat never shrinks while the window keeps its size (see `Dock`),
	so the board above never changes size.

	Choosers and offers to you `float` just above the mat, over the board's bottom edge, or with
	`floatIn="mat"` in the place of your hand and actions: they stay laid out underneath (hidden),
	so the mat keeps its height and the chooser covers nothing on the board. It must fit that
	box (it scrolls inside it if not).

	`placement="side"` (a game opts in on wide landscape windows, see `placement.svelte.ts`): the
	same mat as a column beside the board, rendered through `GameShell`'s `mine`. The board's size
	doesn't depend on it, so it needs no `Dock`: a `prompt` stays at the top (or the table draws it
	under its board and passes none), and `float` takes the place of your hand and actions while it
	shows, covering nothing on the board.

	The score explains itself (hover or tap: where the points come from); your card count shows
	against the hand limit. On wide screens an `aside` (an expansion's own things of yours: cities,
	guards, progress cards) sits beside your hand and actions; it must keep one height all game
	(fixed rows, no scrolling), like everything else on the mat.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { fade } from 'svelte/transition';
	import { prefersReducedMotion } from 'svelte/motion';
	import Dock from '../Dock.svelte';
	import SeatChip from '../SeatChip.svelte';
	import Tip from '../Tip.svelte';
	import { tooltip } from '../tooltip.js';
	import Stat from './Stat.svelte';
	import Swap from './Swap.svelte';
	import type { Mat } from './mat.js';

	interface Props {
		/** Null before the game has a view (setting up). */
		mat: Mat | null;
		name: string;
		avatar?: string | null;
		/** What happens now. A column may leave it out, for a table that shows it under its board. */
		prompt?: Snippet;
		/** Your cards and resources. */
		hand?: Snippet;
		/** The ActionBar. */
		actions?: Snippet;
		/** Extra things in your header row, before the score (the dice on a phone). */
		extra?: Snippet;
		/** Beside your hand and actions on wide screens (your cities, guards, cards). */
		aside?: Snippet;
		float?: Snippet;
		floating?: boolean;
		reset?: unknown;
		/** Below the board (default), or a column beside it. */
		placement?: 'bottom' | 'side';
		/** Below the board: `float` over the board's edge, or in place of your hand and actions. */
		floatIn?: 'board' | 'mat';
		/**
		 * In the side column, your header drawn by the game in place of the default (M16: a
		 * `SeatPanel`).
		 */
		head?: Snippet<[Mat]>;
	}
	let {
		mat,
		name,
		avatar = null,
		prompt,
		hand,
		actions,
		extra,
		aside,
		float,
		floating = false,
		reset,
		placement = 'bottom',
		floatIn = 'board',
		head
	}: Props = $props();
	const inMat = $derived(floatIn === 'mat' && !!float && floating);
	const motion = $derived(prefersReducedMotion.current ? 0 : 1);
	const asideBeside = $derived(!!aside && placement === 'bottom');
	/** Your resource cards (the first pile), shown against the hand limit. */
	const cards = $derived(mat?.piles.find((p) => p.id === 'cards') ?? null);
</script>

{#snippet none()}{/snippet}

{#snippet cardsPill()}
	{#if cards}
		{@const over = cards.limit !== undefined && cards.count > cards.limit}
		<Tip
			text={cards.limit !== undefined
				? `You hold ${cards.count} ${cards.label}. On a 7, anyone holding more than ${cards.limit} gives up half of them (rounded down).`
				: `You hold ${cards.count} ${cards.label}.`}
		>
			<span class="cards" class:over>
				<span class="n">{cards.count}</span>
				{#if cards.limit !== undefined}<span class="lim">/{cards.limit}</span>{/if}
				<span class="text-[0.7rem] font-medium">cards</span>
			</span>
		</Tip>
	{/if}
{/snippet}

{#snippet header(m: Mat)}
	<div class="head" aria-label="You" data-mat-seat={m.seat}>
		<SeatChip seat={m.seat} {name} {avatar} size="xs" />
		<span class="text-sm font-semibold">You</span>
		<span class="stats">
			{#each m.stats as s (s.id)}<Stat stat={s} seat={m.seat} tip />{/each}
		</span>
		{#each m.badges as b (b)}
			<span class="tag max-sm:hidden" {@attach tooltip(m.badgeTips?.[b])}>{b}</span>
		{/each}
		<!-- with an aside beside your hand (wide, below the board), the count sits over your hand -->
		{#if asideBeside}<span class="flex-none max-lg:hidden">{@render cardsPill()}</span>{/if}
		<span class="ml-auto flex flex-none items-center gap-3">
			{@render extra?.()}
			<span class={asideBeside ? 'lg:hidden' : ''}>{@render cardsPill()}</span>
			<Tip>
				<span
					class="score"
					aria-label={m.goal !== undefined
						? `${m.score} of ${m.goal} points`
						: `${m.score} ${m.scoreLabel ?? ''}`}
				>
					<Swap change={m.change}>{m.score}</Swap>{#if m.goal !== undefined}<span class="goal">
							/{m.goal}
						</span>
					{:else if m.scoreLabel}<span class="goal label">{m.scoreLabel}</span>{/if}
					{#if m.hidden}<span class="hidden-pts">{m.hidden} hidden</span>{/if}
				</span>
				{#snippet tip()}
					{#if m.scoreNote}<span class="mb-1 block font-semibold">{m.scoreNote}</span>{/if}
					{#if m.points}
						<span class="pts">
							{#each m.points as r (r.label)}
								<span class:zero={!r.points}>{r.label}</span><span class:zero={!r.points}>
									{r.points}
								</span>
							{/each}
						</span>
					{/if}
				{/snippet}
			</Tip>
		</span>
	</div>
{/snippet}

{#if placement === 'side'}
	{@const sideFloating = !!float && floating}
	<section class="side-mat player-mat-side" aria-label="Your side of the table">
		{#if prompt}<div class="side-prompt">{@render prompt()}</div>{/if}
		{#if mat}
			{#if head}{@render head(mat)}{:else}{@render header(mat)}{/if}
			<div class="side-body">
				<div class="side-hold" class:covered={sideFloating} inert={sideFloating}>
					{#if hand}<div class="w-full">{@render hand()}</div>{/if}
					{#if actions}<div class="w-full">{@render actions()}</div>{/if}
				</div>
				{#if sideFloating && float}
					<div class="side-float" data-float transition:fade={{ duration: 120 * motion }}>
						{@render float()}
					</div>
				{/if}
			</div>
			{#if aside}<div class="side-aside">{@render aside()}</div>{/if}
		{/if}
	</section>
{:else}
	<Dock
		prompt={prompt ?? none}
		float={floatIn === 'board' ? float : undefined}
		{floating}
		{reset}
		class="player-mat"
	>
		{#if mat}
			{@render header(mat)}
			<div class="body" class:with-aside={!!aside}>
				<div class="main">
					<div class="hold" class:covered={inMat} inert={inMat}>
						{#if hand}<div class="w-full">{@render hand()}</div>{/if}
						{#if actions}<div class="w-full">{@render actions()}</div>{/if}
					</div>
					{#if inMat && float}
						<div class="mat-float" data-float transition:fade={{ duration: 120 * motion }}>
							<div class="mx-auto flex w-full max-w-xl flex-col items-center gap-2">
								{@render float()}
							</div>
						</div>
					{/if}
				</div>
				{#if aside}
					<div class="aside max-lg:hidden">{@render aside()}</div>
				{/if}
			</div>
		{/if}
	</Dock>
{/if}

<style>
	:global(.player-mat) {
		margin-inline: auto;
		width: 100%;
		max-width: 60rem;
		border-radius: 1.25rem 1.25rem 0 0;
		border: 1px solid var(--line);
		border-bottom: 0;
		background: var(--bg);
		padding-inline: 0.5rem;
		padding-top: 0.5rem;
		box-shadow: 0 -10px 30px -18px rgb(0 0 0 / 0.35);
		color: var(--ink);
	}
	@media (min-width: 640px) {
		:global(.player-mat) {
			padding-inline: 0.75rem;
		}
	}
	@media (min-width: 1024px) {
		:global(.player-mat:has(.with-aside)) {
			max-width: 84rem;
		}
	}
	.side-mat {
		display: flex;
		height: 100%;
		flex-direction: column;
		gap: 0.75rem;
		overflow-y: auto;
		padding-bottom: max(0.75rem, env(safe-area-inset-bottom));
		color: var(--ink);
	}
	/* the column scrolls; nothing in it squeezes */
	.side-mat > :global(*) {
		flex-shrink: 0;
	}
	/* what now stays in view while the column scrolls */
	.side-prompt {
		position: sticky;
		top: 0;
		z-index: 10;
		background: var(--bg);
		padding-bottom: 0.15rem;
	}
	.side-mat .head {
		flex-wrap: wrap;
		row-gap: 0.4rem;
	}
	.side-mat .stats {
		order: 3;
		flex-basis: 100%;
		flex-wrap: wrap;
		margin-left: 0;
		padding-right: 0;
		mask-image: none;
	}
	.side-body {
		position: relative;
		width: 100%;
	}
	.side-hold {
		display: flex;
		width: 100%;
		flex-direction: column;
		gap: 0.75rem;
	}
	.side-hold.covered {
		visibility: hidden;
	}
	.side-float {
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
		align-items: stretch;
		gap: 0.5rem;
		overflow-y: auto;
		overscroll-behavior: contain;
	}
	.side-aside {
		border-top: 1px solid var(--line);
		padding-top: 0.75rem;
		container-type: inline-size;
	}
	.body {
		display: flex;
		width: 100%;
		flex-direction: column;
		gap: 0.6rem;
	}
	.main {
		position: relative;
		display: flex;
		min-width: 0;
		flex: 1;
		flex-direction: column;
		align-items: center;
	}
	.hold {
		display: flex;
		width: 100%;
		flex-direction: column;
		align-items: center;
		gap: 0.6rem;
	}
	/* still laid out, so the mat keeps its height while a chooser takes its place */
	.hold.covered {
		visibility: hidden;
	}
	.mat-float {
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
		justify-content: safe center;
		overflow-y: auto;
		overscroll-behavior: contain;
	}
	@media (min-width: 1024px) {
		.body.with-aside {
			flex-direction: row;
			align-items: stretch;
			justify-content: center;
		}
		/* your hand and actions take what they need; the aside grows into the rest */
		.with-aside .main {
			flex: 0 1 auto;
		}
	}
	.aside {
		min-width: 27rem;
		max-width: 46rem;
		flex: 1 1 27rem;
		border-left: 1px solid var(--line);
		padding-left: 0.75rem;
	}
	.cards {
		display: inline-flex;
		align-items: baseline;
		gap: 0.15rem;
		border-radius: 999px;
		background: var(--surface-2);
		padding: 0.1rem 0.5rem;
		font-variant-numeric: tabular-nums;
	}
	.cards .n {
		font-size: 0.85rem;
		font-weight: 700;
	}
	.cards .lim {
		font-size: 0.7rem;
		color: var(--ink-soft);
	}
	.cards.over {
		background: var(--danger-soft);
		color: var(--danger);
		box-shadow: inset 0 0 0 1.5px currentColor;
	}
	.cards.over .lim {
		color: inherit;
	}
	.pts {
		display: grid;
		grid-template-columns: auto auto;
		gap: 0.05rem 1rem;
	}
	.pts > :nth-child(even) {
		text-align: right;
		font-weight: 650;
		font-variant-numeric: tabular-nums;
	}
	.pts .zero {
		opacity: 0.7;
	}
	.head {
		display: flex;
		width: 100%;
		min-height: 1.75rem;
		align-items: center;
		gap: 0.5rem;
		padding-inline: 0.25rem;
	}
	/* more than fits (Ashfleet's tracks, a narrow side panel) wraps to a second row: never a
	   sideways scroll or a clipped stat */
	.stats {
		display: flex;
		flex-wrap: wrap;
		min-width: 0;
		gap: 0.2rem 0.6rem;
		margin-left: 0.25rem;
	}
	.head {
		flex-wrap: wrap;
		row-gap: 0.35rem;
	}
	/* on phones the stats always take their own full row */
	@media (max-width: 639px) {
		.stats {
			order: 3;
			flex-basis: 100%;
			margin-left: 0;
		}
	}
	.score {
		display: flex;
		align-items: baseline;
		gap: 0.1rem;
		font-size: 1.25rem;
		font-weight: 750;
		font-variant-numeric: tabular-nums;
		line-height: 1;
	}
	.goal {
		font-size: 0.75em;
		font-weight: 500;
		color: var(--ink-soft);
	}
	.goal.label {
		margin-left: 0.3em;
		font-size: 0.6em;
	}
	.hidden-pts {
		margin-left: 0.35rem;
		font-size: 0.7rem;
		font-weight: 500;
		color: var(--ink-soft);
	}
	.tag {
		border-radius: 999px;
		background: var(--surface-2);
		padding: 0 0.45rem;
		font-size: 0.68rem;
		font-weight: 600;
		line-height: 1.35rem;
		white-space: nowrap;
	}
</style>
