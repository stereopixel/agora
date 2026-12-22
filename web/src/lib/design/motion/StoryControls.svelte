<!--
	The bar's controls while a story plays (`Director`, docs/motion.md): which step of how many, 2×
	and Skip. One fixed size, so the bar never moves as steps go by.
-->
<script lang="ts">
	import type { Director } from './director.svelte.js';

	let {
		director,
		skipLabel = 'Skip',
		tut
	}: { director: Director; skipLabel?: string; tut?: string } = $props();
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
	<button class="btn-primary skip" data-tut={tut} onclick={() => director.skip()}>
		{skipLabel}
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
