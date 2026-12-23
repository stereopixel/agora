<!--
	A small action button with its cost (Ashfleet's guards on phones): lit when you can pay for it,
	outlined when it is free, muted when blocked, and then a tap says why.
-->
<script lang="ts">
	import { fade } from 'svelte/transition';
	import { prefersReducedMotion } from 'svelte/motion';
	import Icon from './Icon.svelte';
	import CostChips from './CostChips.svelte';
	import type { ActionItem } from './action.js';
	import { tooltip } from './tooltip.js';

	interface Props {
		item: ActionItem;
		/** The reason shown now, after a tap while blocked. */
		toldText?: string | null;
		ontap: (item: ActionItem) => void;
	}
	let { item: a, toldText = null, ontap }: Props = $props();

	const ready = $derived(!a.why && !a.on && !a.opens && !!a.tokens?.length);
</script>

<button
	type="button"
	class="act"
	class:on={a.on}
	class:ready
	class:available={!a.why && !a.on && !ready}
	class:blocked={!!a.why}
	data-tut="act:{a.id}"
	aria-disabled={a.why ? 'true' : undefined}
	aria-pressed={a.on}
	aria-describedby={a.why ? `why-${a.id}` : undefined}
	onclick={() => ontap(a)}
	{@attach tooltip(!a.help ? null : a.why ? `${a.help}\n${a.why}.` : a.help)}
>
	{#if a.art || a.icon}
		<span class="art" aria-hidden="true">
			{#if a.art}<img src={a.art} alt="" draggable="false" />{:else if a.icon}<Icon
					name={a.icon}
					size={18}
				/>{/if}
		</span>
	{/if}
	<span class="name">{a.label}</span>
	{#if a.tokens?.length}
		<span class="cost"><CostChips tokens={a.tokens} /></span>
	{:else if a.note}
		<span class="note">{a.note}</span>
	{/if}
</button>
{#if a.why}
	<span id="why-{a.id}" class="sr-only">{a.why}</span>
	{#if toldText}
		<span
			class="why"
			role="status"
			transition:fade={{ duration: prefersReducedMotion.current ? 0 : 120 }}
		>
			{toldText}
		</span>
	{/if}
{/if}

<style>
	.act {
		container-type: inline-size;
		display: flex;
		width: 100%;
		min-height: 2.75rem;
		min-width: 3.9rem;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.15rem;
		border-radius: 0.85rem;
		border: 1.5px solid var(--line-strong);
		background: var(--surface);
		padding: 0.3rem 0.45rem;
		color: var(--ink);
		box-shadow: 0 1px 0 var(--line);
		transition:
			border-color 0.15s,
			background-color 0.15s,
			box-shadow 0.15s,
			transform 0.12s;
	}

	/* Free / utility / sheet-opening clickable actions: crisp solid border, no glow */
	.act.available {
		border-color: color-mix(in oklab, var(--ink) 45%, var(--line-strong));
		background: var(--surface);
		box-shadow: 0 1px 2px rgb(0 0 0 / 0.12);
	}
	.act.available:hover {
		border-color: var(--ink);
		background: color-mix(in oklab, var(--ink) 5%, var(--surface));
	}
	.act:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.act.on {
		border-color: var(--accent);
		background: var(--accent-soft);
		box-shadow: 0 0 0 1.5px var(--accent);
	}
	/* Primary / affordable paid moves: reserved accent glow */
	.act.ready {
		border: 2px solid var(--accent);
		background: color-mix(in oklab, var(--accent) 22%, var(--surface));
		box-shadow:
			0 0 0 1px color-mix(in oklab, var(--accent) 60%, transparent),
			0 0 18px color-mix(in oklab, var(--accent) 55%, transparent);
	}
	.act.ready:hover {
		border-color: var(--accent);
		background: color-mix(in oklab, var(--accent) 32%, var(--surface));
	}
	@media (prefers-reduced-motion: no-preference) {
		.act.ready {
			animation: ready-in 0.5s cubic-bezier(0.3, 1.5, 0.5, 1);
		}
	}
	@keyframes ready-in {
		40% {
			transform: scale(1.05);
		}
	}
	/* Blocked: clearly muted recessed surface, never dashed */
	.act.blocked {
		border-width: 1px;
		border-color: var(--line);
		background: var(--surface-2);
		box-shadow: none;
		color: var(--ink-soft);
		cursor: help;
	}
	.act.blocked .art {
		opacity: 0.55;
	}
	.art {
		display: flex;
		width: 100%;
		height: 1.5rem;
		flex: none;
		align-items: center;
		justify-content: center;
	}
	.art > :global(svg) {
		max-height: 100%;
	}
	.art img {
		display: block;
		max-width: 100%;
		max-height: 100%;
		height: 100%;
		width: auto;
		object-fit: contain;
	}

	.name {
		display: flex;
		align-items: center;
		gap: 0.25rem;
		font-size: 0.75rem;
		font-weight: 650;
		line-height: 1.1;
		white-space: nowrap;
	}

	.note {
		max-width: 100%;
		overflow: hidden;
		font-size: 0.7rem;
		line-height: 1.1;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--ink-soft);
	}
	@container (max-width: 84px) {
		.name {
			max-width: 100%;
			justify-content: center;
			text-align: center;
			white-space: normal;
			font-size: 0.68rem;
			line-height: 1.05;
		}
		.note {
			font-size: 0.62rem;
		}
	}

	.cost {
		display: flex;
		flex: none;
		width: 100%;
		max-width: 100%;
		align-items: center;
		justify-content: center;
		overflow: visible;
		white-space: nowrap;
	}
	.cost > :global(*) {
		min-width: 0;
	}

	.why {
		position: absolute;
		bottom: calc(100% + 6px);
		left: 50%;
		z-index: 30;
		translate: -50% 0;
		width: max-content;
		max-width: 14rem;
		border-radius: 0.6rem;
		background: var(--ink);
		padding: 0.35rem 0.6rem;
		color: var(--bg);
		font-size: 0.8rem;
		font-weight: 500;
		line-height: 1.25;
		text-align: center;
		box-shadow: var(--shadow-float);
		pointer-events: none;
	}
</style>
