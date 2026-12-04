<!--
	"What is this?" for anything on a table: a score, the fleet, a track. The trigger is a button
	around its children; hovering or focusing it (desktop) or tapping it (phones) shows a small dark
	bubble with the explanation, kept inside the window. Escape, tapping elsewhere or leaving closes
	it; only one is open at a time. The text is also linked to the trigger (`aria-describedby`), so
	screen readers get it without opening anything.

	Give it `text`, or a `tip` snippet for richer content (a points breakdown).
-->
<script lang="ts" module>
	/** The tip that's open, so opening one closes the others. */
	let open = $state<string | null>(null);
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import { fade } from 'svelte/transition';
	import { prefersReducedMotion } from 'svelte/motion';
	import { placeBubble } from './tooltip.js';

	interface Props {
		/** The explanation, as a sentence or two. */
		text?: string;
		/** Richer content instead of `text`. */
		tip?: Snippet;
		/** The trigger's own name for screen readers, when its content doesn't say it. */
		label?: string;
		children: Snippet;
		class?: string;
	}
	let { text, tip, label, children, class: klass = '' }: Props = $props();
	const id = $props.id();
	const motion = $derived(prefersReducedMotion.current ? 0 : 1);
	const shown = $derived(open === id);

	let trigger = $state<HTMLElement>();
	let bubble = $state<HTMLElement>();
	/** Where the bubble sits (fixed, so no scrolling or clipping box hides it). */
	let at = $state({ left: 0, top: 0, placed: false });

	function place() {
		if (!trigger || !bubble) return;
		const b = bubble.getBoundingClientRect();
		const spot = placeBubble(
			trigger.getBoundingClientRect(),
			{ w: b.width, h: b.height },
			{ w: window.innerWidth, h: window.innerHeight }
		);
		at = { ...spot, placed: true };
	}
	$effect(() => {
		if (!shown || !bubble) return;
		place();
		const close = () => open === id && (open = null);
		window.addEventListener('scroll', close, true);
		window.addEventListener('resize', close);
		return () => {
			window.removeEventListener('scroll', close, true);
			window.removeEventListener('resize', close);
		};
	});

	function show() {
		open = id;
	}
	/** The pointer pressing the trigger, if any: focus from a press isn't the keyboard's. */
	let pressing: string | null = null;
	function hide() {
		if (open === id) open = null;
	}
	$effect(() => {
		if (!shown) at.placed = false;
	});
	function onkeydown(e: KeyboardEvent) {
		if (e.key === 'Escape' && shown) {
			e.preventDefault();
			hide();
		}
	}
	function onpointerdown(e: PointerEvent) {
		if (shown && trigger && !trigger.contains(e.target as Node)) hide();
	}
</script>

<svelte:window {onkeydown} {onpointerdown} />

<button
	bind:this={trigger}
	type="button"
	class="tip {klass}"
	aria-label={label}
	aria-describedby="tip-{id}"
	aria-expanded={shown}
	onpointerenter={(e) => e.pointerType === 'mouse' && show()}
	onpointerleave={(e) => e.pointerType === 'mouse' && hide()}
	onpointerdown={(e) => (pressing = e.pointerType)}
	onfocus={() => pressing === null && show()}
	onblur={hide}
	onclick={() => {
		// a mouse already opened it by hovering; a tap (or Enter) toggles it
		if (pressing !== 'mouse') shown ? hide() : show();
		pressing = null;
	}}
>
	{@render children()}
</button>
<span id="tip-{id}" class="sr-only">
	{#if tip}{@render tip()}{:else}{text}{/if}
</span>
{#if shown}
	<span
		bind:this={bubble}
		class="hover-tip bubble"
		style:left="{at.left}px"
		style:top="{at.top}px"
		style:visibility={at.placed ? 'visible' : 'hidden'}
		role="tooltip"
		aria-hidden="true"
		transition:fade={{ duration: 110 * motion }}
	>
		{#if tip}{@render tip()}{:else}{text}{/if}
	</span>
{/if}

<style>
	.tip {
		display: inline-flex;
		align-items: center;
		border-radius: 0.5rem;
		cursor: help;
		text-align: inherit;
		color: inherit;
		font: inherit;
	}
	/* a thumb-sized target on phones, without growing the row it sits in */
	@media (max-width: 1023px) {
		.tip {
			min-width: 44px;
			min-height: 44px;
			margin-block: -0.75rem;
			justify-content: center;
		}
	}
	.tip:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	/* the same bubble as `tooltip.ts` (`.hover-tip` in app.css); a snippet lays itself out */
	.bubble {
		text-align: left;
		white-space: normal;
	}
</style>
