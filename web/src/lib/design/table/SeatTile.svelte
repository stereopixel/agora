<!--
	Another player in the opponents region of `TableFrame`. One row says who they are and what
	they're doing (under the name, a line kept even when empty), a badge for offers between you,
	their stats by the name (keep them few: what the board and their hand already show is noise),
	and their score under it. What just changed is the story's to tell (its tags and receipts go over
	the card). On wide cards `actions` end the first row and what they have face up (`contents`) is a
	second row under a rule. `compact` is the phone grid's cell: one row, the figures under the name
	(no status: the turn ring and the bar say who the table waits on), `actions` at its end, as tall
	as the card.

	The whole card is one button (`onclick`, said in `action`: "Show Ada's lots on the board"); the
	portrait opens their profile (not on a compact card: too small a target), and `actions` (an
	Offer button) sit above it.
-->
<script lang="ts">
	import { litStyle, seatVar } from './seats.js';
	import YourColour from './YourColour.svelte';
	import type { Snippet } from 'svelte';
	import type { PublicProfile } from '#lib/profile/profile.svelte.js';
	import PlayerCard from '../PlayerCard.svelte';
	import SeatChip from '../SeatChip.svelte';
	import Stat from './Stat.svelte';
	import type { Mat } from './mat.js';

	interface Props {
		mat: Mat;
		name: string;
		avatar?: string | null;
		/** A game's own rival: a painted face in place of the avatar. */
		portrait?: string;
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
		/** The score is points (a race to a goal), not income: in ink, and larger. */
		points?: boolean;
		tut?: string;
		/**
		 * A word from this player for a moment, on a tag over the card's edge in their colour (Quayside:
		 * "No thanks" when they turn your offer down). Takes no room, so it moves nothing.
		 */
		say?: string | null;
	}
	let {
		say = null,
		mat,
		name,
		avatar = null,
		portrait,
		bot = false,
		online = true,
		turn = false,
		status = null,
		over = false,
		notes = 0,
		noteLabel = ['offer', 'offers'],
		showing = false,
		compact = false,
		onclick,
		action,
		contents,
		actions,
		actionsWidth,
		profile = null,
		you = false,
		points = false,
		tut
	}: Props = $props();
	let cardOpen = $state(false);
	const live = $derived(turn && !over);
</script>

{#snippet figures()}
	<span class="stats" aria-hidden="true">
		{#each mat.stats as s (s.id)}<Stat stat={s} seat={mat.seat} />{/each}
	</span>
	<span class="score" data-stat="score" aria-hidden="true">{mat.score}</span>
{/snippet}

<section
	class="seat-tile"
	class:live
	class:showing
	class:compact
	class:points
	style="--c: {seatVar(mat.seat)}"
	data-mat-seat={mat.seat}
	aria-label="{name}: {mat.score} {mat.scoreLabel ?? ''}{status ? `, ${status}` : ''}{notes
		? `, ${notes} ${noteLabel[notes === 1 ? 0 : 1]}`
		: ''}"
>
	{#if say}<span class="say spot-tag" style={litStyle(mat.seat)} role="status">
			{say}
		</span>{/if}
	<!-- the whole card is the button; the portrait and the actions sit above it -->
	<button class="cover" data-tut={tut} aria-pressed={showing} aria-label={action} {onclick}
	></button>
	{#if compact}
		<!-- one row: who, their figures under the name, then the actions at its full height -->
		<span class="row head">
			<SeatChip seat={mat.seat} {name} {avatar} {portrait} size="sm" turn={live} {bot} {online} />
			<span class="who">
				<span class="name-line">
					<span class="name">{name}</span>
					{#if you}<YourColour seat={mat.seat} />{/if}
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
					<SeatChip
						seat={mat.seat}
						{name}
						{avatar}
						{portrait}
						size="sm"
						turn={live}
						{bot}
						{online}
					/>
				</button>
			{:else}
				<SeatChip seat={mat.seat} {name} {avatar} {portrait} size="sm" turn={live} {bot} {online} />
			{/if}
			<span class="who">
				<span class="name-line">
					<span class="name">{name}</span>
					{#if you}<YourColour seat={mat.seat} />{/if}
					<span class="stats" aria-hidden="true">
						{#each mat.stats as s (s.id)}<Stat stat={s} seat={mat.seat} />{/each}
					</span>
					{#if notes}<span class="note">
							{notes}<span class="note-word">&nbsp;{noteLabel[notes === 1 ? 0 : 1]}</span>
						</span>{/if}
				</span>
				<span class="sub">
					<span class="score" data-stat="score" aria-hidden="true">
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
	.say {
		position: absolute;
		z-index: 3;
		top: -0.65rem;
		right: 6rem;
		padding: 0.15rem 0.5rem;
		font-size: 0.8125rem;
		transform: rotate(-3deg);
		pointer-events: none;
		animation: say-in 0.3s var(--ease-out, ease-out) both;
	}
	@keyframes say-in {
		from {
			opacity: 0;
			transform: rotate(-3deg) translateY(0.4rem) scale(0.8);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.say {
			animation: none;
		}
	}
	.compact .say {
		right: 3.25rem;
	}
	.seat-tile {
		position: relative;
		display: flex;
		width: 100%;
		min-height: 2.75rem;
		container-type: inline-size;
		min-width: 0;
		flex-direction: column;
		gap: 0.3rem;
		border-radius: var(--ui-radius-panel);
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
	/* fixed line heights: a badge beside the name with a note under it is no taller than neither */
	.name-line {
		display: flex;
		height: 1.1rem;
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
		.score small,
		.note-word {
			display: none;
		}
	}
	/* a narrow card with many figures gives them a row of their own under the name and score */
	@container (max-width: 15.5rem) {
		.points:not(.compact) .who {
			flex-flow: row wrap;
			align-items: center;
			column-gap: 0.4rem;
		}
		.points:not(.compact) :is(.name-line, .sub) {
			display: contents;
		}
		.points:not(.compact) .name {
			max-width: 65%;
		}
		.points:not(.compact) .status {
			order: 1;
			min-height: 0;
		}
		.points:not(.compact) .sub .score {
			order: 2;
			line-height: 1.1rem;
		}
		.points:not(.compact) .stats {
			order: 3;
			height: 1.25rem;
			flex: 0 0 100%;
			gap: 0.45rem;
		}
	}
	.score small {
		margin-left: 0.2rem;
		font-size: 0.7rem;
		font-weight: 500;
		color: var(--ink-soft);
	}
	.stats {
		display: flex;
		flex: none;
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
	.figures .stats {
		gap: 0.3rem;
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
	.seat-tile:not(.compact) .sub {
		height: 1.25rem;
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
	.points .sub .score {
		color: var(--ink);
		font-size: 1rem;
	}
	.points .sub .score small {
		color: var(--ink-soft);
	}
	.points .figures .score {
		order: -1;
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
</style>
