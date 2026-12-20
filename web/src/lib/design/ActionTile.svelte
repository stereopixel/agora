<!--
	Reusable action tile shared by `ActionBar` and specialized panels (e.g. Ashfleet Guards &
	City tracks). Enforces the two-tier clickable highlight standard:
	  - `.ready` (accent glow): affordable paid moves or `emphasis="primary"` actions.
	  - `.available` (crisp solid border, no glow): free, utility, or sheet-opening actions.
	  - `.on`: active targeting/placement mode.
	  - `.blocked`: muted recessed surface (never dashed), tap-to-explain reason bubble.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { fade } from 'svelte/transition';
	import { prefersReducedMotion } from 'svelte/motion';
	import Icon from './Icon.svelte';
	import CostChips from './CostChips.svelte';
	import type { ActionItem } from './ActionBar.svelte';
	import { tooltip } from './tooltip.js';

	interface Props {
		item: ActionItem;
		/** Visual layout variant. */
		variant?: 'tile' | 'roomy' | 'dense' | 'menu' | 'aside' | 'compact';
		/** Whether this tile sits in a grid (controls `aside` full-width & `short` display). */
		grid?: boolean;
		/** Optional custom cost renderer (falls back to shared `CostChips` when `item.tokens` is set). */
		costView?: Snippet<[unknown, boolean]>;
		/** Optional custom artwork renderer (falls back to `item.art` image or `item.icon`). */
		artView?: Snippet<[ActionItem]>;
		/** Currently displayed reason text when this blocked tile was tapped. */
		toldText?: string | null;
		/** Hidden ruler ghost copy (suppresses duplicate ids/tooltips). */
		ghost?: boolean;
		ontap: (item: ActionItem) => void;
		class?: string;
	}

	let {
		item: a,
		variant = 'tile',
		grid = false,
		costView,
		artView,
		toldText = null,
		ghost = false,
		ontap,
		class: klass = ''
	}: Props = $props();

	const motion = $derived(prefersReducedMotion.current ? 0 : 1);
	const isAside = $derived(variant === 'aside');
	const isMenu = $derived(variant === 'menu');
	const isRoomy = $derived(variant === 'roomy');
	const isDense = $derived(variant === 'dense');
	const isCompact = $derived(variant === 'compact');

	const hasCost = $derived((a.tokens?.length ?? 0) > 0 || a.cost !== undefined);
	/** Reserved accent glow for affordable paid moves or explicitly primary actions. */
	const isReady = $derived(
		!a.why && !a.on && !a.opens && !isAside && (hasCost || a.emphasis === 'primary')
	);
	/** Crisp solid border (no glow) for free, utility, or sheet-opening clickable actions. */
	const isAvailable = $derived(!a.why && !a.on && !isReady);
	const denseCost = $derived(!grid && !isMenu && !isCompact);
</script>

{#snippet art()}
	<span class="art" aria-hidden="true">
		{#if a.art}
			<img src={a.art} alt="" class="art-img" draggable="false" />
		{:else if a.icon}
			<Icon name={a.icon} size={isAside && grid ? 17 : 18} />
		{:else if artView}
			{@render artView(a)}
		{/if}
	</span>
{/snippet}

{#snippet whyBubble()}
	{#if a.why && !ghost}<span id="why-{a.id}" class="sr-only">{a.why}</span>{/if}
	{#if toldText && a.why && !ghost}
		<span
			class="why"
			class:in-menu={isMenu}
			role="status"
			transition:fade={{ duration: 120 * motion }}
		>
			{toldText}
		</span>
	{/if}
{/snippet}

{#if isAside}
	<button
		type="button"
		class="act aside {klass}"
		class:full={grid}
		class:on={a.on}
		class:available={isAvailable}
		class:blocked={!!a.why}
		data-tut={ghost ? undefined : `act:${a.id}`}
		aria-disabled={a.why ? 'true' : undefined}
		aria-pressed={a.on === undefined ? undefined : a.on}
		aria-expanded={a.opens && grid ? !!a.on : undefined}
		aria-describedby={a.why && !ghost ? `why-${a.id}` : undefined}
		onclick={() => ontap(a)}
		{@attach tooltip(ghost || !a.help ? null : a.why ? `${a.help}\n${a.why}.` : a.help)}
	>
		{#if a.art}
			<img src={a.art} alt="" class="art-img aside-img" draggable="false" />
		{:else if a.icon}
			<Icon name={a.icon} size={grid ? 17 : 18} />
		{/if}
		<span class="name">{a.label}</span>
		{#if a.note}<span class="note">{a.note}</span>{/if}
		{#if grid && a.opens}<span class="ml-auto flex"><Icon name="chevron" size={14} /></span>{/if}
		{#if grid && a.why && a.short}<span class="ml-auto text-xs text-ink-soft">{a.short}</span>{/if}
	</button>
	{@render whyBubble()}
{:else}
	<button
		type="button"
		class="act {klass}"
		class:menu={isMenu}
		class:roomy={isRoomy}
		class:dense={isDense}
		class:compact={isCompact}
		class:on={a.on}
		class:ready={isReady}
		class:available={isAvailable}
		class:blocked={!!a.why}
		data-tut={ghost ? undefined : `act:${a.id}`}
		aria-disabled={a.why ? 'true' : undefined}
		aria-pressed={a.on === undefined ? undefined : a.on}
		aria-describedby={a.why && !ghost ? `why-${a.id}` : undefined}
		onclick={() => ontap(a)}
		{@attach tooltip(ghost || !a.help ? null : a.why ? `${a.help}\n${a.why}.` : a.help)}
	>
		{#if isMenu}
			<span class="flex items-center gap-2">
				{@render art()}
				<span class="text-sm font-semibold whitespace-nowrap">{a.label}</span>
			</span>
		{:else}
			{#if a.art || a.icon || artView}
				{@render art()}
			{/if}
			<span class="name">
				{a.label}{#if a.badge}<span class="badge">{a.badge}</span>{/if}
			</span>
		{/if}
		{#if a.tokens?.length}
			<span class="cost"><CostChips tokens={a.tokens} dense={denseCost} /></span>
		{:else if a.cost !== undefined && costView}
			<span class="cost">{@render costView(a.cost, denseCost)}</span>
		{:else if a.note}
			<span class="note">{a.note}</span>
		{/if}
	</button>
	{@render whyBubble()}
{/if}

<style>
	.act {
		container-type: inline-size;
		display: flex;
		width: 100%;
		/* one height for every tile: the mat never grows */
		height: 3.9rem;
		min-width: 3.9rem;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.12rem;
		border-radius: 0.85rem;
		border: 1.5px solid var(--line-strong);
		background: var(--surface);
		padding: 0.3rem 0.4rem;
		color: var(--ink);
		box-shadow: 0 1px 0 var(--line);
		transition:
			border-color 0.15s,
			background-color 0.15s,
			box-shadow 0.15s,
			transform 0.12s;
	}
	.act.roomy {
		height: 5.25rem;
		gap: 0.18rem;
		padding: 0.35rem 0.45rem;
	}
	.act.dense {
		height: 4.7rem;
		padding-inline: 0.25rem;
	}
	.act.compact {
		height: auto;
		min-height: 2.75rem;
		gap: 0.15rem;
		padding: 0.3rem 0.45rem;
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
	.act.blocked .art,
	.act.blocked .aside-img {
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
	.art-img {
		display: block;
		max-width: 100%;
		max-height: 100%;
		height: 100%;
		width: auto;
		object-fit: contain;
	}
	.roomy .art {
		height: 1.6rem;
	}
	.dense .art {
		height: 1.35rem;
	}
	.aside-img {
		width: 1.25rem;
		height: 1.25rem;
		flex: none;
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
	.roomy .name {
		font-size: 0.875rem;
	}
	.dense .name {
		text-align: center;
		white-space: normal;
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
	.act.aside {
		min-width: 3.75rem;
	}
	.act.aside.full {
		width: 100%;
		height: 2.9rem;
		flex-direction: row;
		justify-content: flex-start;
		gap: 0.55rem;
		padding: 0 0.9rem;
	}
	.act.aside.full .name {
		font-size: 0.9rem;
	}
	.act.menu {
		width: 100%;
		height: auto;
		min-height: 2.75rem;
		flex-direction: row;
		justify-content: space-between;
		gap: 0.75rem;
		padding: 0.3rem 0.6rem;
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
	.dense .cost {
		text-align: center;
		white-space: normal;
	}
	.badge {
		display: inline-grid;
		min-width: 1.15rem;
		height: 1.15rem;
		place-items: center;
		border-radius: 999px;
		background: var(--accent);
		color: var(--accent-ink);
		font-size: 0.68rem;
		font-weight: 700;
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
	.why.in-menu {
		bottom: auto;
		top: 50%;
		left: auto;
		right: calc(100% + 8px);
		translate: 0 -50%;
	}
</style>
