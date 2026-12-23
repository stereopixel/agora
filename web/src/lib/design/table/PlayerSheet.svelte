<!--
	One player's side of the table, opened from their card (`docs/ui-standard.md`): who they are
	and their score, where every point comes from, what they hold and its limits, and what they have
	built, each with the game's own picture. `contents`: more of their things (Quayside's tiles);
	`children`: what is between you (their offers).
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import Icon from '../Icon.svelte';
	import SeatChip from '../SeatChip.svelte';
	import type { Mat, MatStat } from './mat.js';
	import YourColour from './YourColour.svelte';
	import { seatVar } from './seats.js';

	interface Props {
		mat: Mat;
		name: string;
		avatar?: string | null;
		bot?: boolean;
		online?: boolean;
		you?: boolean;
		turn?: boolean;
		/** What they're doing: "Discarding". */
		status?: string | null;
		/** The last thing they did: "built a settlement". */
		last?: string | null;
		/** The game's picture for a stat, by its id. */
		pic?: (id: string) => string | undefined;
		contents?: Snippet;
		contentsLabel?: string;
		children?: Snippet;
	}
	let {
		mat,
		name,
		avatar = null,
		bot = false,
		online = true,
		you = false,
		turn = false,
		status = null,
		last = null,
		pic = () => undefined,
		contents,
		contentsLabel = 'Holds',
		children
	}: Props = $props();
	/** A stat's name without its number: "Settlements: 3 of 5 built" is "Settlements". */
	const nameOf = (s: MatStat) =>
		s.label
			.split(':')[0]
			.replace(/^\d+ /, '')
			.replace(/^./, (c) => c.toUpperCase())
			.replace(/ \d+$/, '');
	const now = $derived(status ?? (turn ? (you ? 'Your turn' : 'Their turn') : null));
</script>

<div
	class="player"
	style:--c={seatVar(mat.seat)}
	style:--on={seatVar(mat.seat, 'on')}
	data-player-sheet
>
	<header>
		<SeatChip seat={mat.seat} {name} {avatar} size="lg" {turn} {bot} {online} />
		<span class="who">
			<YourColour seat={mat.seat} />
			{#if now}<b class="now">{now}</b>{/if}
			{#if !online && !bot}<b class="now away">Away</b>{/if}
			{#if last}<small>Last: {last}</small>{/if}
		</span>
		<span class="score">
			<b>{mat.score}</b>
			<small>{mat.goal !== undefined ? `of ${mat.goal} points` : (mat.scoreLabel ?? '')}</small>
		</span>
	</header>

	{#if mat.points?.length}
		<section>
			<h3>Points</h3>
			<ul class="points">
				{#each mat.points as p (p.label)}
					<li class:none={!p.points}><span>{p.label}</span><b>{p.points}</b></li>
				{/each}
			</ul>
		</section>
	{/if}

	<div class="facts">
		{#if mat.piles.length}
			<section>
				<h3>In hand</h3>
				<ul class="things">
					{#each mat.piles as p (p.id)}
						{@const over = p.limit !== undefined && p.count > p.limit}
						<li class:over>
							{#if p.pic}<img class="card" src={p.pic} alt="" />{/if}
							<b>{p.count}</b>
							<span>
								{p.label}
								{#if p.limit !== undefined}
									<small>{over && p.overNote ? p.overNote : `${p.limit} at most`}</small>
								{/if}
							</span>
						</li>
					{/each}
				</ul>
			</section>
		{/if}

		{#if mat.stats.length}
			<section>
				<h3>On the board</h3>
				<ul class="things">
					{#each mat.stats as s (s.id)}
						{@const src = s.pic ?? pic(s.id)}
						<li title={s.explain ?? s.label}>
							{#if src}
								<img {src} alt="" />
							{:else if s.glyph}
								<svg viewBox={s.glyph.viewBox} class:fill={s.glyph.fill}>
									<path d={s.glyph.d} />
								</svg>
							{:else if s.icon}<Icon name={s.icon} size={24} />{/if}
							<b>
								{s.value}{#if s.max !== undefined}<small>/{s.max}</small>{/if}
							</b>
							<span>{nameOf(s)}</span>
						</li>
					{/each}
				</ul>
			</section>
		{/if}
	</div>

	{#if contents}
		<section>
			<h3>{contentsLabel}</h3>
			{@render contents()}
		</section>
	{/if}

	{#if mat.badges.length}
		<ul class="honours">
			{#each mat.badges as b (b)}<li title={mat.badgeTips?.[b]}>{b}</li>{/each}
		</ul>
	{/if}
	{@render children?.()}
</div>

<style>
	.player {
		display: grid;
		gap: 0.9rem;
	}
	/* what they hold and what they've built stand side by side where there is room */
	.facts {
		display: flex;
		flex-wrap: wrap;
		gap: 0.9rem 1.2rem;
	}
	.facts section {
		min-width: min(100%, 17.6rem);
		flex: 1 1 17.6rem;
	}
	.facts section:last-child {
		flex: 5 1 24rem;
	}
	header {
		display: flex;
		align-items: center;
		gap: 0.8rem;
		border: 2px solid var(--ink);
		border-left: 0.6rem solid var(--c);
		border-radius: 0.6rem;
		background: var(--dock-fill, var(--surface-2));
		padding: 0.5rem 0.8rem;
	}
	.who {
		display: grid;
		min-width: 0;
		flex: 1;
		justify-items: start;
		gap: 0.2rem;
	}
	.now {
		border-radius: 0.25rem;
		background: var(--accent);
		padding: 0.1rem 0.4rem;
		color: var(--accent-ink);
		font-size: 0.75rem;
	}
	.now.away {
		background: var(--ink-soft);
		color: var(--surface);
	}
	small {
		color: var(--ink-soft);
		font-size: 0.75rem;
		font-weight: 500;
	}
	.score {
		display: grid;
		justify-items: end;
	}
	.score b {
		font: 800 2.4rem/1 var(--font-brand);
	}
	h3 {
		margin-bottom: 0.4rem;
		color: var(--ink-soft);
		font: 600 0.75rem/1 var(--font-mono);
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}
	.points {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		column-gap: 1.2rem;
	}
	.points li {
		display: flex;
		justify-content: space-between;
		border-bottom: 1px solid var(--line);
		padding: 0.25rem 0;
		font-size: 0.9rem;
	}
	.points b {
		font-family: var(--font-brand);
		font-size: 1.05rem;
	}
	.points .none {
		color: var(--ink-soft);
	}
	.points .none b {
		font-weight: 500;
	}
	.things {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 10.2rem), 1fr));
		gap: 0.4rem;
	}
	.things li {
		display: flex;
		min-height: 3.2rem;
		align-items: center;
		gap: 0.5rem;
		border: 1px solid var(--line-strong);
		border-radius: 0.5rem;
		background: var(--dock-fill, transparent);
		padding: 0.25rem 0.5rem;
		font-size: 0.8rem;
		line-height: 1.15;
	}
	.things b {
		font: 800 1.35rem/1 var(--font-brand);
		font-variant-numeric: tabular-nums;
	}
	.things li > span {
		min-width: 0;
		overflow-wrap: break-word;
	}
	.things span small {
		display: block;
	}
	.things .over {
		border: 2px solid var(--danger);
	}
	.things .over :is(b, small) {
		color: var(--danger);
	}
	.things img,
	.things svg {
		width: 2.2rem;
		height: 2.2rem;
		flex: none;
		object-fit: contain;
	}
	.things img.card {
		width: 1.8rem;
		height: 2.5rem;
	}
	.things svg {
		fill: none;
		stroke: var(--c);
		stroke-width: 2;
	}
	.things svg.fill {
		fill: var(--c);
		stroke: none;
	}
	.honours {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
	}
	.honours li {
		border: 2px solid var(--ink);
		border-left: 0.5rem solid var(--c);
		border-radius: 0.4rem;
		padding: 0.15rem 0.55rem;
		font-size: 0.85rem;
		font-weight: 700;
	}
</style>
