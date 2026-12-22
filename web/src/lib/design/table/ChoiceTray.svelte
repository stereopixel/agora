<!--
	Floating contextual choice card: sits above `TurnBar` inside `Stage.tray` (or a mat's `float`)
	without affecting stage height, board sizing, or sidebar scrollbars. Use for any multi-option
	picker (3+ choices) or structured decision that would overcrowd `TurnBar`.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { fly } from 'svelte/transition';
	import { prefersReducedMotion } from 'svelte/motion';
	import Icon from '../Icon.svelte';

	interface Props {
		/** Optional heading for the choice group (e.g. "Add to the Edict", "Medic Rush"). */
		title?: string;
		/** Optional short instruction line under the heading. */
		hint?: string;
		/** Optional cancel/dismiss handler; renders a crisp × button in the header. */
		oncancel?: () => void;
		/** Accessible label for the cancel button. */
		cancelLabel?: string;
		/** The choice controls or picker body. */
		children: Snippet;
		class?: string;
	}
	let {
		title,
		hint,
		oncancel,
		cancelLabel = 'Cancel',
		children,
		class: klass = ''
	}: Props = $props();

	const motion = $derived(prefersReducedMotion.current ? 0 : 1);
</script>

<div
	class="tray plate {klass}"
	role="region"
	aria-label={title ?? 'Choices'}
	transition:fly={{ y: 10, duration: 160 * motion }}
>
	{#if title || oncancel}
		<div class="head">
			<div class="words">
				{#if title}<p class="title">{title}</p>{/if}
				{#if hint}<p class="hint">{hint}</p>{/if}
			</div>
			{#if oncancel}
				<button type="button" class="close" aria-label={cancelLabel} onclick={oncancel}>
					<Icon name="close" size={16} />
				</button>
			{/if}
		</div>
	{/if}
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
	.head {
		display: flex;
		align-items: flex-start;
		gap: 0.5rem;
	}
	.words {
		min-width: 0;
		flex: 1;
	}
	.title {
		margin: 0;
		font-family: var(--font-table);
		font-size: 0.95rem;
		font-weight: 700;
		line-height: 1.25;
		color: var(--on-plate, var(--ink));
	}
	.hint {
		margin: 0.1rem 0 0;
		font-size: 0.8rem;
		line-height: 1.3;
		color: var(--on-plate-soft, var(--ink-soft));
	}
	.close {
		display: grid;
		place-items: center;
		flex: none;
		width: 2rem;
		height: 2rem;
		margin: -0.2rem -0.2rem 0 0;
		border-radius: 0.5rem;
		border: 1px solid var(--plate-line, var(--line));
		background: var(--plate-sunk, var(--surface-2));
		color: var(--on-plate-soft, var(--ink-soft));
		cursor: pointer;
	}
	.close:hover {
		border-color: var(--on-plate-hot, var(--accent));
		color: var(--on-plate, var(--ink));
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
