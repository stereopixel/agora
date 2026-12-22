<!--
	A player's panel at the table (M16 table standard), on a plate: a portrait with the seat's
	colour band, their name, the faction-name button (opens their reference card), the score in
	big numerals with a bar to the goal, their key numbers in wells, then the game's own rows
	(`children`: tracks, an Edict) and the last thing they did. `compact` is the version for the
	rail of others: tighter rows so three opponents and the log fit a 900px-tall window. With
	`onshow` the whole panel is a button that picks out the player's pieces on the board.
	`inline`: the stats sit as chips under the name instead of in wells (a refit table's own card,
	`docs/ui-standard.md`: a player's few numbers on the name row, no box for one number).
-->
<script lang="ts" module>
	import type { Glyph } from './mat.js';

	export interface SeatStat {
		value: number | string;
		/** "of 20": shown small after the value. */
		of?: number | string;
		label: string;
		/** What it means, shown when asked (hover, focus or tap). */
		tip?: string;
		/** It needs the player's attention now (a hand over its limit): drawn in the alarm colour. */
		warn?: boolean;
		/** The game's own picture of what is counted (a painted piece), before the number. */
		pic?: string;
		/** A crisp SVG symbol for what is counted, before the number when `pic` is not set. */
		glyph?: Glyph;
	}
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import Avatar from '../Avatar.svelte';
	import Icon from '../Icon.svelte';
	import PlayerCard from '../PlayerCard.svelte';
	import Tip from '../Tip.svelte';
	import Deco from './Deco.svelte';
	import type { PublicProfile } from '#lib/profile/profile.svelte.js';

	interface Props {
		seat: number;
		name: string;
		/** The faction or role ("Eyrie Dynasties"): a button when `onfaction` is set. */
		faction?: string;
		onfaction?: () => void;
		score: number | string;
		goal?: number;
		/** Short unit/caption beside the score when there is no numeric goal (e.g. "+40k a year"). */
		scoreLabel?: string;
		/** Where the points come from, shown when the score is asked about. */
		scoreTip?: string;
		/** Points only you can see (hidden relics): "1 hidden" under the score. */
		hidden?: number;
		/**
		 * The score in a trade (`spotlight.svelte.ts`): a solid tag in the line under it says what moves
		 * ("Give 30k"), in the colour of whose it becomes. It takes that line's place, so it moves nothing.
		 */
		scoreLit?: { seat: number; text: string } | null;
		stats?: SeatStat[];
		/** Player's profile avatar code (primary portrait in Option C). */
		avatar?: string | null;
		/** Optional public profile: tapping a human player's avatar opens their `PlayerCard`. */
		profile?: PublicProfile | null;
		/** A game piece or faction picture (shown as a corner badge when `avatar`/`bot` is primary). */
		portrait?: string | null;
		/** The colour behind the portrait (a token). */
		portraitBg?: string;
		you?: boolean;
		turn?: boolean;
		/** The last thing they did: "built a mill in glade 2 (+1)". */
		last?: string | null;
		compact?: boolean;
		bot?: boolean;
		online?: boolean;
		children?: Snippet;
		class?: string;
		/** Tapping the panel picks out this player's pieces on the board; `showing` while it does. */
		onshow?: () => void;
		showing?: boolean;
		/** The stats as chips under the name, not wells. */
		inline?: boolean;
		/**
		 * A short figure on the name row, in the good colour ("+130k/yr"): it takes the place of
		 * `scoreLabel`, and the line under the score is kept empty for `scoreLit`'s tag.
		 */
		nameNote?: string;
	}
	let {
		seat,
		name,
		faction,
		onfaction,
		score,
		goal,
		scoreLabel,
		scoreTip,
		scoreLit = null,
		stats = [],
		avatar = null,
		profile = null,
		portrait = null,
		portraitBg = 'var(--plate-sunk)',
		you = false,
		turn = false,
		last = null,
		compact = false,
		bot = false,
		online = true,
		children,
		hidden,
		class: klass = '',
		onshow,
		showing = false,
		inline = false,
		nameNote
	}: Props = $props();
	let cardOpen = $state(false);
	const colour = $derived(`var(--seat-${seat % 8})`);
	const progress = $derived(
		goal && typeof score === 'number' ? Math.min(100, Math.max(0, (score / goal) * 100)) : 0
	);
	const avatarPrimary = $derived(bot || avatar !== null || !portrait);
	const canOpenProfile = $derived(!!profile && !bot);
</script>

<section
	class="seat plate {klass}"
	class:compact
	class:turn
	class:showing
	style="--colour: {colour}"
	aria-label="{name}{you ? ' (you)' : ''}: {score}{goal ? ` of ${goal}` : ''}{scoreLabel
		? ` ${scoreLabel}`
		: ' points'}"
>
	{#if onshow}
		<!-- the whole panel is the button; the faction button and tips sit above it -->
		<button
			class="cover"
			aria-pressed={showing}
			aria-label={showing ? `Stop showing ${name}'s pieces` : `Show ${name}'s pieces on the board`}
			onclick={onshow}
		></button>
	{/if}
	<header>
		<div class="portrait-wrap">
			{#snippet portraitInner()}
				{#if avatarPrimary}
					{#if bot}
						<Icon name="bot" size={compact ? 22 : 26} />
					{:else}
						<Avatar code={avatar} {name} size={compact ? 36 : 42} />
					{/if}
				{:else if portrait}
					<img src={portrait} alt="" />
				{/if}
				{#if !online}<span class="away" title="Not connected">away</span>{/if}
			{/snippet}
			{#if canOpenProfile}
				<button
					type="button"
					class="portrait tap"
					style="background: {portraitBg}"
					aria-label="View {you ? 'your' : `${name}'s`} profile"
					onclick={() => (cardOpen = true)}
				>
					{@render portraitInner()}
				</button>
			{:else}
				<div class="portrait" style="background: {portraitBg}">
					{@render portraitInner()}
				</div>
			{/if}
			{#if avatarPrimary && portrait}
				<span class="piece-badge" aria-hidden="true">
					<img src={portrait} alt="" />
				</span>
			{/if}
		</div>
		<div class="who">
			<p class="name">
				<span class="truncate">{name}</span>
				{#if nameNote}<span class="name-note num">{nameNote}</span>{/if}
				{#if bot}<span class="badge">bot</span>{/if}
				{#if turn}<span class="badge hot">{you ? 'Your turn' : 'Their turn'}</span>{/if}
			</p>
			{#if faction}
				{#if onfaction}
					<button class="faction" onclick={onfaction}>
						{faction}<span class="more">{' · card'}</span>
					</button>
				{:else}
					<p class="faction">{faction}</p>
				{/if}
			{/if}
			{#if inline && stats.length}
				<p class="chips">
					{#each stats as s (s.label)}
						<span class="chip" title={s.tip}>
							{#if s.pic}<img class="pic" src={s.pic} alt="" />{:else if s.glyph}<svg
									class="glyph"
									class:fill={s.glyph.fill}
									viewBox={s.glyph.viewBox}
									width="15"
									height="15"
									aria-hidden="true"
								>
									<path d={s.glyph.d} />
								</svg>{/if}<b class="num">{s.value}</b>
							<span class="chip-label">{s.label}</span>
						</span>
					{/each}
				</p>
			{/if}
		</div>
		{#snippet points()}
			<span class="score" aria-hidden={scoreTip ? undefined : 'true'}>
				<b class="num">{score}</b>{#if goal}{' '}<small class:hide={scoreLit}>
						of {goal}
					</small>{:else if nameNote}<small class="hide" aria-hidden="true">&nbsp;</small
					>{:else if scoreLabel}{' '}<small class:hide={scoreLit}>{scoreLabel}</small>{/if}
				{#if scoreLit}{@const n = scoreLit.seat % 8}<span
						class="score-lit spot-tag"
						style="--lit: var(--seat-{n}); --lit-tag: var(--seat-tag-{n}); --lit-ink: var(--on-seat-{n})"
					>
						{scoreLit.text}
					</span>{/if}
				{#if hidden}<small class="hidden-pts">+{hidden} hidden</small>{/if}
			</span>
		{/snippet}
		{#if scoreTip}<Tip text={scoreTip}>{@render points()}</Tip>{:else}{@render points()}{/if}
	</header>
	{#if goal}<div class="bar" aria-hidden="true"><span style="width: {progress}%"></span></div>{/if}
	{#if stats.length && !inline}
		<dl class="stats">
			{#each stats as s (s.label)}
				{#snippet value()}
					<span class="v">
						{#if s.pic}<img class="pic" src={s.pic} alt="" />{:else if s.glyph}<svg
								class="glyph"
								class:fill={s.glyph.fill}
								viewBox={s.glyph.viewBox}
								width="15"
								height="15"
								aria-hidden="true"
							>
								<path d={s.glyph.d} />
							</svg>{/if}<b class="num">
							{s.value}
						</b>{#if s.of !== undefined}<small class="num">
								/{s.of}
							</small>{/if}
					</span>
					<span class="label" class:pictured={!!s.pic} aria-hidden="true">{s.label}</span>
				{/snippet}
				<div class="well" class:warn={s.warn}>
					<dt class="sr-only">{s.label}</dt>
					<dd>
						{#if s.tip}<Tip text={s.tip}>
								<span class="tipped">{@render value()}</span>
							</Tip>{:else}{@render value()}{/if}
					</dd>
				</div>
			{/each}
		</dl>
	{/if}
	{#if children}{@render children()}{/if}
	{#if last}<p class="last">Last: <b>{last}</b></p>{/if}
	<Deco part="panel" />
</section>

{#if canOpenProfile && profile}
	<PlayerCard bind:open={cardOpen} {seat} {profile} {you} />
{/if}

<style>
	.cover {
		position: absolute;
		inset: 0;
		z-index: 1;
		border-radius: inherit;
		background: none;
		border: 0;
		cursor: pointer;
	}
	.cover:focus-visible {
		outline: 3px solid var(--accent);
		outline-offset: 2px;
	}
	.seat:has(.cover) :is(.faction, :global(.tip)) {
		position: relative;
		z-index: 2;
	}
	.seat.showing::after {
		content: '';
		position: absolute;
		inset: 0;
		border-radius: inherit;
		box-shadow: inset 0 0 0 3px var(--colour);
		pointer-events: none;
	}
	.seat {
		position: relative;
		container-type: inline-size;
		display: grid;
		gap: 0.6rem;
		padding: 0.75rem 0.85rem 0.75rem 1.05rem;
	}
	.seat::before {
		content: '';
		position: absolute;
		inset: 0 auto 0 0;
		width: 5px;
		border-radius: var(--plate-radius) 0 0 var(--plate-radius);
		background: var(--colour);
	}
	.seat.turn {
		outline: 2px solid var(--on-plate-hot);
		outline-offset: -1px;
	}
	header {
		display: grid;
		grid-template-columns: auto 1fr auto;
		align-items: center;
		gap: 0.7rem;
	}
	.portrait-wrap {
		position: relative;
		width: 3.25rem;
		height: 3.25rem;
		flex: none;
	}
	.portrait {
		position: relative;
		display: flex;
		width: 100%;
		height: 100%;
		align-items: center;
		justify-content: center;
		overflow: hidden;
		border: 2px solid var(--plate-edge);
		border-radius: var(--plate-radius-sm);
		padding: 0;
		color: var(--on-plate);
		box-shadow: inset 0 0 0 2px var(--colour);
	}
	.portrait.tap {
		z-index: 2;
		cursor: pointer;
		transition: transform 0.12s;
	}
	.portrait.tap:hover {
		transform: scale(1.04);
	}
	.portrait.tap:focus-visible {
		outline: 2px solid var(--on-plate-hot);
		outline-offset: 2px;
	}
	.portrait img {
		max-width: 88%;
		max-height: 88%;
		width: auto;
		height: auto;
		object-fit: contain;
	}
	.piece-badge {
		position: absolute;
		right: -5px;
		bottom: -5px;
		z-index: 3;
		pointer-events: none;
		display: flex;
		width: 1.4rem;
		height: 1.4rem;
		align-items: center;
		justify-content: center;
		border-radius: 999px;
		border: 1.5px solid var(--plate-edge);
		background: var(--plate-2);
		box-shadow: 0 1px 4px rgb(0 0 0 / 0.45);
	}
	.piece-badge img {
		max-width: 82%;
		max-height: 82%;
		width: auto;
		height: auto;
		object-fit: contain;
	}
	.away {
		position: absolute;
		inset: auto 0 0;
		background: rgb(0 0 0 / 0.7);
		font-size: 0.65rem;
		text-align: center;
	}
	.who {
		display: grid;
		min-width: 0;
		justify-items: start;
		gap: 0.2rem;
	}
	.name {
		display: flex;
		min-width: 0;
		max-width: 100%;
		align-items: center;
		gap: 0.4rem;
		font-family: var(--font-table);
		font-size: 1.15rem;
		font-weight: 600;
		line-height: 1.1;
	}
	.name-note {
		flex: none;
		font-size: 0.85rem;
		font-weight: 750;
		color: var(--on-plate-good);
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 0.3rem;
	}
	.chip {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		font-size: 0.8rem;
		color: var(--on-plate-soft);
		white-space: nowrap;
	}
	.chip b {
		font-size: 1rem;
		color: var(--on-plate);
	}
	.chip .pic {
		width: 1.15rem;
		height: 1.15rem;
		object-fit: contain;
	}
	.chip .glyph {
		width: 0.95rem;
		height: 0.95rem;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.9;
	}
	.chip .glyph.fill {
		fill: var(--colour);
		stroke: var(--on-plate);
		stroke-width: 0.05;
	}
	.badge {
		flex: none;
		border-radius: 3px;
		background: var(--plate-sunk);
		padding: 0.05rem 0.35rem;
		font-family: var(--font-sans);
		font-size: 0.72rem;
		font-weight: 700;
		color: var(--on-plate-soft);
	}
	.badge.hot {
		background: var(--on-plate-hot);
		color: var(--plate);
	}
	.faction {
		max-width: 100%;
		overflow: hidden;
		border: 1px solid var(--plate-line);
		border-radius: 4px;
		background: var(--plate-2);
		padding: 0.15rem 0.55rem;
		font-size: 0.875rem;
		font-weight: 650;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	button.faction:hover {
		border-color: var(--on-plate-soft);
	}
	button.faction:focus-visible {
		outline: 2px solid var(--on-plate-hot);
	}
	.faction .more {
		font-weight: 500;
		color: var(--on-plate-soft);
	}
	.score {
		position: relative;
		display: grid;
		justify-items: end;
		line-height: 1;
	}
	/* the money in a trade: a solid tag in the line under the score, in its place, inside the card */
	.score-lit {
		position: absolute;
		right: 0;
		bottom: 0;
		padding: 0.05rem 0.35rem;
		font-size: 0.68rem;
		line-height: 1.2;
		white-space: nowrap;
	}
	.score small.hide {
		visibility: hidden;
	}
	.score b {
		font-size: 2.1rem;
	}
	.score small {
		margin-top: 0.2rem;
		font-size: 0.75rem;
		color: var(--on-plate-soft);
	}
	/* a narrow column (a 1024 px window): names and faction wrap instead of cutting off */
	@container (max-width: 17.5rem) {
		header {
			gap: 0.5rem;
		}
		.portrait {
			width: 2.6rem;
			height: 2.6rem;
		}
		.name {
			flex-wrap: wrap;
		}
		.faction {
			white-space: normal;
			text-align: left;
		}
		.faction .more {
			display: none;
		}
	}
	.bar {
		height: 6px;
		overflow: hidden;
		border-radius: 3px;
		background: var(--plate-sunk);
	}
	.bar span {
		display: block;
		height: 100%;
		background: var(--colour);
	}
	.stats {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(4.5rem, 1fr));
		gap: 0.35rem;
	}
	.stats .well {
		padding: 0.3rem 0.5rem;
	}
	.stats dd {
		display: grid;
	}
	/* what needs attention never blends in */
	.stats .well.warn {
		/* the theme's alarm ink as the fill, the panel's own colour as the text (same contrast) */
		background: var(--on-plate-danger);
		box-shadow: 0 0 0 2px var(--on-plate-danger);
		color: var(--plate);
	}
	.stats .warn b,
	.stats .warn small,
	.stats .warn .label {
		color: inherit;
	}
	.stats .v {
		white-space: nowrap;
	}
	.stats .pic {
		display: inline-block;
		width: 1.35rem;
		height: 1.35rem;
		margin-right: 0.2rem;
		vertical-align: -0.2rem;
		object-fit: contain;
	}
	.stats .glyph {
		display: inline-block;
		width: 0.95rem;
		height: 0.95rem;
		margin-right: 0.22rem;
		vertical-align: -0.14rem;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.9;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.stats .glyph.fill {
		fill: var(--colour);
		stroke: var(--on-plate);
		stroke-width: 0.05;
	}
	.tipped {
		display: grid;
		text-align: left;
	}
	.compact .tipped {
		display: flex;
		min-width: 0;
		max-width: 100%;
		align-items: baseline;
		gap: 0.25rem;
	}
	.stats b {
		font-size: 1.3rem;
		line-height: 1.1;
	}
	.stats small {
		font-size: 0.8rem;
		color: var(--on-plate-soft);
	}
	.stats .label {
		font-size: 0.8rem;
		color: var(--on-plate-soft);
	}
	.last {
		border-top: 1px solid var(--plate-line);
		padding-top: 0.45rem;
		font-size: 0.875rem;
		color: var(--on-plate-soft);
	}
	.last b {
		font-weight: 600;
		color: var(--on-plate);
	}

	/* the rail of others: tighter, numbers and labels on one line */
	.compact {
		gap: 0.4rem;
		padding: 0.5rem 0.7rem 0.55rem 0.95rem;
	}
	.compact header {
		gap: 0.55rem;
	}
	.compact .portrait-wrap {
		width: 2.6rem;
		height: 2.6rem;
	}
	.compact .piece-badge {
		width: 1.25rem;
		height: 1.25rem;
		right: -4px;
		bottom: -4px;
	}
	.compact .name {
		font-size: 1rem;
	}
	.compact .faction {
		font-size: 0.8125rem;
		padding: 0.05rem 0.45rem;
	}
	.compact .score b {
		font-size: 1.8rem;
	}
	.compact .bar {
		height: 5px;
	}
	.compact .stats {
		grid-template-columns: repeat(auto-fit, minmax(5.25rem, 1fr));
		gap: 0.25rem;
	}
	.compact .stats .well {
		min-width: 0;
		padding: 0.15rem 0.4rem;
	}
	.compact .stats dd {
		display: flex;
		min-width: 0;
		align-items: baseline;
		gap: 0.25rem;
	}
	.compact .stats .glyph {
		width: 0.9rem;
		height: 0.9rem;
		margin-right: 0.18rem;
		vertical-align: -0.14rem;
	}
	.compact .stats .label {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	/* the rail: limits ("/25") are on the faction card; three numbers a row */
	.compact .stats small {
		display: none;
	}
	/* the picture says what it counts; the word stays for screen readers (the dt) */
	.compact .stats .label.pictured {
		display: none;
	}
	.compact .stats b {
		font-size: 1.05rem;
	}
	.compact .last {
		padding-top: 0.3rem;
		font-size: 0.8125rem;
	}
</style>
