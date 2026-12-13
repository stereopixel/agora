<!--
	The bottom of every table: what happens now (the prompt) and what you hold (the tray), in
	rows that stay put so the board above never changes size mid-game. Anything that comes and
	goes (a chooser, an offer to you) goes in `float`: it hovers over the board's bottom edge and
	takes no layout space.

	As a guard, the dock never shrinks: its min-height ratchets to the tallest it has been, until
	the viewport changes size or `reset` changes (a game's setup vs its play).
-->
<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import { fly } from 'svelte/transition';
	import { prefersReducedMotion } from 'svelte/motion';

	interface Props {
		prompt: Snippet;
		/** Your cards, tiles or resources and actions: rows that don't come and go. */
		children?: Snippet;
		/** Transient things floating above the dock (choosers, an offer to you). */
		float?: Snippet;
		/** Whether `float` shows (so it can animate in and out). */
		floating?: boolean;
		/** Changing it lets the dock shrink again (a phase family whose tray is smaller). */
		reset?: unknown;
		class?: string;
	}
	let { prompt, children, float, floating = false, reset, class: klass = '' }: Props = $props();

	const motion = $derived(prefersReducedMotion.current ? 0 : 1);
	let el = $state<HTMLElement>();
	let tallest = $state(0);

	$effect(() => {
		void reset;
		tallest = 0;
	});

	$effect(() => {
		if (!el) return;
		const node = el;
		let width = window.innerWidth;
		let height = window.innerHeight;
		const measure = () => {
			if (window.innerWidth !== width || window.innerHeight !== height) {
				width = window.innerWidth;
				height = window.innerHeight;
				tallest = 0;
			}
			const prev = untrack(() => tallest);
			const next = Math.max(prev, node.offsetHeight);
			if (next !== prev) tallest = next;
		};
		const ro = new ResizeObserver(measure);
		ro.observe(node);
		window.addEventListener('resize', measure);
		measure();
		return () => {
			ro.disconnect();
			window.removeEventListener('resize', measure);
		};
	});
</script>

<section
	class="dock relative z-10 flex max-h-[54dvh] shrink-0 flex-col items-center overflow-y-auto px-2 pt-1 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:pb-[max(0.75rem,env(safe-area-inset-bottom))] {klass}"
>
	{#if float && floating}
		<div
			data-float
			class="pointer-events-none absolute inset-x-0 bottom-full z-20 flex justify-center px-2 pb-2"
			transition:fly={{ y: 12, duration: 180 * motion }}
		>
			<div class="pointer-events-auto flex w-full max-w-xl flex-col items-center gap-2">
				{@render float()}
			</div>
		</div>
	{/if}
	<div
		class="flex w-full flex-col items-center"
		style:min-height={tallest ? `${tallest}px` : undefined}
	>
		<!-- measured: the content's own height, which the box above never lets shrink -->
		<div bind:this={el} class="flex w-full flex-col items-center gap-1.5 sm:gap-2.5">
			{@render prompt()}
			{@render children?.()}
		</div>
	</div>
</section>
