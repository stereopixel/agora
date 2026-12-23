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
		/** Its height in pixels, for a camera to frame what it touches above it. */
		height?: number;
		tut?: string;
		/** What it is about on the board (a selector): on a wide table it goes to the other side of it. */
		beside?: string | null;
	}
	let {
		label,
		head,
		children,
		foot,
		wide,
		onclose,
		height = $bindable(0),
		tut,
		beside = null
	}: Props = $props();

	let el = $state<HTMLElement>();
	let left = $state(false);
	/** Whether what it is about lies under the right-hand panel. Measured, as each map is its own. */
	$effect(() => {
		const panel = el;
		if (!beside || !wide || !panel) return void (left = false);
		const place = () => {
			const about = document.querySelector(beside)?.getBoundingClientRect();
			const room = panel.offsetParent?.getBoundingClientRect();
			left = !!about && !!room && about.right > room.right - panel.offsetWidth - 24;
		};
		place();
		// again once a map just opened, or gliding to it, has come to rest
		const again = [80, 600].map((ms) => setTimeout(place, ms));
		return () => again.forEach(clearTimeout);
	});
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
	class:left
	bind:this={el}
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
		/* a table over dark ground (a sea) sets `--dock-wash` to a stronger one */
		background: var(
			--dock-wash,
			light-dark(
				color-mix(in srgb, var(--surface) 10%, transparent),
				color-mix(in srgb, var(--surface) 45%, transparent)
			)
		);
		color: var(--ink);
		box-shadow: var(--ui-panel-shadow);
		transition: opacity 0.12s;
	}
	/* loose letters over the paint carry a halo of the paper; anything on a solid ground (a label, a
	   pressed tab, a main button, a painted card) has none, as it smears them. `:where` keeps this
	   weaker than any part's own rule, whichever stylesheet loads last */
	:global(
		:where(.margin-dock)
			:where(
				*:not(
					:is(.spot-tag, .btn-primary, .btn-accent, .press, .game-card, [aria-pressed='true']),
					:is(.spot-tag, .btn-primary, .btn-accent, .press, .game-card, [aria-pressed='true']) *
				)
			)
	) {
		text-shadow:
			0 0 1px var(--surface),
			0 0 2px var(--surface),
			0 0 3px var(--surface),
			0 0 6px var(--surface);
	}
	.margin-dock :global(:is(.btn-secondary, .btn-ghost)) {
		background: var(--dock-fill);
	}
	/* on a phone it sits over the town's busy middle (the camera frames the trade above it): a
	   little more wash, so it reads */
	.margin-dock:not(.wide) {
		background: var(
			--dock-wash,
			light-dark(
				color-mix(in srgb, var(--surface) 42%, transparent),
				color-mix(in srgb, var(--surface) 55%, transparent)
			)
		);
	}
	.margin-dock.wide {
		inset: 0.5rem 0.5rem auto auto;
		width: clamp(18rem, 26%, 20rem);
		max-height: calc(100% - 1rem);
	}
	.margin-dock.wide.left {
		inset: auto auto 0.5rem 0.5rem;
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
</style>
