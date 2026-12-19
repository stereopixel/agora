<!--
	The prompt's one button (Roll, End turn, Done): a solid accent button in a 44px tap area (the
	only solid accent in the `Prompt` card); `quiet` is a plain one beside it (Back, Cancel). In a
	`big` prompt it is larger, and pulses along with a prompt that calls for you.
-->
<script lang="ts">
	interface Props {
		label: string;
		onclick: () => void;
		disabled?: boolean;
		/** A quieter button beside the main one (Back, Ship instead). */
		quiet?: boolean;
		/** Optional `data-tut` anchor for interactive tutorials. */
		tut?: string;
	}
	let { label, onclick, disabled = false, quiet = false, tut }: Props = $props();
</script>

<button class="press flex h-11 items-center" class:calm={quiet} data-tut={tut} {disabled} {onclick}>
	<span class="face" class:quiet>{label}</span>
</button>

<style>
	.face {
		display: flex;
		width: 100%;
		height: 2.5rem;
		align-items: center;
		justify-content: center;
		border-radius: 0.75rem;
		background: var(--accent);
		padding: 0 1.1rem;
		color: var(--accent-ink);
		font-size: 0.9rem;
		font-weight: 650;
		white-space: nowrap;
		box-shadow: 0 1px 0 color-mix(in srgb, var(--ink) 18%, transparent);
		transition: filter 0.15s;
	}
	.press:hover:not(:disabled) .face {
		filter: brightness(1.08);
	}
	.press:focus-visible {
		outline: none;
	}
	.press:focus-visible .face {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.face.quiet {
		background: var(--surface-2);
		color: var(--ink);
		box-shadow: inset 0 0 0 1px var(--line);
	}
	.press:disabled {
		cursor: not-allowed;
		opacity: 0.45;
	}
	:global(.prompt.big:not(.stacked)) .press {
		height: 3.25rem;
	}
	:global(.prompt.big) .face {
		height: 3rem;
		padding: 0 1.15rem;
		font-size: 1.05rem;
		font-weight: 750;
	}
	@media (min-width: 640px) {
		:global(.prompt.big) .face {
			min-width: 8rem;
			padding: 0 1.6rem;
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		:global(.prompt.urgent) .press:not(.calm, :disabled) .face,
		:global(.prompt.open) .press:not(.calm, :disabled) .face {
			animation: nudge 1.3s ease-in-out infinite;
		}
		:global(.prompt.open) .press:not(.calm, :disabled) .face {
			animation-iteration-count: 3;
		}
	}
	@keyframes nudge {
		50% {
			transform: scale(1.07);
		}
	}
</style>
