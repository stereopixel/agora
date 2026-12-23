<!--
	Your own card, at the head of your side of the table: your portrait (it opens your profile), your
	name and colour, your few numbers under it, your score, then whatever the game puts inside
	(`children`: your businesses, your holdings). The others' cards are `SeatTile`.

	It fixes where things go, not what a game may say: `note` sits beside your name, `under` is the
	line below the score (the unit, a goal, a trade's tag), and both are the game's own markup.
-->
<script lang="ts" module>
	import type { Glyph } from './mat.js';

	export interface SeatStat {
		/** Marks it (`data-stat`), so a story's coins can fly to it. */
		id?: string;
		value: number | string;
		label: string;
		/** What it means, shown when a mouse rests on it. */
		tip?: string;
		/** It needs your attention now (a hand over its limit): drawn in the alarm colour. */
		warn?: boolean;
		/** The game's own picture of what is counted (a painted piece), before the number. */
		pic?: string;
		/** `pic` lies on its side: its width for each unit of height. */
		wide?: number;
		/** A crisp SVG symbol for what is counted, when `pic` is not set. */
		glyph?: Glyph;
	}
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import { seatVar } from './seats.js';
	import Avatar from '../Avatar.svelte';
	import PlayerCard from '../PlayerCard.svelte';
	import Tip from '../Tip.svelte';
	import Deco from './Deco.svelte';
	import YourColour from './YourColour.svelte';
	import type { PublicProfile } from '#lib/profile/profile.svelte.js';

	interface Props {
		seat: number;
		avatar?: string | null;
		/** Your public profile: your portrait opens it. */
		profile?: PublicProfile | null;
		/** A piece of yours, as a badge on the portrait. */
		portrait?: string | null;
		turn?: boolean;
		/** The faction you play: a button that opens its card. */
		faction?: string;
		onfaction?: () => void;
		score: number | string;
		/** The score to reach: a bar fills towards it. */
		goal?: number;
		/** The unit under the score, when there is no goal and no `under`. */
		scoreLabel?: string;
		/** Where the points come from, shown when the score is asked about. */
		scoreTip?: string;
		stats?: SeatStat[];
		/** A short window: a smaller portrait and tighter rows. */
		compact?: boolean;
		/** Tapping the card picks out your pieces on the board; `showing` while it does. */
		onshow?: () => void;
		showing?: boolean;
		/** Beside your name. */
		note?: Snippet;
		/** The line under the score, in place of the goal or `scoreLabel`. */
		under?: Snippet;
		children?: Snippet;
	}
	let {
		seat,
		avatar = null,
		profile = null,
		portrait = null,
		turn = false,
		faction,
		onfaction,
		score,
		goal,
		scoreLabel,
		scoreTip,
		stats = [],
		compact = false,
		onshow,
		showing = false,
		note,
		under,
		children
	}: Props = $props();
	let cardOpen = $state(false);
	const progress = $derived(
		goal && typeof score === 'number' ? Math.min(100, Math.max(0, (score / goal) * 100)) : 0
	);
</script>

{#snippet face()}<Avatar code={avatar} name="You" size={compact ? 36 : 42} />{/snippet}

{#snippet points()}
	<span class="score" data-stat="score" aria-hidden={scoreTip ? undefined : 'true'}>
		<b class="num">{score}</b>
		{#if under}{@render under()}{:else if goal}<small>of {goal}</small>{:else if scoreLabel}<small>
				{scoreLabel}
			</small>{/if}
	</span>
{/snippet}

<section
	class="mine plate"
	class:compact
	class:turn
	class:showing
	style="--colour: {seatVar(seat)}"
	aria-label="You: {score}{goal ? ` of ${goal}` : ''} {scoreLabel ?? 'points'}"
>
	{#if onshow}
		<!-- the whole card is the button; the portrait, the faction button and tips sit above it -->
		<button
			class="cover"
			aria-pressed={showing}
			aria-label={showing ? 'Stop showing your pieces' : 'Show your pieces on the board'}
			onclick={onshow}
		></button>
	{/if}
	<header>
		<div class="portrait-wrap">
			{#if profile}
				<button
					type="button"
					class="portrait tap"
					aria-label="View your profile"
					onclick={() => (cardOpen = true)}
				>
					{@render face()}
				</button>
			{:else}
				<div class="portrait">{@render face()}</div>
			{/if}
			{#if portrait}
				<span class="piece-badge" aria-hidden="true"><img src={portrait} alt="" /></span>
			{/if}
		</div>
		<div class="who">
			<p class="name">
				<span class="truncate">You</span>
				<YourColour {seat} />
				{#if note}{@render note()}{/if}
				{#if turn}<span class="badge">Your turn</span>{/if}
			</p>
			{#if faction}
				<button class="faction" onclick={onfaction}>
					{faction}<span class="more">{' · card'}</span>
				</button>
			{/if}
			{#if stats.length}
				<p class="chips">
					{#each stats as s (s.label)}
						<span class="chip" class:warn={s.warn} title={s.tip} data-stat={s.id}>
							{#if s.pic}<img
									src={s.pic}
									alt=""
									style={s.wide
										? `width: auto; height: ${Math.min(1.1, 2.1 / s.wide)}rem`
										: undefined}
								/>{:else if s.glyph}<svg
									class:fill={s.glyph.fill}
									viewBox={s.glyph.viewBox}
									width="15"
									height="15"
									aria-hidden="true"
								>
									<path d={s.glyph.d} />
								</svg>{/if}<b class="num">{s.value}</b>
							<span>{s.label}</span>
						</span>
					{/each}
				</p>
			{/if}
		</div>
		{#if scoreTip}<Tip text={scoreTip}>{@render points()}</Tip>{:else}{@render points()}{/if}
	</header>
	{#if goal}<div class="bar" aria-hidden="true"><span style="width: {progress}%"></span></div>{/if}
	{#if children}{@render children()}{/if}
	<Deco part="panel" />
</section>

{#if profile}<PlayerCard bind:open={cardOpen} {seat} {profile} you />{/if}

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
	.mine:has(.cover) :is(.faction, :global(.tip)) {
		position: relative;
		z-index: 2;
	}
	.mine.showing::after {
		content: '';
		position: absolute;
		inset: 0;
		border-radius: inherit;
		box-shadow: inset 0 0 0 3px var(--colour);
		pointer-events: none;
	}
	.mine {
		position: relative;
		container-type: inline-size;
		display: grid;
		gap: 0.6rem;
		padding: 0.75rem 0.85rem 0.75rem 1.05rem;
	}
	.mine::before {
		content: '';
		position: absolute;
		inset: 0 auto 0 0;
		width: 5px;
		border-radius: var(--plate-radius) 0 0 var(--plate-radius);
		background: var(--colour);
	}
	.mine.turn {
		outline: 2px solid var(--on-plate-hot);
		outline-offset: -1px;
	}
	header {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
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
		background: var(--plate-sunk);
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
	.who {
		display: grid;
		min-width: 0;
		justify-items: start;
		gap: 0.2rem;
	}
	/* the name, your colour, a note and badges wrap onto a second line rather than squeeze the
	   name to nothing or run under the score */
	.name {
		display: flex;
		min-width: 0;
		max-width: 100%;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.2rem 0.4rem;
		font-family: var(--font-table);
		font-size: 1.15rem;
		font-weight: 600;
		line-height: 1.1;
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
	.chip img {
		width: 1.15rem;
		height: 1.15rem;
		object-fit: contain;
	}
	.chip svg {
		width: 0.95rem;
		height: 0.95rem;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.9;
	}
	.chip svg.fill {
		fill: var(--colour);
		stroke: var(--on-plate);
		stroke-width: 0.05;
	}
	/* what needs attention never blends in */
	.chip.warn,
	.chip.warn b {
		color: var(--on-plate-danger);
	}
	.badge {
		flex: none;
		border-radius: 3px;
		background: var(--on-plate-hot);
		padding: 0.05rem 0.35rem;
		font-family: var(--font-sans);
		font-size: 0.72rem;
		font-weight: 700;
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
	.score b {
		font-size: 2.1rem;
	}
	.score :global(small) {
		margin-top: 0.2rem;
		font-size: 0.75rem;
		color: var(--on-plate-soft);
	}
	/* a narrow column (a 1024 px window): names and faction wrap instead of cutting off */
	@container (max-width: 17.5rem) {
		header {
			gap: 0.5rem;
		}
		.portrait-wrap {
			width: 2.6rem;
			height: 2.6rem;
		}
		.chip {
			white-space: normal;
			line-height: 1.1;
		}
		.score b {
			font-size: 1.7rem;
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
	.compact .score b {
		font-size: 1.8rem;
	}
	.compact .bar {
		height: 5px;
	}
	/* a tablet on its side, or a low window: closer together, so your side fits without a scroll */
	@media (min-width: 768px) and (max-height: 820px) {
		.mine:not(.compact) {
			gap: 0.35rem;
			padding: 0.45rem 0.7rem 0.45rem 0.95rem;
		}
		.mine:not(.compact) .portrait-wrap {
			width: 2.75rem;
			height: 2.75rem;
		}
		.mine:not(.compact) .faction {
			padding-block: 0.05rem;
		}
		.mine:not(.compact) .score b {
			font-size: 1.7rem;
		}
	}
</style>
