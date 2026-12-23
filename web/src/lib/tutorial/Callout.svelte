<!--
	The tutorial's card beside the action (docs/tutorials.md, "Beside the action"): a zine card the
	overlay places next to the step's target, on the side that covers nothing in play
	(`place.ts`), with a pointer at the target. While a story plays it shrinks to one line, so the
	story is never covered.
-->
<script lang="ts">
	import type { Side } from './place.js';
	import type { StepKind } from './types.js';

	interface Props {
		step: number;
		total: number;
		kind: StepKind;
		title: string;
		body: string;
		badge?: string;
		nextLabel?: string;
		canBack: boolean;
		/** The `data-tut` id it points at (for checks). */
		target?: string | null;
		/** A story is playing: one line, no buttons. */
		watching?: boolean;
		/** Where it sits (fixed, px) and which side of the target; null: not placed yet. */
		at?: { x: number; y: number; side: Side; pointer: number | null } | null;
		width?: number;
		height?: number;
		onNext: () => void;
		onBack: () => void;
	}

	let {
		step,
		total,
		kind,
		title,
		body,
		badge,
		nextLabel,
		canBack,
		watching = false,
		target = null,
		at = null,
		width = $bindable(0),
		height = $bindable(0),
		onNext,
		onBack
	}: Props = $props();
</script>

<aside
	class="callout"
	class:watching
	class:placed={!!at}
	data-side={at?.side ?? 'edge'}
	style:left={at ? `${at.x}px` : undefined}
	style:top={at ? `${at.y}px` : undefined}
	style:--ptr={at?.pointer != null ? `${at.pointer}px` : undefined}
	aria-live="polite"
	aria-label={title}
	data-tut-coach
	data-tut-target={target ?? undefined}
	bind:offsetWidth={width}
	bind:offsetHeight={height}
>
	{#if at?.pointer != null}<span class="ptr" aria-hidden="true"></span>{/if}
	{#if watching}
		<p class="watch">
			<span class="dot" aria-hidden="true"></span>
			<span class="watch-text">{title}</span>
		</p>
	{:else}
		<div class="head">
			{#if canBack}
				<button
					type="button"
					class="back"
					data-tut-back
					title="Previous step"
					aria-label="Previous step"
					onclick={onBack}
				>
					←
				</button>
			{/if}
			<span class="count">{step}/{total}</span>
			{#if badge}<span class="badge">{badge}</span>{/if}
		</div>
		<div class="words">
			<h2 class="title">{title}</h2>
			<p class="body">{body}</p>
		</div>
		{#if kind === 'explain'}
			<button type="button" class="btn-accent btn-sm next" data-tut-next onclick={onNext}>
				{nextLabel ?? 'Next'}
			</button>
		{:else if kind === 'observe'}
			<p class="wait"><span class="dot" aria-hidden="true"></span>Watch the table…</p>
		{/if}
	{/if}
</aside>

<style>
	.callout {
		position: fixed;
		z-index: 45;
		width: min(18.5rem, calc(100vw - 1rem));
		padding: 0.7rem 0.8rem 0.75rem;
		border: 2px solid var(--rule);
		border-radius: 0.625rem;
		background: var(--surface);
		color: var(--ink);
		box-shadow: var(--shadow-hard);
		font-family: var(--font-sans);
		visibility: hidden;
		transition:
			left 0.28s cubic-bezier(0.2, 0, 0, 1),
			top 0.28s cubic-bezier(0.2, 0, 0, 1);
	}
	.callout.placed {
		visibility: visible;
	}
	.callout.watching {
		width: auto;
		max-width: min(18.5rem, calc(100vw - 1rem));
		padding: 0.4rem 0.7rem;
	}
	@media (prefers-reduced-motion: reduce) {
		.callout {
			transition: none;
		}
	}

	/* the pointer: a small ink notch on the side that faces the target */
	.ptr {
		position: absolute;
		width: 0.8rem;
		height: 0.8rem;
		background: var(--surface);
		border: 2px solid var(--rule);
		transform: rotate(45deg);
	}
	[data-side='right'] .ptr {
		left: -0.47rem;
		top: calc(var(--ptr) - 0.4rem);
		border-top: 0;
		border-right: 0;
	}
	[data-side='left'] .ptr {
		right: -0.47rem;
		top: calc(var(--ptr) - 0.4rem);
		border-bottom: 0;
		border-left: 0;
	}
	[data-side='below'] .ptr {
		top: -0.47rem;
		left: calc(var(--ptr) - 0.4rem);
		border-bottom: 0;
		border-right: 0;
	}
	[data-side='above'] .ptr {
		bottom: -0.47rem;
		left: calc(var(--ptr) - 0.4rem);
		border-top: 0;
		border-left: 0;
	}

	.head {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		margin-bottom: 0.3rem;
	}
	.back {
		display: grid;
		place-items: center;
		width: 1.6rem;
		height: 1.6rem;
		border: 1.5px solid var(--rule);
		border-radius: 0.375rem;
		background: var(--surface);
		color: var(--ink);
		font-size: 0.85rem;
		line-height: 1;
		cursor: pointer;
	}
	.back:hover {
		background: var(--surface-2);
	}
	.count {
		font-family: var(--font-mono);
		font-size: 0.7rem;
		font-weight: 600;
		letter-spacing: 0.04em;
		color: var(--ink-soft);
	}
	.badge {
		margin-left: auto;
		padding: 0.08rem 0.4rem;
		border: 1px solid var(--rule);
		border-radius: 999px;
		font-family: var(--font-mono);
		font-size: 0.68rem;
		font-weight: 600;
		background: var(--surface-2);
	}
	.title {
		margin: 0;
		font-family: var(--font-brand);
		font-size: 1rem;
		font-weight: 700;
		line-height: 1.2;
	}
	.body {
		margin: 0.25rem 0 0;
		font-size: 0.84rem;
		line-height: 1.42;
		color: var(--ink-soft);
	}
	/* the tutorial waits on it: a slow pulse, so a card off to one side is still seen */
	.next {
		display: block;
		margin: 0.6rem 0 0 auto;
		animation: next-pulse 1.6s ease-out infinite;
	}
	@keyframes next-pulse {
		0% {
			box-shadow: 0 0 0 0 color-mix(in srgb, var(--accent) 60%, transparent);
		}
		70%,
		100% {
			box-shadow: 0 0 0 0.6rem color-mix(in srgb, var(--accent) 0%, transparent);
		}
	}
	.wait,
	.watch {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		margin: 0.5rem 0 0;
		font-family: var(--font-mono);
		font-size: 0.72rem;
		font-weight: 600;
		color: var(--ink-soft);
	}
	.watch {
		margin: 0;
	}
	.watch-text {
		font-family: var(--font-sans);
		font-size: 0.8rem;
		color: var(--ink);
	}
	.dot {
		width: 0.45rem;
		height: 0.45rem;
		border-radius: 999px;
		background: var(--accent);
		animation: blink 1.1s ease-in-out infinite alternate;
	}
	@keyframes blink {
		from {
			opacity: 0.35;
		}
		to {
			opacity: 1;
		}
	}
	/* a phone's taps: 44px */
	@media (max-width: 639px) {
		.next {
			min-height: 2.75rem;
			padding-inline: 1.1rem;
		}
		.back {
			width: 2.75rem;
			height: 2.75rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.dot,
		.next {
			animation: none;
		}
	}
</style>
