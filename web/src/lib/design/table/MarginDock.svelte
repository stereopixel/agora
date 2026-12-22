<!--
	A choice in the making (a trade, an offer to answer), docked over the board's edge where the
	board has least to show: on a wide stage a column down its right margin, on a phone a card
	over its lower part (the table's camera frames what the choice touches above it). It goes in
	`Stage`'s `dock` slot, so the board never refits for it.

	It is see-through, all of it: its ground is the faintest wash and what sits on it (its head and
	foot, chips, buttons, the parts a table marks `.dock-solid`) is half-clear too, so the board
	shows through everywhere; every letter carries a halo of the paper (`text-halo`) so it still
	reads over the paint. Only the main answer (`btn-primary`, `btn-accent`) is solid. `See board`
	(hold it, or hold Space) fades it almost away until let go.

	What it touches is lit where it lives (`spotlight.svelte.ts`), never joined by lines.
	`queue` steps through several (‹ 1/2 ›).
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import Icon from '../Icon.svelte';

	interface Props {
		/** What it is, for screen readers ("Make an offer"). */
		label: string;
		/** Its heading row: what it is and to whom. */
		head: Snippet;
		children: Snippet;
		/** Pinned under the scrolling body: the line that sums it up, its buttons. */
		foot?: Snippet;
		/** A column down the right margin; otherwise a card over the board's lower part. */
		wide: boolean;
		onclose?: () => void;
		/** Several to step through: which one shows (from 0) of how many. */
		queue?: { at: number; of: number; onstep: (by: -1 | 1) => void } | null;
		/** Its height in pixels, for a camera to frame what it touches above it. */
		height?: number;
		tut?: string;
	}
	let {
		label,
		head,
		children,
		foot,
		wide,
		onclose,
		queue = null,
		height = $bindable(0),
		tut
	}: Props = $props();

	let peeking = $state(false);
	const typing = (t: EventTarget | null) =>
		t instanceof HTMLElement &&
		(t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
	function down(e: KeyboardEvent) {
		if (e.key !== ' ' || e.repeat || typing(e.target)) return;
		// Space on a focused button presses it; See board's own button peeks
		if (e.target instanceof HTMLButtonElement && !e.target.dataset.peek) return;
		e.preventDefault();
		peeking = true;
	}
	function up(e: KeyboardEvent) {
		if (e.key === ' ' && peeking) {
			e.preventDefault();
			peeking = false;
		}
	}
</script>

<svelte:window
	onkeydown={down}
	onkeyup={up}
	onpointerup={() => (peeking = false)}
	onpointercancel={() => (peeking = false)}
	onblur={() => (peeking = false)}
/>

<section
	class="margin-dock"
	class:wide
	class:peeking
	class:still={prefersReducedMotion.current}
	aria-label={label}
	data-tut={tut}
	bind:offsetHeight={height}
>
	<header class="dock-head">
		<div class="min-w-0 flex-1">{@render head()}</div>
		<button
			class="tool"
			data-peek="1"
			aria-label="See the board: hold"
			aria-pressed={peeking}
			onpointerdown={(e) => {
				e.preventDefault();
				peeking = true;
			}}
			onclick={(e) => e.preventDefault()}
		>
			<Icon name="eye" size={15} /> See board
		</button>
		{#if onclose}
			<button class="tool" aria-label="Close" onclick={onclose}>
				<Icon name="close" size={15} />
			</button>
		{/if}
	</header>
	{#if queue && queue.of > 1}
		<nav class="queue dock-solid" aria-label="Which one">
			<button
				class="step"
				aria-label="Previous"
				disabled={queue.at === 0}
				onclick={() => queue.onstep(-1)}
			>
				<Icon name="chevron" size={14} class="rotate-90" />
			</button>
			<span class="tabular-nums">{queue.at + 1}/{queue.of}</span>
			<button
				class="step"
				aria-label="Next"
				disabled={queue.at >= queue.of - 1}
				onclick={() => queue.onstep(1)}
			>
				<Icon name="chevron" size={14} class="-rotate-90" />
			</button>
		</nav>
	{/if}
	<div class="dock-body">{@render children()}</div>
	{#if foot}<footer class="dock-foot">{@render foot()}</footer>{/if}
</section>

<style>
	/* a zine frame round a window on the board: ruled in ink on its hard shadow, everything in it
	   half-clear (`--dock-fill`), its letters haloed */
	.margin-dock {
		--dock-fill: color-mix(in srgb, var(--surface) 62%, transparent);
		/* over paint a soft ink is too weak: everything in it reads in full ink */
		--ink-soft: var(--ink);
		--ink-faint: var(--ink);
		pointer-events: auto;
		position: absolute;
		inset: auto 0.5rem 0.5rem 0.5rem;
		display: flex;
		max-height: 78%;
		flex-direction: column;
		overflow: hidden;
		border-radius: var(--ui-radius-panel);
		border: var(--ui-w) solid var(--ui-panel-line);
		/* dark ink reads on the paint through a faint wash; light ink (dark mode) needs more under it */
		background: light-dark(
			color-mix(in srgb, var(--surface) 10%, transparent),
			color-mix(in srgb, var(--surface) 45%, transparent)
		);
		color: var(--ink);
		box-shadow: var(--ui-panel-shadow);
		transition: opacity 0.12s;
	}
	.margin-dock :global(*) {
		text-shadow:
			0 0 1px var(--surface),
			0 0 2px var(--surface),
			0 0 3px var(--surface),
			0 0 6px var(--surface);
	}
	/* the main answer is solid, and its letters need no halo */
	.margin-dock :global(:is(.btn-primary, .btn-accent)),
	.margin-dock :global(:is(.btn-primary, .btn-accent) *) {
		text-shadow: none;
	}
	.margin-dock :global(:is(.btn-secondary, .btn-ghost)) {
		background: var(--dock-fill);
	}
	/* on a phone it sits over the town's busy middle (the camera frames the trade above it): a
	   little more wash, so it reads */
	.margin-dock:not(.wide) {
		background: light-dark(
			color-mix(in srgb, var(--surface) 42%, transparent),
			color-mix(in srgb, var(--surface) 55%, transparent)
		);
	}
	.margin-dock.wide {
		inset: 0.5rem 0.5rem auto auto;
		width: clamp(16rem, 25%, 20rem);
		max-height: calc(100% - 1rem);
	}
	.margin-dock.peeking {
		opacity: 0.06;
		pointer-events: none;
	}
	.margin-dock.still {
		transition: none;
	}
	.dock-head {
		display: flex;
		align-items: center;
		gap: 0.25rem;
		border-bottom: var(--ui-w) solid var(--ui-panel-line);
		background: var(--dock-fill);
		padding: 0.15rem 0.15rem 0.15rem 0.65rem;
	}
	.dock-body {
		min-height: 0;
		flex: 1;
		overflow-y: auto;
		overscroll-behavior: contain;
		padding: 0.5rem 0.5rem;
	}
	.dock-foot {
		border-top: var(--ui-w) solid var(--ui-panel-line);
		background: var(--dock-fill);
		padding: 0.4rem 0.65rem;
	}
	/* what a table marks as sitting on the wash: half-clear, like the rest */
	.margin-dock :global(.dock-solid) {
		background: var(--dock-fill);
		color: var(--ink);
	}
	.tool {
		display: inline-flex;
		min-height: 2.75rem;
		min-width: 2.75rem;
		flex: none;
		align-items: center;
		justify-content: center;
		gap: 0.3rem;
		border-radius: var(--ui-radius);
		padding: 0 0.55rem;
		font-size: 0.78rem;
		font-weight: 700;
		color: var(--ink);
		touch-action: none;
	}
	.tool:hover {
		background: var(--dock-fill);
	}
	.queue {
		display: flex;
		justify-content: space-between;
		align-items: center;
		border-bottom: var(--ui-w) solid var(--ui-panel-line);
		font-family: var(--font-mono);
		font-size: 0.78rem;
		font-weight: 700;
	}
	.step {
		display: grid;
		width: 2.75rem;
		height: 2.75rem;
		place-items: center;
	}
	.step:disabled {
		opacity: 0.35;
	}
</style>
