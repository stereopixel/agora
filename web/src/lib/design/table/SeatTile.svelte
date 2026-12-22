<!--
	Another player in the opponents region of `TableFrame`. One row says who they are and what
	they're doing (under the name, a line kept even when empty), a badge for offers between you,
	their stats by the name (keep them few: what the board and their hand already show is noise),
	and their score under it; what just changed (`pulse`) takes the stats' place for a moment, so
	nothing grows. On wide cards `actions` end the first row and what they have face up
	(`contents`) is a second row under a rule. `compact` is
	the phone grid's cell: one row, the figures under the name (no status: the turn ring and the
	bar say who the table waits on), `actions` at its end, as tall as the card.

	The whole card is one button (`onclick`, said in `action`: "Show Ada's lots on the board"); the
	portrait opens their profile (not on a compact card: too small a target), and `actions` (an
	Offer button) sit above it.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { PublicProfile } from '#lib/profile/profile.svelte.js';
	import PlayerCard from '../PlayerCard.svelte';
	import SeatChip from '../SeatChip.svelte';
	import Delta, { type DeltaPulse } from './Delta.svelte';
	import Stat from './Stat.svelte';
	import type { Mat } from './mat.js';

	interface Props {
		mat: Mat;
		name: string;
		avatar?: string | null;
		bot?: boolean;
		online?: boolean;
		/** The table waits on them alone. */
		turn?: boolean;
		/** What they're doing or have done: "Choosing", "Done". */
		status?: string | null;
		over?: boolean;
		/** Offers between you and them: a badge by the name. */
		notes?: number;
		/** The thing `notes` counts ("offer"). */
		noteLabel?: readonly [string, string];
		pulse?: DeltaPulse | null;
		/** Their pieces are highlighted on the board. */
		showing?: boolean;
		compact?: boolean;
		onclick?: () => void;
		/** What `onclick` does, for screen readers. */
		action?: string;
		/** Face-up things in one row under a rule (Quayside's tiles); not drawn when `compact`. */
		contents?: Snippet;
		/** Buttons of their own at the end of the first row (Offer). */
		actions?: Snippet;
		/**
		 * The room `actions` keep in every phase ("4.75rem"), even with no button showing, so the
		 * contents beside them wrap the same way all game.
		 */
		actionsWidth?: string;
		/** A human's public profile: their portrait opens it. */
		profile?: PublicProfile | null;
		/** You: "your profile". */
		you?: boolean;
		tut?: string;
	}
	let {
		mat,
		name,
		avatar = null,
		bot = false,
		online = true,
		turn = false,
		status = null,
		over = false,
		notes = 0,
		noteLabel = ['offer', 'offers'],
		pulse = null,
		showing = false,
		compact = false,
		onclick,
		action,
		contents,
		actions,
		actionsWidth,
		profile = null,
		you = false,
		tut
	}: Props = $props();
	let cardOpen = $state(false);
	const live = $derived(turn && !over);
	const hushStyle = $derived(
		pulse ? `--delay: ${pulse.delay ?? 0}ms; --hold: ${pulse.hold ?? 2200}ms` : undefined
	);
</script>

{#snippet figures()}
	<span class="line" aria-hidden="true">
		{#key pulse?.id}
			<span class="stats" class:hush={!!pulse?.parts?.length} style={hushStyle}>
				{#each mat.stats as s (s.id)}<Stat stat={s} seat={mat.seat} />{/each}
			</span>
		{/key}
		<Delta {pulse} max={1} class="justify-self-end" />
	</span>
	<span class="score" aria-hidden="true">{mat.score}</span>
{/snippet}

<section
	class="seat-tile"
	class:live
	class:showing
	class:compact
	style="--c: var(--seat-{mat.seat % 8})"
	data-mat-seat={mat.seat}
	aria-label="{name}: {mat.score} {mat.scoreLabel ?? ''}{status ? `, ${status}` : ''}{notes
		? `, ${notes} ${noteLabel[notes === 1 ? 0 : 1]}`
		: ''}"
>
	<!-- the whole card is the button; the portrait and the actions sit above it -->
	<button class="cover" data-tut={tut} aria-pressed={showing} aria-label={action} {onclick}
	></button>
	{#if compact}
		<!-- one row: who, their figures under the name, then the actions at its full height -->
		<span class="row head">
			<SeatChip seat={mat.seat} {name} {avatar} size="sm" turn={live} {bot} {online} />
			<span class="who">
				<span class="name-line">
					<span class="name">{name}</span>
					{#if notes}<span class="note">{notes} {noteLabel[notes === 1 ? 0 : 1]}</span>{/if}
				</span>
				<span class="figures">{@render figures()}</span>
			</span>
			{#if actions}
				<span class="up actions edge" style:min-width={actionsWidth}>{@render actions()}</span>
			{/if}
		</span>
	{:else}
		<!-- who: the name with their stats and an offers badge, under it the score and what
		     they're doing (always there, so every card in a row is the same height); then actions -->
		<span class="row head">
			{#if profile && !bot}
				<button
					class="up portrait"
					aria-label="View {you ? 'your' : `${name}'s`} profile"
					onclick={() => (cardOpen = true)}
				>
					<SeatChip seat={mat.seat} {name} {avatar} size="sm" turn={live} {bot} {online} />
				</button>
			{:else}
				<SeatChip seat={mat.seat} {name} {avatar} size="sm" turn={live} {bot} {online} />
			{/if}
			<span class="who">
				<span class="name-line">
					<span class="name">{name}</span>
					<span class="line" aria-hidden="true">
						{#key pulse?.id}
							<span class="stats" class:hush={!!pulse?.parts?.length} style={hushStyle}>
								{#each mat.stats as s (s.id)}<Stat stat={s} seat={mat.seat} />{/each}
							</span>
						{/key}
						<Delta {pulse} max={2} />
					</span>
					{#if notes}<span class="note">{notes} {noteLabel[notes === 1 ? 0 : 1]}</span>{/if}
				</span>
				<span class="sub">
					<span class="score" aria-hidden="true">
						{mat.score}{#if mat.scoreLabel}<small>{mat.scoreLabel}</small>{/if}
					</span>
					<span class="status">{status ?? ''}</span>
				</span>
			</span>
			{#if actions}
				<span class="up actions" style:min-width={actionsWidth}>{@render actions()}</span>
			{/if}
		</span>
		{#if contents}
			<!-- what they hold, in one row under a rule -->
			<span class="row body"><span class="contents">{@render contents()}</span></span>
		{/if}
	{/if}
</section>

{#if profile && !bot && !compact}
	<PlayerCard bind:open={cardOpen} seat={mat.seat} {profile} {you} />
{/if}

<style>
	.seat-tile {
		position: relative;
		display: flex;
		width: 100%;
		min-height: 2.75rem;
		container-type: inline-size;
		min-width: 0;
		flex-direction: column;
		gap: 0.3rem;
		border-radius: 0.75rem;
		border: 1px solid var(--line);
		background: var(--surface);
		padding: 0.4rem 0.55rem 0.45rem 0.6rem;
		text-align: left;
		color: var(--ink);
		box-shadow: inset 3px 0 0 var(--c);
	}
	.seat-tile:has(.cover:hover) {
		background: var(--surface-2);
	}
	/* over the border too: the whole card, edge to edge, is the target */
	.cover {
		position: absolute;
		inset: -1px;
		border-radius: inherit;
	}
	.cover:focus-visible,
	.up:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 1px;
	}
	/* only the cover and these take taps */
	.seat-tile > :not(.cover) {
		pointer-events: none;
	}
	.up {
		position: relative;
		z-index: 1;
		pointer-events: auto;
	}
	.portrait {
		display: inline-flex;
		flex: none;
		border-radius: 999px;
	}
	.actions {
		display: inline-flex;
		flex: none;
		margin-left: auto;
		align-self: flex-end;
		justify-content: flex-end;
	}
	/* edge to edge on the card's right: a full-height target */
	.actions.edge {
		align-self: stretch;
		margin: calc(-0.3rem - 1px) calc(-0.45rem - 1px) calc(-0.3rem - 1px) 0;
	}
	.seat-tile.live {
		border-color: var(--accent);
		box-shadow:
			inset 3px 0 0 var(--c),
			0 0 0 1.5px var(--accent);
	}
	.seat-tile.showing {
		border-color: var(--c);
		box-shadow:
			inset 3px 0 0 var(--c),
			0 0 0 2px var(--c);
	}
	/* a fixed height: whatever shows (stats, a pulse, a badge) never moves the board below */
	.compact {
		height: 3rem;
		justify-content: center;
		gap: 0.15rem;
		padding: 0.3rem 0.45rem 0.3rem 0.5rem;
	}
	.row {
		display: flex;
		min-width: 0;
		align-items: center;
		gap: 0.35rem;
	}
	.who {
		display: flex;
		min-width: 0;
		flex: 1;
		flex-direction: column;
		line-height: 1.15;
	}
	.name-line {
		display: flex;
		min-width: 0;
		align-items: center;
		gap: 0.3rem;
	}
	.name {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: 0.85rem;
		font-weight: 650;
	}
	.compact .name {
		font-size: 0.8rem;
	}
	.note {
		flex: none;
		border-radius: 0.3rem;
		background: var(--accent);
		padding: 0 0.3rem;
		color: var(--accent-ink);
		font-size: 0.66rem;
		font-weight: 700;
		line-height: 1.1rem;
		white-space: nowrap;
	}
	.score {
		flex: none;
		font-size: 0.9rem;
		font-weight: 750;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
	/* a narrow card keeps the name: "+130k", not "+130k a year" */
	@container (max-width: 15.5rem) {
		.score small {
			display: none;
		}
	}
	.score small {
		margin-left: 0.2rem;
		font-size: 0.7rem;
		font-weight: 500;
		color: var(--ink-soft);
	}
	/* the stats and what just changed share one cell: one shows at a time */
	.line {
		display: grid;
		flex: none;
	}
	.line > :global(*) {
		grid-area: 1 / 1;
		min-width: 0;
	}
	.stats {
		display: flex;
		min-width: 0;
		align-items: center;
		gap: 0.6rem;
		font-size: 0.78rem;
	}
	.figures {
		display: flex;
		height: 1.2rem;
		overflow: hidden;
		min-width: 0;
		align-items: center;
		gap: 0.45rem;
	}
	.figures .score {
		font-size: 0.8rem;
	}
	.status {
		min-height: 0.85rem;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: 0.62rem;
		font-weight: 600;
		text-transform: uppercase;
		letter-spacing: 0.04em;
		color: var(--ink-soft);
	}
	.sub {
		display: flex;
		min-width: 0;
		align-items: baseline;
		gap: 0.4rem;
	}
	.sub .score {
		color: var(--good);
		font-size: 0.8rem;
	}
	.sub .score small {
		color: var(--good);
		font-weight: 600;
	}
	.sub .status {
		min-width: 0;
		flex: 1;
	}
	.actions:not(.edge) {
		align-self: center;
	}
	/* as tall as an Offer button whether one shows or not: the card never grows when trading opens */
	.seat-tile:not(.compact) .head {
		min-height: 2.25rem;
	}
	/*
	 * One row of what they hold, under a rule. It grows to the card's height: cards in a row are
	 * stretched to the tallest (the opponents region lines them up), and the row is kept from the
	 * start, so the first things to arrive don't grow the strip.
	 */
	.body {
		flex: 1;
		align-items: center;
		min-height: var(--seat-contents-h, 2.6rem);
		border-top: 1px solid var(--line);
		padding-top: 0.35rem;
	}
	.contents {
		display: block;
		min-width: 0;
		flex: 1;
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
</style>
