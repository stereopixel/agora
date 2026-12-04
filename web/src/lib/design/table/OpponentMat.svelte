<!--
	Another player's side of the table: who they are, their score, the cards they hold face down,
	what they have built, their honours, and what they are doing now. `full` stacks in the column
	beside the board on wide screens; `mini` is one tile of the strip above the board on phones
	(tap it for the full mat). Offers from or to them attach below (`children`), like a note on
	their side of the table.
-->
<script lang="ts">
	import { tooltip } from '../tooltip.js';
	import type { Snippet } from 'svelte';
	import SeatChip from '../SeatChip.svelte';
	import Delta, { type DeltaPulse } from './Delta.svelte';
	import Pile from './Pile.svelte';
	import Stat from './Stat.svelte';
	import type { Mat } from './mat.js';

	interface Props {
		mat: Mat;
		name: string;
		avatar?: string | null;
		bot?: boolean;
		online?: boolean;
		/** Their turn (or they are the one the table waits on). */
		turn?: boolean;
		/** What they're doing or have done: "Discarding", "Done". */
		status?: string | null;
		/** The last thing they did: "built a settlement". */
		event?: string | null;
		/** The end: their final score is shown, no turn. */
		over?: boolean;
		variant?: 'full' | 'mini';
		/** `mini`: open the full mat. `full`: an action on the whole mat (offer a trade). */
		onclick?: () => void;
		/** What `onclick` does, for screen readers ("Offer Ana a trade"). */
		action?: string;
		/** Things attached to this player (offers): shown when `notes` is above 0. */
		children?: Snippet;
		/** More of their things under the stats (Quayside's tiles). */
		contents?: Snippet;
		/** How many things are attached (offers); the mini tile shows the count. */
		notes?: number;
		/** Their hand just changed by this much (`Delta`). */
		pulse?: DeltaPulse | null;
	}
	let {
		mat,
		name,
		avatar = null,
		bot = false,
		online = true,
		turn = false,
		status = null,
		event = null,
		over = false,
		variant = 'full',
		onclick,
		action,
		children,
		contents,
		notes = 0,
		pulse = null
	}: Props = $props();
	const live = $derived(turn && !over);
	const hushStyle = $derived(
		pulse ? `--delay: ${pulse.delay ?? 0}ms; --hold: ${pulse.hold ?? 2200}ms` : undefined
	);
</script>

{#snippet score(big: boolean)}
	<span
		class="score"
		class:big
		aria-label={mat.goal !== undefined
			? `${mat.score} of ${mat.goal} points`
			: `${mat.score} ${mat.scoreLabel ?? ''}`}
	>
		{mat.score}{#if mat.goal !== undefined}<span class="goal">/{mat.goal}</span>
		{:else if mat.scoreLabel}<span class="goal label">{mat.scoreLabel}</span>{/if}
	</span>
{/snippet}

{#if variant === 'mini'}
	<button
		class="mini"
		class:live
		style="--c: var(--seat-{mat.seat})"
		data-mat-seat={mat.seat}
		{onclick}
		aria-label="{name}: {mat.score} {mat.goal !== undefined
			? 'points'
			: (mat.scoreLabel ?? '')}{live ? ', their turn' : ''}{status
			? `, ${status}`
			: ''}. Show their side of the table"
	>
		<SeatChip seat={mat.seat} {name} {avatar} size="sm" turn={live} {bot} {online} />
		<span class="min-w-0 flex-1 text-left">
			<span class="flex items-center gap-1">
				<span class="truncate text-[0.8rem] font-semibold">{name}</span>
			</span>
			<!-- what just changed takes this row's place for a moment: a tile is too narrow for both -->
			<span class="line row text-[0.7rem] text-ink-soft">
				{#key pulse?.id}
					<span
						class="flex items-center gap-2"
						class:hush={!!pulse?.parts?.length}
						style={hushStyle}
					>
						{#each mat.piles.slice(0, 1) as p (p.id)}<Pile pile={p} />{/each}
						<span class="truncate">{status ?? ''}</span>
					</span>
				{/key}
				<Delta {pulse} max={2} class="justify-self-end" />
			</span>
		</span>
		<span class="score" aria-hidden="true">{mat.score}</span>
		{#if notes}<span class="note-dot" aria-hidden="true">{notes}</span>{/if}
	</button>
{:else}
	<section
		class="full"
		class:live
		style="--c: var(--seat-{mat.seat})"
		aria-label={name}
		data-mat-seat={mat.seat}
	>
		<svelte:element
			this={onclick ? 'button' : 'div'}
			class="head"
			class:tap={!!onclick}
			role={onclick ? undefined : 'group'}
			{onclick}
			aria-label={onclick ? action : undefined}
		>
			<SeatChip seat={mat.seat} {name} {avatar} size="md" turn={live} {bot} {online} />
			<span class="min-w-0 flex-1 text-left">
				<span class="flex items-center gap-1.5">
					<span class="truncate font-semibold">{name}</span>
					<!-- one badge: what they're doing says more than "Turn" -->
					{#if live && !status}<span class="tag turn">Turn</span>{/if}
					{#if status}<span class="tag">{status}</span>{/if}
				</span>
				<!-- what just changed takes this line for a moment: it never covers the stats -->
				<span class="line h-4 text-xs leading-4 text-ink-soft">
					{#key pulse?.id}
						<span class="truncate" class:hush={!!pulse?.parts?.length} style={hushStyle}>
							{event ?? (online || bot ? '' : 'Away')}
						</span>
					{/key}
					<Delta {pulse} />
				</span>
			</span>
			{@render score(true)}
		</svelte:element>
		<div class="body">
			<span class="flex items-center gap-3">
				{#each mat.piles as p (p.id)}<Pile pile={p} size="md" />{/each}
			</span>
			<span class="stats">
				{#each mat.stats as s (s.id)}<Stat stat={s} seat={mat.seat} />{/each}
			</span>
		</div>
		{#if contents}<div class="px-3 pb-2.5 pl-[0.9rem]">{@render contents()}</div>{/if}
		{#if mat.badges.length}
			<div class="flex flex-wrap gap-1 px-3 pb-2.5">
				{#each mat.badges as b (b)}
					<span class="tag" {@attach tooltip(mat.badgeTips?.[b])}>{b}</span>
				{/each}
			</div>
		{/if}
		{#if children && notes}<div class="notes">{@render children()}</div>{/if}
	</section>
{/if}

<style>
	.full {
		position: relative;
		overflow: hidden;
		border-radius: 1rem;
		border: 1px solid var(--line);
		background: var(--surface);
		box-shadow: inset 4px 0 0 var(--c);
	}
	.full.live {
		border-color: var(--accent);
		box-shadow:
			inset 4px 0 0 var(--c),
			0 0 0 1.5px var(--accent);
	}
	.head {
		display: flex;
		width: 100%;
		align-items: center;
		gap: 0.65rem;
		padding: 0.6rem 0.75rem 0.35rem 0.9rem;
	}
	.head.tap:hover {
		background: var(--surface-2);
	}
	.body {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.4rem 0.75rem;
		padding: 0.15rem 0.75rem 0.6rem 0.9rem;
	}
	.stats {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem 0.7rem;
		color: var(--ink);
	}
	.notes {
		display: flex;
		flex-direction: column;
		gap: 0.4rem;
		border-top: 1px solid var(--line);
		background: var(--surface-2);
		padding: 0.5rem;
	}
	.score {
		font-size: 1.05rem;
		font-weight: 750;
		font-variant-numeric: tabular-nums;
		line-height: 1;
	}
	.score.big {
		font-size: 1.4rem;
	}
	.goal {
		font-size: 0.7em;
		font-weight: 500;
		color: var(--ink-soft);
	}
	.goal.label {
		margin-left: 0.2em;
		font-size: 0.55em;
	}
	.tag {
		display: inline-flex;
		flex: none;
		align-items: center;
		border-radius: 999px;
		background: var(--surface-2);
		padding: 0 0.45rem;
		font-size: 0.68rem;
		font-weight: 600;
		line-height: 1.35rem;
	}
	.tag.turn {
		background: var(--accent);
		color: var(--accent-ink);
	}
	.mini {
		position: relative;
		display: flex;
		min-width: 7rem;
		max-width: 11rem;
		height: 3.25rem;
		flex: 1 0 7rem;
		align-items: center;
		gap: 0.45rem;
		border-radius: 0.9rem;
		border: 1px solid var(--line);
		background: var(--surface);
		padding: 0 0.5rem 0 0.35rem;
		box-shadow: inset 3px 0 0 var(--c);
	}
	.mini.live {
		border-color: var(--accent);
		box-shadow:
			inset 3px 0 0 var(--c),
			0 0 0 1.5px var(--accent);
	}
	/* the line's text and what just changed share one cell: one shows at a time */
	.line {
		display: grid;
		min-width: 0;
		align-items: center;
	}
	.line > :global(*) {
		grid-area: 1 / 1;
		min-width: 0;
	}
	.hush {
		animation: hush var(--hold) linear var(--delay) both;
	}
	@keyframes hush {
		0%,
		100% {
			opacity: 1;
		}
		3%,
		94% {
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.hush {
			animation: none;
			visibility: hidden;
		}
	}
	.note-dot {
		position: absolute;
		top: -0.35rem;
		right: -0.25rem;
		display: grid;
		min-width: 1.2rem;
		height: 1.2rem;
		place-items: center;
		border-radius: 999px;
		background: var(--accent);
		color: var(--accent-ink);
		font-size: 0.68rem;
		font-weight: 700;
	}
</style>
