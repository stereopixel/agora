<!--
	The day card that floats over the wasteland: one numbered cell per space from dawn (0) to night (53), the Sleepers' zone from
	22 shaded with its lit spaces marked, every seat's disc standing on its space (discs sharing
	one fan upward, the seat to act nearest the strip and ringed), and the Sleepers' marker as a
	tall violet cell. One fixed-height row; on a phone it scrolls sideways and keeps the seat to act
	in view. The layout is `trackmodel.ts`.
-->
<script lang="ts">
	import type { PublicView } from '#lib/engine/dustreach.js';
	import SeatMark from '#lib/design/SeatMark.svelte';
	import Tip from '#lib/design/Tip.svelte';
	import { RULES } from './data.js';
	import { cells, discs } from './trackmodel.js';

	interface Props {
		pub: PublicView;
		name: (seat: number) => string;
		me: number;
	}
	let { pub, name, me }: Props = $props();

	const CELLS = cells(RULES);
	const n = CELLS.length;
	const DISC = 24;
	const STEP = 13;
	const ds = $derived(discs(pub, RULES));
	const toAct = $derived(pub.turn);
	/** Cell colour: day, then dusk, then night. */
	const tone = (t: number) =>
		t < 0.5
			? `color-mix(in srgb, var(--dr-day) ${Math.round((1 - t * 2) * 100)}%, var(--dr-dusk))`
			: `color-mix(in srgb, var(--dr-dusk) ${Math.round((1 - (t - 0.5) * 2) * 100)}%, var(--dr-night))`;

	let scroller = $state<HTMLDivElement | undefined>();
	// keep the seat to act in view when the strip scrolls (phones)
	$effect(() => {
		const el = scroller;
		const seat = toAct;
		if (!el || seat === null || el.scrollWidth <= el.clientWidth) return;
		const cell = Math.min(pub.pos[seat], RULES.trackEnd);
		const x = ((cell + 0.5) / n) * el.scrollWidth - el.clientWidth / 2;
		el.scrollTo({ left: Math.max(0, x), behavior: 'auto' });
	});
</script>

<div class="day" aria-label="Time track">
	<div class="flex items-center justify-between gap-3 pb-1 text-sm text-ink-soft sm:text-base">
		<span class="flex min-w-0 items-center gap-1.5 truncate">
			{#if toAct !== null}
				<SeatMark seat={toAct} size={15} />
				<span class="truncate font-bold text-ink">
					{toAct === me ? 'You act' : `${name(toAct)} acts`}
				</span>
				<span>
					on day {Math.min(pub.pos[toAct], RULES.trackEnd)} of {RULES.trackEnd}
				</span>
			{:else}
				<span class="font-bold text-ink">Night has fallen</span>
			{/if}
		</span>
		<Tip
			text="Past day {RULES.sleeperStart} the Sleepers stir. Every second day from 24 is lit: reaching it wakes something (a Revelation)."
		>
			<span class="flex items-center gap-1.5 tabular-nums">
				<span class="lit" aria-hidden="true"></span>
				<span class="font-bold text-ink">
					Sleepers {pub.sleepers}
				</span>
			</span>
		</Tip>
	</div>
	<div bind:this={scroller} class="swipe overflow-x-auto overflow-y-hidden" data-track>
		<div
			class="track relative"
			style="--min: {n * 22}px"
			role="img"
			aria-label="Time, day {Math.min(
				pub.pos[toAct ?? me] ?? 0,
				RULES.trackEnd
			)} of {RULES.trackEnd}"
		>
			<div class="discs" style="height: {DISC + STEP * (Math.max(pub.pos.length, 1) - 1) + 4}px">
				{#each ds as d (d.seat)}
					<span
						class="disc"
						class:active={d.active}
						style="left: {((d.cell + 0.5) / n) * 100}%; bottom: {d.level *
							STEP}px; width: {DISC}px; height: {DISC}px; z-index: {10 - d.level}"
						title="{name(d.seat)}, day {d.cell}"
					>
						<SeatMark seat={d.seat} size={DISC - 6} />
					</span>
				{/each}
			</div>
			<div class="cells" style="grid-template-columns: repeat({n}, minmax(0, 1fr))">
				{#each CELLS as c (c.i)}
					<span
						class="cell"
						class:zone={c.zone}
						class:sleepers={c.i === pub.old}
						style="background: {c.i === pub.old ? 'var(--dr-sleeper)' : tone(c.t)}; color: {c.t >
							0.55 || c.i === pub.old
							? 'white'
							: 'black'}"
					>
						{#if c.i === pub.old}<span class="skull" aria-label="The Sleepers, day {pub.old}">
								☠
							</span>{:else if c.label}<span class="num">{c.i}</span>{/if}
						{#if c.lit && c.i !== pub.old}<span class="ember" aria-hidden="true"></span>{/if}
					</span>
				{/each}
			</div>
		</div>
	</div>
</div>

<style>
	.day {
		border-radius: 0.9rem;
		background: var(--surface);
		padding: 0.55rem 0.8rem 0.7rem;
		color: var(--ink);
		box-shadow: var(--shadow-float);
	}
	@media (max-width: 639px) {
		.track {
			min-width: var(--min);
		}
	}
	.discs {
		position: relative;
	}
	.disc {
		position: absolute;
		display: grid;
		place-items: center;
		transform: translateX(-50%);
		border-radius: 999px;
		background: var(--surface);
		box-shadow: 0 1px 3px rgb(0 0 0 / 0.45);
		transition:
			left 0.35s ease,
			bottom 0.2s ease;
	}
	.disc.active {
		box-shadow:
			0 0 0 2px var(--accent),
			0 1px 4px rgb(0 0 0 / 0.5);
	}
	.cells {
		display: grid;
		height: 32px;
		overflow: hidden;
		border-radius: 8px;
		box-shadow: 0 0 0 1px rgb(0 0 0 / 0.3);
	}
	.cell {
		position: relative;
		display: grid;
		place-items: center;
		border-left: 1px solid rgb(0 0 0 / 0.12);
	}
	.cell.zone:not(.sleepers) {
		background-image: repeating-linear-gradient(
			135deg,
			rgb(107 63 160 / 0.28) 0 2px,
			transparent 2px 5px
		);
		background-blend-mode: multiply;
	}
	/* a day's number may be wider than its cell: it sits over its neighbours */
	.cell:has(.num) {
		z-index: 2;
	}
	.cell:first-child .num {
		transform: translateX(3px);
	}
	.cell:last-child .num {
		transform: translateX(-4px);
	}
	.cell.sleepers {
		z-index: 1;
		box-shadow: 0 0 0 2px white inset;
	}
	.num {
		padding: 0 2px;
		border-radius: 3px;
		background: var(--surface);
		color: var(--ink);
		font-size: 11px;
		font-weight: 700;
		line-height: 1.25;
		font-variant-numeric: tabular-nums;
	}
	.skull {
		font-size: 14px;
		line-height: 1;
	}
	.ember {
		position: absolute;
		bottom: 2px;
		left: 50%;
		width: 4px;
		height: 4px;
		transform: translateX(-50%);
		border-radius: 999px;
		background: var(--dr-ember);
		box-shadow: 0 0 4px var(--dr-ember);
	}
	.lit {
		display: inline-block;
		width: 6px;
		height: 6px;
		border-radius: 999px;
		background: var(--dr-ember);
		box-shadow: 0 0 4px var(--dr-ember);
	}
	@media (prefers-reduced-motion: reduce) {
		.disc {
			transition: none;
		}
	}
</style>
