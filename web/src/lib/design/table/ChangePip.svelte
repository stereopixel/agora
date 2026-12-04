<!--
	A count just changed: "+2" or "−1" popping in the corner of the thing that holds it (its parent must
	be `position: relative`), for a moment, then fading. It sits where the count's own pip does, so the
	change shows on the number and covers neither it nor the glyph. Keyed by `change.key`, so a new change
	restarts it; `delay` and `hold` (ms) stagger it and keep it up. Decoration: the log says what happened.
-->
<script lang="ts" module>
	/** A change to show: by `n`, restarted by `key`, after `delay` ms, for `hold` ms. */
	export interface Change {
		n: number;
		/** Shown instead of the number ("1.2k"). */
		text?: string;
		key: number;
		delay: number;
		hold: number;
	}
</script>

<script lang="ts">
	interface Props {
		change: Change | null | undefined;
		/** For a small tile. */
		sm?: boolean;
		/** In flow, in place of what it changes (see `Swap`), not in the parent's corner. */
		inline?: boolean;
		/** The colour of the ring around it (default: the surface). */
		ring?: string;
	}
	let { change, sm = false, inline = false, ring = 'var(--surface)' }: Props = $props();
</script>

{#if change?.n}
	{#key change.key}
		<span
			class="change"
			class:sm
			class:inline
			class:loss={change.n < 0}
			style="--delay: {change.delay}ms; --hold: {change.hold}ms; --ring: {ring}"
			aria-hidden="true"
		>
			{change.n > 0 ? '+' : '−'}{change.text ?? Math.abs(change.n)}
		</span>
	{/key}
{/if}

<style>
	.change {
		position: absolute;
		/* above the next tile in a tight row */
		z-index: 1;
		right: -0.35rem;
		bottom: -0.35rem;
		display: grid;
		min-width: 1.25rem;
		height: 1.25rem;
		place-items: center;
		border-radius: 999px;
		background: var(--accent);
		box-shadow: 0 0 0 1.5px var(--ring);
		padding: 0 0.3rem;
		color: var(--accent-ink);
		font-size: 0.75rem;
		font-weight: 750;
		font-variant-numeric: tabular-nums;
		pointer-events: none;
		animation: change var(--hold) ease-out var(--delay) both;
	}
	.change.sm {
		right: -0.3rem;
		bottom: -0.3rem;
		min-width: 1rem;
		height: 1rem;
		font-size: 0.65rem;
	}
	/* in flow: the pill takes the place of what changed (a grid cell shared with it) */
	.change.inline {
		position: static;
		grid-area: 1 / 1;
		min-width: 0;
		height: 1.1em;
		align-self: center;
		justify-self: start;
		box-shadow: none;
		padding: 0 0.35em;
		font-size: 0.85em;
		line-height: 1;
	}
	.change.loss {
		background: var(--danger);
		color: var(--danger-ink);
	}
	@keyframes change {
		0% {
			opacity: 0;
			transform: scale(0.6);
		}
		5% {
			opacity: 1;
			transform: scale(1.2);
		}
		10% {
			transform: none;
		}
		90% {
			opacity: 1;
		}
		100% {
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.change {
			animation: none;
		}
	}
</style>
