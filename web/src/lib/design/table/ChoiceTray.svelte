<!--
	Floating contextual choice card: sits over the board's foot (`Stage.tray`) and never
	resizes it. For a choice of three or more that would crowd the bar.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { fly } from 'svelte/transition';
	import { prefersReducedMotion } from 'svelte/motion';

	interface Props {
		/** The choice controls or picker body. */
		children: Snippet;
		class?: string;
	}
	let { children, class: klass = '' }: Props = $props();

	const motion = $derived(prefersReducedMotion.current ? 0 : 1);
</script>

<div
	class="tray plate {klass}"
	role="region"
	aria-label="Choices"
	transition:fly={{ y: 10, duration: 160 * motion }}
>
	<div class="body">
		{@render children()}
	</div>
</div>

<style>
	.tray {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		width: 100%;
		max-height: min(22rem, 45vh);
		overflow-y: auto;
		overscroll-behavior: contain;
		padding: 0.65rem 0.85rem;
		border-color: color-mix(
			in srgb,
			var(--on-plate-hot, var(--accent)) 45%,
			var(--plate-line, var(--line))
		);
		box-shadow:
			0 12px 32px rgb(0 0 0 / 0.5),
			0 2px 8px rgb(0 0 0 / 0.35);
	}

	.body {
		display: flex;
		flex-direction: column;
		gap: 0.45rem;
	}
	/* Uniform equal-width, centered choice buttons inside any tray */
	.body :global(.choice-grid) {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 8.5rem), 1fr));
		gap: 0.5rem;
		width: 100%;
	}
	.body :global(.choice-grid.wide) {
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr));
	}
	.body :global(.choice-grid > *) {
		width: 100%;
		height: 100%;
		min-height: 2.75rem;
		justify-content: center;
		text-align: center;
	}
</style>
