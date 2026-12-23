<!--
	A part of your faction's board that is also the button for what it stands for: a track that
	builds, a minister who acts, a plot to lay. The marching edge says it can be pressed now; a tap
	when it can't says why, over it, so nothing moves. With no `item` it is only the drawing.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ActionItem } from '#lib/design/action.js';
	import ActMark from '#lib/design/ActMark.svelte';
	import { useBlockedFeedback } from '#lib/design/blocked.svelte.js';
	import { tooltip } from '#lib/design/tooltip.js';

	let {
		item,
		says,
		tip = '',
		chosen = false,
		long = false,
		children
	}: {
		item?: Pick<ActionItem, 'id' | 'label' | 'why' | 'on' | 'onclick'> | null;
		/** What it shows, in words. */
		says: string;
		tip?: string;
		/** Another action is in hand: it holds still. */
		chosen?: boolean;
		/** A wide row: more dashes. */
		long?: boolean;
		children: Snippet;
	} = $props();
	const blocked = useBlockedFeedback(3200);
	const told = $derived(item && blocked.told?.id === item.id ? blocked.told.text : null);
	function press() {
		if (!item) return;
		if (item.why) return blocked.tell(item.id, item.why);
		blocked.clear();
		item.onclick();
	}
</script>

{#if item}
	<button
		class="press"
		class:on={item.on}
		class:can={!item.why}
		aria-pressed={item.on}
		aria-disabled={!!item.why}
		aria-label="{item.label}: {item.why ?? says}"
		data-tut="act:{item.id}"
		onclick={press}
		{@attach tooltip(tip)}
	>
		{#if !item.why && !item.on}<ActMark radius={7} inset={0} {long} still={chosen} />{/if}
		{@render children()}
		{#if told}<span class="why" role="status">{told}</span>{/if}
	</button>
{:else}
	<div class="press" role="img" aria-label={says} {@attach tooltip(tip)}>{@render children()}</div>
{/if}

<style>
	.press {
		position: relative;
		display: block;
		width: 100%;
		height: 100%;
		border-radius: 0.45rem;
		text-align: left;
	}
	button.can:hover {
		background: color-mix(in srgb, var(--accent) 12%, var(--surface));
	}
	button:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.on {
		background: var(--accent);
		color: var(--accent-ink);
		--ink-soft: var(--accent-ink);
	}
	.why {
		position: absolute;
		inset: 0;
		z-index: 2;
		display: grid;
		align-items: center;
		overflow: hidden;
		border: 1px solid var(--line-strong);
		border-radius: inherit;
		background: var(--surface);
		padding: 0.1rem 0.35rem;
		font-size: 0.72rem;
		font-weight: 650;
		line-height: 1.15;
		color: var(--ink);
	}
</style>
