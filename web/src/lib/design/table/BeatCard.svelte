<!--
	A beat's card over the middle of the board (the dice, the fleet landing, a year's income): the
	frame every "what just happened" overlay shares. Inside the board's box with
	`pointer-events: none`, so the board never moves and stays playable; decoration
	(`aria-hidden`): the log says it in words. It fades in, stays `ms`, and fades out; under reduced
	motion it simply shows until the beat ends (the game unmounts it), and `children` gets `still`
	to show its own final state at once.

	Re-key it (`{#key beat.id}`) so each beat plays from the start.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { MediaQuery } from 'svelte/reactivity';

	interface Props {
		/** How long it shows, fade out included, in ms. */
		ms: number;
		/** The card's width (CSS); by default as wide as its contents. */
		width?: string;
		/** Above other overlays of the board. */
		z?: number;
		children: Snippet<[still: boolean]>;
	}
	let { ms, width, z = 20, children }: Props = $props();
	const still = new MediaQuery('(prefers-reduced-motion: reduce)');
</script>

<div class="overlay" style:z-index={z} aria-hidden="true">
	<div
		class="beat-card"
		class:still={still.current}
		style:width
		style:--out="{Math.max(0, ms - 320)}ms"
	>
		{@render children(still.current)}
	</div>
</div>

<style>
	.overlay {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		padding: 0.75rem;
		pointer-events: none;
	}
	.beat-card {
		display: flex;
		max-width: 100%;
		flex-direction: column;
		align-items: center;
		gap: 0.5rem;
		border: 1px solid var(--line);
		border-radius: 1.25rem;
		background: color-mix(in oklab, var(--surface) 92%, transparent);
		/* the board around it may paint its own text colour (`table-surface`) */
		color: var(--ink);
		padding: 0.75rem 1.15rem 0.7rem;
		box-shadow: var(--shadow-float);
		backdrop-filter: blur(4px);
		animation:
			enter 0.22s ease-out both,
			leave 0.3s ease-in var(--out) forwards;
	}
	.beat-card.still {
		animation: none;
	}
	@keyframes enter {
		0% {
			opacity: 0;
			transform: scale(0.9);
		}
	}
	@keyframes leave {
		100% {
			opacity: 0;
			transform: translateY(-0.5rem);
		}
	}
</style>
