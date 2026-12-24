<!--
	The bar's controls while a story plays (`Director`, docs/motion.md): which step of how many, 2×
	and Skip. One fixed size, so the bar never moves as steps go by.
-->
<script lang="ts">
	import type { Director } from './director.svelte.js';

	interface Props {
		director: Director;
		/** What Skip lands on, said on the button: the results, or a move of yours. */
		over?: boolean;
		yours?: boolean;
		/** No room for more than "Skip" (a phone's bar). */
		brief?: boolean;
	}
	let { director, over = false, yours = false, brief = false }: Props = $props();
	const label = $derived(
		brief ? 'Skip' : over ? 'Show results' : yours ? 'Skip to your turn' : 'Skip'
	);
</script>

<div class="story">
	<span class="count" aria-live="off">{director.index + 1}/{director.total}</span>
	<button
		class="btn-ghost fast"
		aria-pressed={director.fast}
		aria-label="Play twice as fast"
		onclick={() => director.toggleFast()}
	>
		2×
	</button>
	<button class="btn-primary skip" data-tut="skip-beats" onclick={() => director.skip()}>
		<span class="full">{label}</span><span class="short">Skip</span>
	</button>
</div>

<style>
	.story {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}
	.count {
		min-width: 3.2rem;
		text-align: right;
		font: 700 0.8rem var(--font-mono);
		font-variant-numeric: tabular-nums;
		color: var(--ink-soft);
	}
	.fast {
		min-width: 2.75rem;
		min-height: 2.75rem;
		justify-content: center;
		padding: 0 0.5rem;
	}
	.fast[aria-pressed='true'] {
		background: var(--ink);
		color: var(--surface);
	}
	.skip {
		min-height: 2.75rem;
		min-width: 4.5rem;
		justify-content: center;
	}
	.short {
		display: none;
	}
	/* a phone held sideways: the bar is a narrow column */
	@media (max-height: 30rem) {
		.full {
			display: none;
		}
		.short {
			display: inline;
		}
	}
	/* a phone keeps the caption's room: the count goes (the bar still says each step) */
	@media (max-width: 30rem) {
		.count {
			display: none;
		}
		.story {
			gap: 0.375rem;
		}
	}
</style>
