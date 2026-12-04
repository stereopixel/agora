<!--
	How to play, at a size that's comfortable to read. In a game it opens over the table (full
	screen on phones, a big centred page on wide screens, since the table is dimmed anyway); on
	`/rules` it's the page itself (`inline`). The contents come from the rules' own headings, the
	text size (three steps) is remembered, and each section reads as a numbered card.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { tick } from 'svelte';
	import Icon from './Icon.svelte';
	import { prefs, setRulesSize } from '#lib/prefs.svelte.js';

	interface Props {
		/** Dialog mode: shown while true. */
		open?: boolean;
		/** Render in the page instead of as a dialog. */
		inline?: boolean;
		/** "Hearts". */
		game: string;
		children: Snippet;
	}
	let { open = $bindable(false), inline = false, game, children }: Props = $props();

	let dialog = $state<HTMLDialogElement>();
	let body = $state<HTMLElement>();
	let sections = $state<{ id: string; title: string }[]>([]);
	const uid = $props.id();
	const SIZES = ['1.0625rem', '1.1875rem', '1.375rem'];

	$effect(() => {
		if (inline || !dialog) return;
		if (open && !dialog.open) {
			dialog.showModal();
			dialog.focus();
		} else if (!open && dialog.open) dialog.close();
	});

	// The contents: the rules' own headings, given ids to jump to.
	$effect(() => {
		if (!(open || inline) || !body) return;
		const el = body;
		const read = () => {
			const next = [...el.querySelectorAll('h3')].map((h, i) => {
				h.id ||= `${uid}-s${i}`;
				return { id: h.id, title: h.textContent?.trim() ?? '' };
			});
			if (next.map((s) => s.id).join() !== sections.map((s) => s.id).join()) sections = next;
		};
		tick().then(read);
		// The rules may load after the reader opens.
		const watch = new MutationObserver(read);
		watch.observe(el, { childList: true, subtree: true });
		return () => watch.disconnect();
	});

	function jump(id: string) {
		body?.querySelector(`#${CSS.escape(id)}`)?.scrollIntoView({
			behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
			block: 'start'
		});
	}
</script>

{#snippet page()}
	<div class="page flex max-h-[inherit] min-h-0 flex-col" class:embedded={inline}>
		<header class="flex items-center gap-2 border-b border-line px-4 py-3 sm:px-6">
			<div class="min-w-0 flex-1">
				<p class="label">How to play</p>
				<h2 class="truncate text-2xl font-semibold" id="{uid}-title">{game}</h2>
			</div>
			<div class="flex items-center gap-1" role="group" aria-label="Text size">
				<button
					class="btn-secondary btn-sm h-11 w-11 px-0 text-sm"
					disabled={prefs.rulesSize === 0}
					onclick={() => setRulesSize(prefs.rulesSize - 1)}
					aria-label="Smaller text"
				>
					A−
				</button>
				<button
					class="btn-secondary btn-sm h-11 w-11 px-0 text-lg"
					disabled={prefs.rulesSize === 2}
					onclick={() => setRulesSize(prefs.rulesSize + 1)}
					aria-label="Larger text"
				>
					A+
				</button>
			</div>
			{#if !inline}
				<button class="btn-icon -mr-2" onclick={() => (open = false)} aria-label="Close">
					<Icon name="close" size={24} />
				</button>
			{/if}
		</header>
		<div class="grid min-h-0 flex-1 md:grid-cols-[13rem_minmax(0,1fr)]">
			{#if sections.length > 1}
				<nav
					class="toc flex gap-2 overflow-x-auto border-b border-line px-4 py-3 md:flex-col md:overflow-y-auto md:border-r md:border-b-0 md:px-3 md:py-5"
					aria-label="Contents"
				>
					{#each sections as s, i (s.id)}
						<button class="chip" onclick={() => jump(s.id)}>
							<span class="n">{i + 1}</span>{s.title}
						</button>
					{/each}
				</nav>
			{/if}
			<div
				bind:this={body}
				class="reader-body min-h-0 overflow-y-auto px-4 py-5 sm:px-8 sm:py-7 {sections.length > 1
					? 'md:col-start-2'
					: 'md:col-span-2'}"
				style="--rules-size: {SIZES[prefs.rulesSize]}"
			>
				{@render children()}
			</div>
		</div>
	</div>
{/snippet}

{#if inline}
	{@render page()}
{:else}
	<dialog
		bind:this={dialog}
		class="reader"
		aria-labelledby="{uid}-title"
		tabindex="-1"
		onclose={() => (open = false)}
		onclick={(e) => e.target === dialog && (open = false)}
	>
		{@render page()}
	</dialog>
{/if}

<style>
	.reader {
		margin: auto;
		width: min(calc(100vw - 2rem), 60rem);
		height: min(92dvh, 60rem);
		max-height: 92dvh;
		max-width: none;
		padding: 0;
		border: 1px solid var(--line);
		border-radius: 1.25rem;
		background: var(--surface);
		color: var(--ink);
		box-shadow: var(--shadow-float);
		overflow: hidden;
	}
	.reader:focus {
		outline: none;
	}
	.reader::backdrop {
		background: rgb(8 9 12 / 0.55);
	}
	.reader[open] {
		animation: pop 0.2s var(--ease-out);
	}
	.reader .page {
		height: 100%;
	}
	@media (max-width: 767.98px) {
		.reader {
			width: 100%;
			height: 100dvh;
			max-height: 100dvh;
			border: 0;
			border-radius: 0;
			box-shadow: none;
		}
		.reader[open] {
			animation: rise 0.26s var(--ease-out);
		}
		.page {
			padding-top: env(safe-area-inset-top);
		}
	}
	.embedded {
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--surface);
		overflow: hidden;
		max-height: none;
	}
	.embedded .reader-body {
		overflow: visible;
	}
	.chip {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		min-height: 2.75rem;
		padding: 0 0.75rem 0 0.5rem;
		border-radius: 0.75rem;
		font-weight: 500;
		font-size: 0.9375rem;
		white-space: nowrap;
		text-align: left;
		color: var(--ink);
		background: var(--surface-2);
		flex-shrink: 0;
	}
	@media (min-width: 768px) {
		.chip {
			background: none;
			white-space: normal;
		}
		.chip:hover {
			background: var(--surface-2);
		}
	}
	.n {
		display: grid;
		place-items: center;
		width: 1.5rem;
		height: 1.5rem;
		border-radius: 0.4rem;
		background: var(--accent-soft);
		color: var(--accent);
		font-size: 0.8rem;
		font-weight: 600;
		flex-shrink: 0;
	}

	/* The rules themselves: every game's HowToPlay renders a `.rules` block. */
	.reader-body :global(.rules) {
		font-size: var(--rules-size);
		line-height: 1.6;
		max-width: 40em;
		counter-reset: rule;
		display: grid;
		gap: 1.1em;
	}
	.reader-body :global(.rules > section) {
		counter-increment: rule;
		scroll-margin-top: 1rem;
	}
	.reader-body :global(.rules h3) {
		display: flex;
		align-items: center;
		gap: 0.55em;
		margin: 0 0 0.45em;
		font-size: 1.3em;
		font-weight: 650;
		letter-spacing: -0.02em;
		line-height: 1.15;
		scroll-margin-top: 1rem;
	}
	.reader-body :global(.rules h3::before) {
		content: counter(rule);
		display: grid;
		place-items: center;
		flex-shrink: 0;
		width: 1.45em;
		height: 1.45em;
		border-radius: 0.3em;
		font-size: 0.7em;
		background: var(--accent-soft);
		color: var(--accent);
	}
	.reader-body :global(.rules p + p) {
		margin-top: 0.6em;
	}
	.reader-body :global(.rules ol),
	.reader-body :global(.rules ul) {
		display: grid;
		gap: 0.45em;
		padding-left: 1.3em;
	}
	.reader-body :global(.rules ol) {
		list-style: decimal;
	}
	.reader-body :global(.rules ul) {
		list-style: disc;
	}
	.reader-body :global(.rules b),
	.reader-body :global(.rules strong) {
		font-weight: 650;
	}
	.reader-body :global(.rules table) {
		width: 100%;
		margin-top: 0.75em;
		border-collapse: separate;
		border-spacing: 0;
		border: 1px solid var(--line);
		border-radius: 0.75rem;
		overflow: hidden;
		font-size: 0.9em;
		font-variant-numeric: tabular-nums;
	}
	.reader-body :global(.rules th),
	.reader-body :global(.rules td) {
		padding: 0.45em 0.7em;
		border-top: 1px solid var(--line);
		text-align: right;
	}
	.reader-body :global(.rules th:first-child),
	.reader-body :global(.rules td:first-child),
	.reader-body :global(.rules :is(th, td).text) {
		text-align: left;
	}
	/* A list that brings its own markers (icons, costs): no bullets, no indent. */
	.reader-body :global(.rules ul.plain) {
		list-style: none;
		padding-left: 0;
	}
	/* A list then more text: the same gap as between paragraphs. */
	.reader-body :global(.rules :is(ul, ol) + p),
	.reader-body :global(.rules p + :is(ul, ol)) {
		margin-top: 0.6em;
	}
	.reader-body :global(.rules thead th) {
		border-top: none;
		background: var(--surface-2);
		color: var(--ink-soft);
		font-weight: 500;
	}
	.reader-body :global(.rules .example) {
		margin-top: 0.75em;
		padding: 0.75em 1em;
		border-left: 3px solid var(--accent);
		background: var(--surface-2);
		border-radius: 0 0.5rem 0.5rem 0;
		font-size: 0.92em;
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
</style>
