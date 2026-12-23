<!--
	A modal layer on the native <dialog> (focus trap, Escape and the top layer come from the
	browser). `center` is a dialog card; `side` is a bottom sheet on phones and a right-hand panel
	on wide screens. Clicking the backdrop closes it.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import Icon from './Icon.svelte';

	interface Props {
		open: boolean;
		title: string;
		variant?: 'center' | 'side';
		/** Wider than a dialog, so all of a player's side shows without scrolling. */
		size?: 'm' | 'l' | 'xl';
		/** See-through, like the trade panel: the table shows behind it. */
		glass?: boolean;
		/** Shown under the title. */
		lead?: string;
		children: Snippet;
		/** Pinned under the content (actions). */
		footer?: Snippet;
		onclose?: () => void;
		class?: string;
	}
	let {
		open = $bindable(),
		title,
		variant = 'center',
		size = 'm',
		glass = false,
		lead,
		children,
		footer,
		onclose,
		class: klass = ''
	}: Props = $props();

	let el = $state<HTMLDialogElement>();
	let scroller = $state<HTMLDivElement>();
	/** Content runs on below the fold. */
	let more = $state(false);
	function measure() {
		const s = scroller;
		if (s) more = s.scrollHeight - s.scrollTop - s.clientHeight > 24;
	}
	// re-measure when the sheet opens and whenever its content changes size
	$effect(() => {
		const s = scroller;
		if (!s || !open) return;
		const ro = new ResizeObserver(measure);
		ro.observe(s);
		for (const c of s.children) ro.observe(c);
		measure();
		return () => ro.disconnect();
	});
	const id = `sheet-${Math.random().toString(36).slice(2, 8)}`;

	$effect(() => {
		if (!el) return;
		if (open && !el.open) {
			el.showModal();
			// Focus the sheet itself, not its first button: Tab still moves into the content.
			el.focus();
		} else if (!open && el.open) el.close();
	});
</script>

<dialog
	bind:this={el}
	class="sheet {variant} size-{size} {klass}"
	class:glass
	aria-labelledby={id}
	tabindex="-1"
	onclose={() => {
		open = false;
		onclose?.();
	}}
	onclick={(e) => e.target === el && (open = false)}
>
	<div class="flex max-h-[inherit] flex-col">
		<span class="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-line-strong sm:hidden"></span>
		<header class="flex items-start gap-3 px-5 pt-4 pb-1">
			<div class="min-w-0 flex-1 pt-1.5">
				<h2 {id} class="font-brand text-2xl leading-tight font-extrabold">{title}</h2>
				{#if lead}<p class="mt-1.5 text-sm leading-relaxed text-ink-soft">{lead}</p>{/if}
			</div>
			<button class="btn-icon -mr-2" onclick={() => (open = false)} aria-label="Close">
				<Icon name="close" size={20} />
			</button>
		</header>
		<div
			class="min-h-0 flex-1 overflow-y-auto px-5 pt-(--sheet-pad) pb-[max(1.25rem,env(safe-area-inset-bottom))] [--sheet-pad:0.75rem]"
			bind:this={scroller}
			onscroll={measure}
		>
			{@render children()}
			{#if more}
				<!-- more below: a fade and a word, so a long sheet never looks cut off -->
				<div class="more" aria-hidden="true"><span>More below ↓</span></div>
			{/if}
		</div>
		{#if footer}
			<footer class="border-t border-line px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
				{@render footer()}
			</footer>
		{/if}
	</div>
</dialog>

<style>
	.sheet {
		margin: auto;
		max-height: min(88dvh, 44rem);
		width: min(calc(100vw - 2rem), 27rem);
		border: 2px solid var(--ink);
		border-radius: 0.8rem;
		background: var(--surface);
		color: var(--ink);
		box-shadow: 5px 5px 0 var(--shadow-ink);
		padding: 0;
		overflow: hidden;
		text-align: left;
	}
	.size-l {
		width: min(calc(100vw - 2rem), 47rem);
		max-height: 94dvh;
	}
	.size-xl {
		width: min(calc(100vw - 2rem), 74rem);
		max-height: 94dvh;
	}
	/* the trade panel's look (`MarginDock`), with more of its paper: a whole table is behind it */
	.glass {
		--dock-fill: color-mix(in srgb, var(--surface) 62%, transparent);
		--ink-soft: var(--ink);
		background: color-mix(in srgb, var(--surface) 66%, transparent);
		backdrop-filter: blur(5px);
	}
	.glass::backdrop {
		background: rgb(8 9 12 / 0.28);
	}
	.more {
		position: sticky;
		bottom: 0;
		display: flex;
		height: 3.25rem;
		margin: -3.25rem -1.25rem 0;
		align-items: flex-end;
		justify-content: center;
		pointer-events: none;
		background: linear-gradient(transparent, var(--surface) 70%);
		padding-bottom: 0.35rem;
		font-size: 0.8125rem;
		font-weight: 650;
		color: var(--ink-soft);
	}
	@media (prefers-reduced-motion: no-preference) {
		.more span {
			animation: nudge 1.6s ease-in-out 2;
		}
	}
	@keyframes nudge {
		50% {
			transform: translateY(3px);
		}
	}
	.sheet:focus {
		outline: none;
	}
	.sheet:not(.glass)::backdrop {
		background: rgb(8 9 12 / 0.5);
	}
	.sheet[open] {
		animation: pop 0.2s var(--ease-out);
	}
	.sheet[open]::backdrop {
		animation: fade 0.2s ease-out;
	}

	/* On phones every sheet comes up from the bottom, where thumbs are. */
	@media (max-width: 639.98px) {
		.center {
			margin: auto 0 0;
			width: 100%;
			max-width: 100%;
			border-radius: 0.8rem 0.8rem 0 0;
			box-shadow: none;
			border-bottom: 0;
		}
		.center[open] {
			animation: rise 0.26s var(--ease-out);
		}
	}

	/* Bottom sheet on phones, right-hand panel on wide screens. */
	.side {
		margin: auto 0 0;
		width: 100%;
		max-width: 100%;
		max-height: 85dvh;
		border-radius: 0.8rem 0.8rem 0 0;
		box-shadow: none;
		border-bottom: 0;
	}
	.side[open] {
		animation: rise 0.26s var(--ease-out);
	}
	@media (min-width: 640px) {
		.side {
			margin: 0 0 0 auto;
			height: 100dvh;
			max-height: 100dvh;
			width: 24rem;
			border-radius: 0;
			border: 0;
			border-left: 2px solid var(--ink);
		}
		.side[open] {
			animation: slide 0.26s var(--ease-out);
		}
	}

	@keyframes pop {
		from {
			opacity: 0;
			transform: translateY(6px) scale(0.98);
		}
	}
	@keyframes rise {
		from {
			transform: translateY(100%);
		}
	}
	@keyframes slide {
		from {
			transform: translateX(100%);
		}
	}
	@keyframes fade {
		from {
			opacity: 0;
		}
	}
</style>
