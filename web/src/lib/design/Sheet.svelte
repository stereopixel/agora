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
		lead,
		children,
		footer,
		onclose,
		class: klass = ''
	}: Props = $props();

	let el = $state<HTMLDialogElement>();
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
	class="sheet {variant} {klass}"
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
				<h2 {id} class="text-lg leading-tight font-semibold">{title}</h2>
				{#if lead}<p class="mt-1.5 text-sm leading-relaxed text-ink-soft">{lead}</p>{/if}
			</div>
			<button class="btn-icon -mr-2" onclick={() => (open = false)} aria-label="Close">
				<Icon name="close" size={20} />
			</button>
		</header>
		<div
			class="min-h-0 flex-1 overflow-y-auto px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
		>
			{@render children()}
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
		border: 1px solid var(--line);
		border-radius: 1.25rem;
		background: var(--surface);
		color: var(--ink);
		box-shadow: var(--shadow-float);
		padding: 0;
		overflow: hidden;
		text-align: left;
	}
	.sheet:focus {
		outline: none;
	}
	.sheet::backdrop {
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
			border-radius: 1.25rem 1.25rem 0 0;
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
		border-radius: 1.25rem 1.25rem 0 0;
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
			border-left: 1px solid var(--line);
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
