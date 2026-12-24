<!--
	The end of a game, over the table, as a zine card: a stamped "Game over", the headline, the
	final standings (scores count up while each row fills with its seat's colour, as far as its
	score reaches), and, when the game kept one, how the game went: a line per player drawn in
	round by round (`trend`, `TrendChart`). With a trend, "Look closer" opens the details in the same
	card: the chart big enough to read, each of its views (money, income…), zoomed in on some rounds,
	players shown or hidden, any round read by pointing at it, and the numbers (`breakdown`). Without
	one, the numbers are a tap away under the standings. Paper
	confetti falls when you win, unless motion is reduced. Also used for games that stopped early
	(a forfeit, a vote, a cheat caught): then `message` explains and there may be no standings.
-->
<script lang="ts" module>
	export interface Standing {
		seat: number;
		name: string;
		score: number;
		rank: number;
		you: boolean;
		/** A painted face instead of an initial (a game's own rival). */
		portrait?: string;
	}
	export interface BreakdownRow {
		label: string;
		points: number[];
		/** A mark after the row label (🌙 for a shot moon). */
		note?: string;
		/** Seats whose cell is a penalty. */
		flagged?: number[];
	}
	/** One way of looking at how the game went: one value per seat per label. */
	export interface TrendView {
		/** Its heading ("Money each year"). */
		title: string;
		/** A short name for its switch in the details ("Money"). */
		short?: string;
		/** The rounds ("Start", "1"…); the trend's own by default. */
		labels?: string[];
		/** `[seat][round]`. */
		values: number[][];
		/** How an axis value reads ("250k"); the results' `format` otherwise. */
		format?: (n: number) => string;
	}
	/** How the game went, drawn on the results; `more` are other views of it, in the details. */
	export interface Trend extends TrendView {
		labels: string[];
		more?: TrendView[];
		/** Something counted for the whole table (what the dice rolled), as bars in the details. */
		counts?: {
			title: string;
			short: string;
			labels: string[];
			values: number[];
			/** How often each was likely to come up. */
			expected?: number[];
		};
	}
</script>

<script lang="ts">
	import { fade, fly } from 'svelte/transition';
	import { Tween, prefersReducedMotion } from 'svelte/motion';
	import { cubicOut } from 'svelte/easing';
	import SeatChip from '#lib/design/SeatChip.svelte';
	import Icon from '#lib/design/Icon.svelte';
	import CountChart from '#lib/design/CountChart.svelte';
	import TrendChart from '#lib/design/TrendChart.svelte';
	import Segmented from '#lib/design/Segmented.svelte';

	interface Props {
		headline: string;
		/** Why it ended, when it didn't end normally. */
		message?: string | null;
		tone?: 'win' | 'neutral' | 'alert';
		standings?: Standing[];
		/** "Lowest score wins." */
		rule?: string;
		breakdown?: BreakdownRow[];
		/** How the game went, drawn as a line per player. */
		trend?: Trend | null;
		home?: string;
		/** A second action ("Play again with bots"). */
		again?: { label: string; onclick: () => void } | null;
		/** A way to look at the table as it ended ("Look at the map"); hides this until you return. */
		look?: { label: string; onclick: () => void } | null;
		/** How scores read ("846,000"); plain numbers by default. */
		format?: (n: number) => string;
		/** The breakdown's first column ("Hand", "Year"). */
		rowLabel?: string;
		/** The breakdown toggle's words ("where the points came from"); `every <row label>` by default. */
		breakdownLabel?: string;
	}
	let {
		headline,
		message = null,
		tone = 'win',
		standings = [],
		rule,
		breakdown = [],
		trend = null,
		home = '/',
		again = null,
		look = null,
		format = String,
		rowLabel = 'Hand',
		breakdownLabel
	}: Props = $props();

	const motion = $derived(prefersReducedMotion.current ? 0 : 1);
	const progress = new Tween(0, { duration: 1100, easing: cubicOut });
	$effect(() => {
		progress.set(1, { duration: motion ? 1100 : 0, delay: motion ? 350 : 0 });
	});
	let showBreakdown = $state(false);
	/** The details: which view, whose lines are hidden. */
	let details = $state(false);
	let view = $state(0);
	let hidden = $state<number[]>([]);
	const views = $derived(trend ? [trend, ...(trend.more ?? [])] : []);
	const shown = $derived(views[view] ?? trend);
	/** The bars are showing, after the last of the lines. */
	const counting = $derived(view === views.length ? (trend?.counts ?? null) : null);
	function toggle(seat: number) {
		if (hidden.includes(seat)) hidden = hidden.filter((s) => s !== seat);
		// one line always stays
		else if (hidden.length < series.length - 1) hidden = [...hidden, seat];
	}
	const names = $derived(
		[...standings].sort((a, b) => a.seat - b.seat).map((s) => (s.you ? 'You' : s.name))
	);
	const top = $derived(Math.max(1, ...standings.map((s) => Math.abs(s.score))));
	const ORD = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];
	const youWon = $derived(tone === 'win' && standings.some((s) => s.you && s.rank === 1));
	const series = $derived(
		trend
			? [...standings]
					.sort((a, b) => a.seat - b.seat)
					.map((s) => ({
						seat: s.seat,
						name: s.name,
						values: trend.values[s.seat] ?? [],
						you: s.you
					}))
			: []
	);
	const seen = $derived(
		shown
			? series
					.filter((s) => !hidden.includes(s.seat))
					.map((s) => ({ ...s, values: shown.values[s.seat] ?? [] }))
			: []
	);
	/** Paper bits for a win: where each starts, how it falls (fixed, so a re-render keeps them). */
	const BITS = Array.from({ length: 30 }, (_, i) => ({
		x: (i * 37) % 100,
		delay: (i * 83) % 900,
		drift: ((i * 53) % 40) - 20,
		spin: 180 + ((i * 71) % 360),
		seat: i % 8,
		wide: i % 3 === 0
	}));
</script>

<div
	class="absolute inset-0 z-50 grid place-items-end overflow-y-auto bg-black/45 sm:place-items-center sm:p-4"
	transition:fade={{ duration: 250 * motion }}
>
	{#if youWon && motion}
		<div class="confetti" aria-hidden="true">
			{#each BITS as b, i (i)}
				<i
					class:wide={b.wide}
					style="left: {b.x}%; --delay: {b.delay}ms; --drift: {b.drift}vw; --spin: {b.spin}deg; background: var(--seat-{b.seat})"
				></i>
			{/each}
		</div>
	{/if}
	<div
		class="card panel w-full p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-ink select-text sm:p-7 {details
			? 'sm:max-w-4xl'
			: trend
				? 'sm:max-w-3xl'
				: 'sm:max-w-md'}"
		in:fly={{ y: 24, duration: 380 * motion }}
		role="dialog"
		aria-modal="true"
		aria-labelledby="results-title"
	>
		<header class="flex items-center gap-4">
			<span
				class="medal {tone === 'win'
					? 'bg-accent text-accent-ink'
					: tone === 'alert'
						? 'bg-danger-soft text-danger'
						: 'bg-surface-2 text-ink-soft'}"
			>
				<Icon name={tone === 'win' ? 'trophy' : tone === 'alert' ? 'shield' : 'leave'} size={26} />
			</span>
			<div class="min-w-0">
				<p class="stamp">Game over</p>
				<h2 id="results-title" class="font-brand text-3xl leading-tight font-extrabold">
					{headline}
				</h2>
				{#if rule && standings.length}<p class="mt-0.5 text-sm text-ink-soft">{rule}</p>{/if}
			</div>
		</header>

		{#if message}
			<p class="mt-4 text-sm leading-relaxed text-ink-soft">{message}</p>
		{/if}

		{#snippet numbers()}
			<table class="w-full text-sm tabular-nums">
				<thead class="sticky top-0 bg-surface-2 text-ink-soft">
					<tr>
						<th class="px-3 py-1.5 text-left font-semibold">{rowLabel}</th>
						{#each names as n, s (s)}
							<th class="max-w-16 truncate px-2 py-1.5 text-right font-semibold">{n}</th>
						{/each}
					</tr>
				</thead>
				<tbody>
					{#each breakdown as row, i (i)}
						<tr class="border-t border-line">
							<td class="px-3 py-1 whitespace-nowrap">
								{row.label}{row.note ? ` ${row.note}` : ''}
							</td>
							{#each row.points as p, s (s)}
								<td
									class="px-2 py-1 text-right {row.flagged?.includes(s)
										? 'font-semibold text-danger'
										: ''}"
								>
									{format(p)}
								</td>
							{/each}
						</tr>
					{/each}
				</tbody>
			</table>
		{/snippet}

		{#if details && trend && shown}
			<div class="mt-4 flex flex-col gap-3" in:fade={{ duration: 150 * motion }}>
				<button
					class="flex min-h-11 items-center gap-1.5 self-start text-sm font-semibold text-ink-soft hover:text-ink"
					onclick={() => (details = false)}
				>
					<Icon name="back" size={16} /> Back to the results
				</button>
				<div class="flex flex-wrap items-center gap-2">
					{#if views.length > 1 || trend.counts}
						<Segmented
							label="What to draw"
							options={[...views, ...(trend.counts ? [trend.counts] : [])].map((v, i) => ({
								value: i,
								label: v.short ?? v.title
							}))}
							bind:value={view}
						/>
					{/if}
				</div>
				{#if !counting}<ul class="flex flex-wrap gap-1.5" aria-label="Players on the chart">
						{#each series as s (s.seat)}
							{@const on = !hidden.includes(s.seat)}
							<li>
								<button
									class="who"
									class:off={!on}
									style="--c: var(--seat-{s.seat % 8})"
									aria-pressed={on}
									onclick={() => toggle(s.seat)}
								>
									<i aria-hidden="true"></i>{s.you ? 'You' : s.name}
								</button>
							</li>
						{/each}
					</ul>{/if}
				<section aria-labelledby="results-detail">
					<h3 id="results-detail" class="stamp mb-1">{(counting ?? shown).title}</h3>
					{#key view}
						{#if counting}<CountChart
								label={counting.title}
								labels={counting.labels}
								values={counting.values}
								expected={counting.expected}
							/>{:else}
							<TrendChart
								label={shown.title}
								labels={shown.labels ?? trend.labels}
								series={seen}
								format={shown.format ?? trend.format ?? format}
								height={300}
								duration={1200}
								explore
							/>{/if}
					{/key}
				</section>
				{#if breakdown.length}
					<section aria-labelledby="results-numbers">
						<h3 id="results-numbers" class="stamp mb-1">
							{breakdownLabel ?? `Every ${rowLabel.toLowerCase()}`}
						</h3>
						<div class="numbers max-h-72 overflow-auto">{@render numbers()}</div>
					</section>
				{/if}
			</div>
		{:else}
			<div class={trend ? 'mt-5 grid gap-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]' : 'mt-5'}>
				{#if standings.length}
					<ol class="flex flex-col gap-2" aria-label="Final standings">
						{#each standings as s, i (s.seat)}
							<li
								class="row"
								class:first={s.rank === 1}
								style="--c: var(--seat-{s.seat % 8})"
								in:fly={{ x: -16, duration: 300 * motion, delay: (250 + i * 110) * motion }}
							>
								<!-- how far the score reaches, in the seat's colour -->
								<span
									class="fill"
									style="width: {(Math.abs(s.score) / top) * 100 * progress.current}%"
									aria-hidden="true"
								></span>
								<span class="rank">{ORD[s.rank - 1] ?? s.rank}</span>
								<SeatChip
									name={s.name}
									seat={s.seat}
									portrait={s.portrait}
									size="sm"
									class="relative"
								/>
								<span class="relative min-w-0 flex-1 truncate font-semibold">
									{s.name}{#if s.you}<span class="font-medium text-ink-soft">&nbsp;(you)</span>{/if}
								</span>
								<span class="num relative text-lg">
									{format(Math.round(s.score * progress.current))}
								</span>
							</li>
						{/each}
					</ol>
				{/if}

				{#if trend && series.length}
					<section aria-labelledby="results-trend">
						<h3 id="results-trend" class="stamp mb-1">{trend.title}</h3>
						<TrendChart
							label={trend.title}
							labels={trend.labels}
							{series}
							format={trend.format ?? format}
						/>
					</section>
				{/if}
			</div>

			{#if trend}
				<button class="btn-secondary mt-3 gap-1.5 text-sm" onclick={() => (details = true)}>
					<Icon name="search" size={16} />
					Look closer at the game
				</button>
			{:else if breakdown.length}
				<button
					class="btn-secondary mt-3 gap-1.5 text-sm"
					aria-expanded={showBreakdown}
					onclick={() => (showBreakdown = !showBreakdown)}
				>
					<Icon name="list" size={16} />
					{showBreakdown ? 'Hide' : 'Show'}
					{breakdownLabel ?? `every ${rowLabel.toLowerCase()}`}
				</button>
				{#if showBreakdown}
					<div
						class="numbers mt-2 max-h-56 overflow-auto"
						transition:fade={{ duration: 150 * motion }}
					>
						{@render numbers()}
					</div>
				{/if}
			{/if}
		{/if}

		<div class="mt-6 flex flex-col gap-2 sm:flex-row-reverse">
			{#if again}
				<button class="btn-primary sm:flex-1" onclick={again.onclick}>{again.label}</button>
			{:else}
				<a href={home} class="btn-primary sm:flex-1">Back to the start</a>
			{/if}
			{#if look}
				<button class="btn-secondary sm:flex-1" onclick={look.onclick}>{look.label}</button>
			{/if}
			{#if again}
				<a href={home} class="btn-secondary sm:flex-1">Back to the start</a>
			{/if}
		</div>
	</div>
</div>

<style>
	/* a bottom sheet on a phone, a card on wider screens */
	.card {
		max-height: 94dvh;
		overflow-y: auto;
		border-bottom-left-radius: 0;
		border-bottom-right-radius: 0;
	}
	@media (min-width: 640px) {
		.card {
			border-radius: var(--ui-radius-panel);
		}
	}
	.medal {
		display: grid;
		width: 3.5rem;
		height: 3.5rem;
		flex: none;
		place-items: center;
		rotate: -4deg;
		border: var(--ui-w) solid var(--ui-line);
		border-radius: var(--ui-radius-lg);
		box-shadow: var(--ui-shadow);
	}
	.row {
		position: relative;
		display: flex;
		min-height: 3rem;
		align-items: center;
		gap: 0.7rem;
		overflow: hidden;
		border: 1px solid var(--line);
		border-radius: var(--ui-radius);
		background: var(--surface);
		padding: 0.45rem 0.75rem;
	}
	.row.first {
		border: var(--ui-w) solid var(--ui-line);
		box-shadow: var(--ui-shadow);
	}
	.fill {
		position: absolute;
		inset: 0 auto 0 0;
		background: color-mix(in srgb, var(--c) 18%, transparent);
		border-right: 3px solid var(--c);
	}
	.rank {
		position: relative;
		width: 2.1rem;
		font-family: var(--font-mono);
		font-size: 0.8rem;
		font-weight: 800;
		color: var(--ink-soft);
	}
	.first .rank {
		color: var(--ink);
	}
	.numbers {
		border: 1px solid var(--line);
		border-radius: var(--ui-radius);
	}
	/* a player's line on the details chart, shown or hidden */
	.who {
		display: flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.4rem;
		border: 1.5px solid var(--ui-line);
		border-radius: 999px;
		background: var(--surface);
		padding: 0 0.75rem;
		font-size: 0.85rem;
		font-weight: 650;
	}
	.who i {
		width: 0.7rem;
		height: 0.7rem;
		border-radius: 999px;
		background: var(--c);
	}
	.who.off {
		border-color: var(--line);
		color: var(--ink-soft);
		text-decoration: line-through;
	}
	.who.off i {
		background: transparent;
		box-shadow: inset 0 0 0 2px var(--c);
	}
	.confetti {
		pointer-events: none;
		position: absolute;
		inset: 0;
		z-index: 1;
		overflow: hidden;
	}
	.confetti i {
		position: absolute;
		top: -2rem;
		width: 0.5rem;
		height: 0.8rem;
		border: 1.5px solid var(--rule, var(--ink));
		animation: fall 2.6s cubic-bezier(0.25, 0.6, 0.5, 1) var(--delay) forwards;
	}
	.confetti i.wide {
		width: 0.9rem;
		height: 0.45rem;
	}
	@keyframes fall {
		to {
			translate: var(--drift) 110vh;
			rotate: var(--spin);
		}
	}
</style>
