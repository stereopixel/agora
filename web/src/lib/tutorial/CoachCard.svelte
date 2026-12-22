<!--
	Fixed-position tutorial explanation & instruction card docked on the top-left below your player
	panel so it never covers the board or either player's status. Includes a Back button to return
	to the previous step (never resets to the start).
-->
<script lang="ts">
	import Icon from '#lib/design/Icon.svelte';
	import type { CoachDock, StepKind } from './types.js';

	interface Props {
		step: number;
		total: number;
		kind: StepKind;
		title: string;
		body: string;
		badge?: string;
		nextLabel?: string;
		dock?: CoachDock;
		canBack: boolean;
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
		dock = 'top-left',
		canBack,
		onNext,
		onBack
	}: Props = $props();
</script>

<aside
	class="coach dock-{dock}"
	class:waiting-click={kind === 'explain'}
	aria-live="polite"
	aria-label={title}
	data-tut-coach
>
	<div class="head">
		{#if canBack}
			<button
				type="button"
				class="back-btn"
				data-tut-back
				title="Previous step"
				aria-label="Previous step"
				onclick={onBack}
			>
				←
			</button>
		{/if}
		<span class="pill">
			<Icon name="book" size={13} />
			Step {step} of {total}
		</span>
		{#if badge}
			<span class="rule-badge">{badge}</span>
		{/if}
	</div>

	<h2 class="title">{title}</h2>
	<p class="body">{body}</p>

	{#if kind === 'explain' || kind === 'observe'}
		<div class="foot">
			{#if kind === 'explain'}
				<button type="button" class="btn-accent next-btn" data-tut-next onclick={onNext}>
					{nextLabel ?? 'Next'}
				</button>
			{:else}
				<span class="hint">
					<span class="dot wait" aria-hidden="true"></span>
					Watch what happens…
				</span>
			{/if}
		</div>
	{/if}
</aside>

<style>
	.coach {
		position: fixed;
		top: 10.5rem;
		left: 0.75rem;
		z-index: 45;
		width: min(20rem, calc(100vw - 1.5rem));
		padding: 0.85rem 0.95rem;
		border-radius: 1rem;
		border: 1.5px solid color-mix(in srgb, var(--accent, #f5b942) 55%, var(--plate-edge, #444));
		background: color-mix(in srgb, var(--plate, #1b1d22) 95%, black);
		color: var(--on-plate, #f4f1ea);
		box-shadow:
			0 16px 36px rgba(0, 0, 0, 0.45),
			0 0 0 1px rgba(255, 255, 255, 0.06) inset;
	}
	/* over a table in the shared layout, above its bar (`--table-bar-h`, from `TableFrame`) */
	.coach.dock-bottom-left {
		top: auto;
		bottom: calc(var(--table-bar-h, 0px) + 0.75rem);
		left: 0.75rem;
		width: min(17.25rem, calc(100vw - 1.5rem));
	}
	.coach.dock-bottom-right {
		top: auto;
		left: auto;
		bottom: calc(var(--table-bar-h, 0px) + 0.75rem);
		right: 0.75rem;
		width: min(16.25rem, calc(100vw - 1.5rem));
	}
	@media (max-width: 639px) {
		.coach,
		.coach.dock-bottom-left,
		.coach.dock-bottom-right {
			top: 7.25rem;
			bottom: auto;
			left: 0.5rem;
			right: 0.5rem;
			width: auto;
			padding: 0.7rem 0.85rem;
		}
	}
	.head {
		display: flex;
		align-items: center;
		gap: 0.45rem;
		margin-bottom: 0.4rem;
		flex-wrap: wrap;
	}
	.back-btn {
		display: grid;
		place-items: center;
		width: 1.7rem;
		height: 1.7rem;
		border-radius: 999px;
		border: 1px solid rgba(255, 255, 255, 0.18);
		background: rgba(255, 255, 255, 0.06);
		color: inherit;
		cursor: pointer;
		font-size: 0.9rem;
		line-height: 1;
	}
	.back-btn:hover {
		background: rgba(255, 255, 255, 0.14);
	}
	.pill {
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
		font-size: 0.72rem;
		font-weight: 700;
		letter-spacing: 0.03em;
		text-transform: uppercase;
		color: var(--accent, #f5b942);
	}
	.rule-badge {
		margin-left: auto;
		padding: 0.12rem 0.45rem;
		border-radius: 999px;
		font-size: 0.72rem;
		font-weight: 600;
		background: rgba(255, 255, 255, 0.1);
		color: var(--on-plate, #f4f1ea);
	}
	.title {
		font-family: var(--font-brand, inherit);
		font-size: 1rem;
		font-weight: 700;
		line-height: 1.25;
		margin: 0;
	}
	.body {
		margin: 0.35rem 0 0;
		font-size: 0.86rem;
		line-height: 1.45;
		color: color-mix(in srgb, var(--on-plate, #f4f1ea) 88%, transparent);
	}
	.foot {
		margin-top: 0.7rem;
		display: flex;
		align-items: center;
		justify-content: flex-end;
	}
	.next-btn {
		min-height: 2.2rem;
		padding: 0.35rem 1.05rem;
		font-size: 0.86rem;
		box-shadow: 0 0 0 0 color-mix(in srgb, var(--accent, #f5b942) 70%, transparent);
		animation: tut-btn-pulse 1.5s ease-out infinite;
	}
	.coach.waiting-click {
		border-color: var(--accent, #f5b942);
	}
	@keyframes tut-btn-pulse {
		0% {
			box-shadow: 0 0 0 0 color-mix(in srgb, var(--accent, #f5b942) 75%, transparent);
			filter: brightness(1);
		}
		60% {
			box-shadow: 0 0 0 10px color-mix(in srgb, var(--accent, #f5b942) 0%, transparent);
			filter: brightness(1.1);
		}
		100% {
			box-shadow: 0 0 0 0 color-mix(in srgb, var(--accent, #f5b942) 0%, transparent);
			filter: brightness(1);
		}
	}
	.hint {
		display: inline-flex;
		align-items: center;
		gap: 0.45rem;
		font-size: 0.78rem;
		font-weight: 600;
		color: var(--accent, #f5b942);
	}
	.dot {
		width: 0.45rem;
		height: 0.45rem;
		border-radius: 999px;
		background: currentColor;
		animation: blink 1.1s ease-in-out infinite alternate;
	}
	.dot.wait {
		opacity: 0.65;
	}
	@keyframes blink {
		from {
			opacity: 0.35;
		}
		to {
			opacity: 1;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.dot,
		.next-btn {
			animation: none;
		}
	}
</style>
