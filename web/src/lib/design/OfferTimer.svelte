<!-- How long an open offer has left, in the card's top-right corner: the seconds inside a ring that empties as they run out. It turns amber for the last ten. The card must be `position: relative`, and its top row needs about 2rem of right padding. -->
<script lang="ts">
	import { onMount } from 'svelte';
	import { OFFER_TTL_MS, offerSeen } from '#lib/engine/trade.js';

	interface Props {
		/** The offer's id. */
		id: number;
		/** In a row rather than the card's corner: the seconds in a small pill ("43s"). */
		pill?: boolean;
	}
	let { id, pill = false }: Props = $props();

	const R = 11;
	const CIRC = 2 * Math.PI * R;
	let left = $state(OFFER_TTL_MS);

	onMount(() => {
		const seen = offerSeen.get(id) ?? Date.now();
		offerSeen.set(id, seen);
		const tick = () => (left = Math.max(0, seen + OFFER_TTL_MS - Date.now()));
		tick();
		const t = setInterval(tick, 1000);
		return () => clearInterval(t);
	});

	const secs = $derived(Math.ceil(left / 1000));
	// The ring runs one second ahead of the number, so its 1s transition lands as the number changes.
	const fraction = $derived(Math.max(0, left - 1000) / OFFER_TTL_MS);
</script>

{#if pill}
	<span class="pill" class:low={secs <= 10} aria-hidden="true">{secs}s</span>
{:else}
	<span class="timer" class:low={secs <= 10} aria-hidden="true">
		<svg viewBox="0 0 26 26" width="26" height="26">
			<circle class="track" cx="13" cy="13" r={R} />
			<circle
				class="dial"
				cx="13"
				cy="13"
				r={R}
				stroke-dasharray={CIRC}
				stroke-dashoffset={CIRC * (1 - fraction)}
				transform="rotate(-90 13 13)"
			/>
		</svg>
		<span class="n">{secs}</span>
	</span>
{/if}

<style>
	.pill {
		display: inline-flex;
		flex: none;
		align-items: center;
		border-radius: 999px;
		border: 1px solid var(--line-strong);
		background: var(--dock-fill, var(--surface-2));
		padding: 0.05rem 0.4rem;
		font-family: var(--font-mono);
		font-size: 0.7rem;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		color: var(--ink);
	}
	.pill.low {
		border-color: var(--warn);
		color: var(--warn);
	}
	.timer {
		position: absolute;
		top: 0.5rem;
		right: 0.5rem;
		width: 26px;
		height: 26px;
		color: var(--ink-soft);
		pointer-events: none;
	}
	.timer.low {
		color: var(--warn);
	}
	svg {
		display: block;
	}
	circle {
		fill: none;
		stroke-width: 2.5;
	}
	.track {
		stroke: var(--line);
	}
	.dial {
		stroke: currentColor;
		stroke-linecap: round;
	}
	.n {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		font-size: 0.6875rem;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		line-height: 1;
	}
	@media (prefers-reduced-motion: no-preference) {
		.dial {
			transition: stroke-dashoffset 1s linear;
		}
	}
</style>
