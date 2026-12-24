<!--
	A line per player through the rounds of a game (money each year, points each hand), each in its
	seat's colour, all drawn in together like pens racing across the page when it appears; each
	round's point lands as the lines reach it, then the names at the ends. Under reduced motion it is simply there.
	`explore` makes it something to look into (the results' details): point at, tap or arrow through a
	round to read everyone's value there, drag across rounds to zoom in on them (the axis fitted to
	them), "Zoom out" to see all again. `fit` fits the axis to the lines instead of from zero.
-->
<script lang="ts" module>
	export interface TrendSeries {
		seat: number;
		name: string;
		/** One value per label. */
		values: number[];
		you?: boolean;
	}
</script>

<script lang="ts">
	import { prefersReducedMotion } from 'svelte/motion';
	import { niceRange, niceTicks, spacedLabels, spreadLabels } from './trend.js';

	interface Props {
		/** What it shows, for screen readers ("Money at the end of each year"). */
		label: string;
		/** The rounds along the bottom ("Start", "1", "2"…). */
		labels: string[];
		series: TrendSeries[];
		/** How an axis value reads ("250k"). */
		format?: (n: number) => string;
		/** How long the pen takes across, in ms. */
		duration?: number;
		/** Its height in px; 190 narrow, 230 wide by default. */
		height?: number;
		/** The axis fitted to the lines (zoomed in), not from zero. */
		fit?: boolean;
		/** Point at, tap or arrow through a round to read everyone's value there. */
		explore?: boolean;
	}
	let {
		label,
		labels,
		series,
		format = String,
		duration = 1800,
		height,
		fit = false,
		explore = false
	}: Props = $props();

	let w = $state(0);
	/** The rounds zoomed in on (`explore`), or all of them. */
	let span = $state<[number, number] | null>(null);
	const from = $derived(span?.[0] ?? 0);
	const L = $derived(span ? labels.slice(span[0], span[1] + 1) : labels);
	const lines = $derived(
		span ? series.map((s) => ({ ...s, values: s.values.slice(span![0], span![1] + 1) })) : series
	);
	const h = $derived(height ?? (w < 420 ? 190 : 230));
	const pad = $derived({ l: 46, r: w < 420 ? 64 : 84, t: 12, b: 26 });
	const all = $derived(lines.flatMap((s) => s.values));
	const ticks = $derived(
		(fit || span) && all.length
			? niceRange(Math.min(...all), Math.max(...all))
			: niceTicks(Math.max(0, ...all))
	);
	const written = $derived(new Set(spacedLabels(L.length, w - pad.l - pad.r, 24)));
	/** Too many rounds for a dot at each: the line alone, with its end. */
	const dotted = $derived((w - pad.l - pad.r) / Math.max(1, L.length - 1) >= 14);
	const lo = $derived(ticks[0] ?? 0);
	const top = $derived(ticks.at(-1) || 1);
	const x = (i: number) => pad.l + (L.length > 1 ? (i / (L.length - 1)) * (w - pad.l - pad.r) : 0);
	const y = (v: number) => pad.t + (1 - (v - lo) / (top - lo || 1)) * (h - pad.t - pad.b);
	const path = (vs: number[]) =>
		vs.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('');
	/** Yours drawn last, over the others. */
	const order = $derived([...lines].sort((a, b) => Number(!!a.you) - Number(!!b.you)));
	const ends = $derived(
		spreadLabels(
			order.map((s) => y(s.values.at(-1) ?? 0)),
			15,
			pad.t + 4,
			h - pad.b
		)
	);
	const still = $derived(prefersReducedMotion.current);
	/** Every line is drawn at once, at one pace: a race, so who leads at each round is true. */
	const STAGGER = 0;
	const short = (name: string) => {
		const n = name.replace(/^The /, '');
		return n.length > 9 ? `${n.slice(0, 8)}…` : n;
	};

	/** The round being read (`explore`), or none. */
	let at = $state<number | null>(null);
	const last = $derived(Math.max(0, L.length - 1));
	function round(e: PointerEvent) {
		const box = (e.currentTarget as SVGElement).getBoundingClientRect();
		const f = (e.clientX - box.left - pad.l) / Math.max(1, w - pad.l - pad.r);
		return Math.min(last, Math.max(0, Math.round(f * last)));
	}
	/** A drag across rounds (`explore`): let go and the chart zooms in on them. */
	let drag = $state<{ a: number; b: number } | null>(null);
	function down(e: PointerEvent) {
		at = round(e);
		drag = { a: at, b: at };
		(e.currentTarget as SVGElement).setPointerCapture?.(e.pointerId);
	}
	function move(e: PointerEvent) {
		at = round(e);
		if (drag) drag.b = at;
	}
	function up() {
		if (drag && Math.abs(drag.a - drag.b) >= 1) {
			span = [from + Math.min(drag.a, drag.b), from + Math.max(drag.a, drag.b)];
			at = null;
		}
		drag = null;
	}
	function key(e: KeyboardEvent) {
		const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
		if (!step) return;
		e.preventDefault();
		at = Math.min(last, Math.max(0, (at ?? (step > 0 ? -1 : last + 1)) + step));
	}
	/** Everyone's value at the round being read, highest first. */
	const reading = $derived(
		at === null
			? []
			: [...lines].map((s) => ({ ...s, v: s.values[at!] ?? 0 })).sort((a, b) => b.v - a.v)
	);
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions (arrow keys read the rounds) -->
<figure
	class="trend"
	class:still
	class:explore
	style="--draw: {duration}ms; min-height: {h + (explore ? 44 : 0)}px"
	bind:clientWidth={w}
	tabindex={explore ? 0 : undefined}
	aria-label={explore ? `${label}: arrow keys read each round` : undefined}
	onkeydown={explore ? key : undefined}
	onblur={() => (at = null)}
>
	{#if explore}
		<!-- always one line tall, zoomed or not, so zooming moves nothing -->
		<p class="zoombar">
			{#if span}
				<span>Zoomed in: {labels[span[0]]} to {labels[span[1]]}</span>
				<button class="btn-ghost zoom-out" onclick={() => (span = null)}>Zoom out</button>
			{:else}
				<span>Drag to zoom in · tap to read</span>
			{/if}
		</p>
	{/if}
	{#if w}
		<svg
			width={w}
			height={h}
			role="img"
			aria-label={label}
			onpointermove={explore ? move : undefined}
			onpointerdown={explore ? down : undefined}
			onpointerup={explore ? up : undefined}
			onpointercancel={() => (drag = null)}
			onpointerleave={explore
				? (e) => e.pointerType === 'mouse' && !drag && (at = null)
				: undefined}
		>
			{#each ticks as t (t)}
				<line
					class="rule-line"
					class:base={t === 0}
					x1={pad.l}
					x2={w - pad.r}
					y1={y(t)}
					y2={y(t)}
				/>
				<text class="tick" x={pad.l - 8} y={y(t)}>{format(t)}</text>
			{/each}
			{#each L as l, i (i)}
				{#if written.has(i)}<text class="round" x={x(i)} y={h - 8}>{l}</text>{/if}
			{/each}
			{#if drag && drag.a !== drag.b}
				{@const a = x(Math.min(drag.a, drag.b))}
				<rect
					class="pick"
					x={a}
					y={pad.t}
					width={x(Math.max(drag.a, drag.b)) - a}
					height={h - pad.t - pad.b}
				/>
			{/if}
			{#if at !== null}
				<line class="guide" x1={x(at)} x2={x(at)} y1={pad.t} y2={h - pad.b} />
			{/if}
			{#each order as s, k (s.seat)}
				{@const d = path(s.values)}
				<g style="--c: var(--seat-{s.seat % 8}); --d: {k * STAGGER}ms">
					<path class="halo line" {d} pathLength="1" />
					<path class="line ink" class:you={s.you} {d} pathLength="1" />
					{#each s.values as v, i (i)}
						{#if dotted || i === s.values.length - 1}<circle
								class="dot"
								class:end={i === s.values.length - 1}
								cx={x(i)}
								cy={y(v)}
								r={i === s.values.length - 1 ? 5 : 3}
								style="--at: {(i / Math.max(1, s.values.length - 1)) * duration}ms"
							>
								<title>{s.name}, {L[i]}: {format(v)}</title>
							</circle>{/if}
					{/each}
					<text class="name" class:you={s.you} x={w - pad.r + 10} y={ends[k]}>
						{s.you ? 'You' : short(s.name)}
					</text>
					{#if at !== null}<circle class="mark" cx={x(at)} cy={y(s.values[at] ?? 0)} r="6" />{/if}
				</g>
			{/each}
		</svg>
		{#if at !== null}
			{@const left = x(at) < w / 2}
			<div
				class="reading"
				style={left ? `left: ${x(at) + 12}px` : `right: ${w - x(at) + 12}px`}
				aria-live="polite"
			>
				<p class="when">{L[at]}</p>
				{#each reading as r (r.seat)}
					<p class="who" style="--c: var(--seat-{r.seat % 8})">
						<i></i><span>{r.you ? 'You' : r.name}</span><b class="num">{format(r.v)}</b>
					</p>
				{/each}
			</div>
		{/if}
	{/if}
</figure>

<style>
	.trend {
		position: relative;
		width: 100%;
		margin: 0;
	}
	.explore svg {
		cursor: crosshair;
		touch-action: pan-y;
	}
	.explore:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 4px;
		border-radius: 0.25rem;
	}
	.zoombar {
		display: flex;
		min-height: 2.75rem;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		font-size: 0.78rem;
		color: var(--ink-soft);
	}
	.zoom-out {
		min-height: 2.75rem;
		padding: 0 0.75rem;
		font-size: 0.85rem;
	}
	.pick {
		fill: color-mix(in srgb, var(--accent) 16%, transparent);
		stroke: var(--accent);
		stroke-width: 1.5;
	}
	.explore svg {
		user-select: none;
	}
	.guide {
		stroke: var(--rule, var(--ink));
		stroke-width: 1.5;
		stroke-dasharray: 3 3;
	}
	.mark {
		fill: var(--surface);
		stroke: var(--c);
		stroke-width: 3;
	}
	/* everyone's value at the round being read, beside the guide */
	.reading {
		pointer-events: none;
		position: absolute;
		top: 0.25rem;
		z-index: 1;
		min-width: 9rem;
		border: var(--ui-w, 2px) solid var(--ui-line, var(--ink));
		border-radius: var(--ui-radius, 0.5rem);
		background: var(--surface);
		box-shadow: var(--ui-shadow, none);
		padding: 0.4rem 0.55rem;
		font-size: 0.78rem;
	}
	.when {
		margin-bottom: 0.2rem;
		font-family: var(--font-mono);
		font-size: 0.66rem;
		font-weight: 800;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		color: var(--ink-soft);
	}
	/* under the zoom line, never over it */
	.explore .reading {
		top: 3rem;
	}
	.who {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		line-height: 1.5;
	}
	.who i {
		width: 0.6rem;
		height: 0.6rem;
		flex: none;
		border-radius: 999px;
		background: var(--c);
	}
	.who span {
		flex: 1;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.who b {
		font-weight: 800;
	}
	svg {
		display: block;
		overflow: visible;
	}
	.rule-line {
		stroke: var(--line);
		stroke-width: 1;
		stroke-dasharray: 2 4;
	}
	.rule-line.base {
		stroke: var(--rule, var(--ink));
		stroke-width: 2;
		stroke-dasharray: none;
	}
	.tick,
	.round {
		fill: var(--ink-soft);
		font-family: var(--font-mono);
		font-size: 0.68rem;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}
	.tick {
		text-anchor: end;
		dominant-baseline: central;
	}
	.round {
		text-anchor: middle;
	}
	.line {
		fill: none;
		stroke-linecap: round;
		stroke-linejoin: round;
		stroke-dasharray: 1;
		stroke-dashoffset: 1;
		animation: draw var(--draw) linear var(--d) forwards;
	}
	.halo {
		stroke: var(--surface);
		stroke-width: 7;
	}
	.ink {
		stroke: var(--c);
		stroke-width: 2.5;
	}
	.ink.you {
		stroke-width: 4;
	}
	.dot {
		fill: var(--c);
		stroke: var(--surface);
		stroke-width: 1.5;
		transform-box: fill-box;
		transform-origin: center;
		animation: land 0.28s ease-out calc(var(--d) + var(--at)) backwards;
	}
	.dot.end {
		stroke: var(--rule, var(--ink));
		stroke-width: 2;
	}
	.name {
		fill: var(--ink);
		font-size: 0.75rem;
		font-weight: 650;
		dominant-baseline: central;
		animation: land 0.3s ease-out calc(var(--d) + var(--draw)) backwards;
	}
	.name.you {
		font-weight: 800;
	}
	@keyframes draw {
		to {
			stroke-dashoffset: 0;
		}
	}
	@keyframes land {
		from {
			opacity: 0;
			scale: 0.3;
		}
	}
	.still .line {
		stroke-dashoffset: 0;
		animation: none;
	}
	.still .dot,
	.still .name {
		animation: none;
	}
</style>
