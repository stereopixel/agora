<!--
	A game's rulebook, the frame every "How to play" can sit in. Over a table it is a large page
	(a full-screen sheet on phones, a wide dialog otherwise) that closes with Esc, the close button
	or the browser's back; on `/rules` it is the page itself (`inline`).

	- `pages` gives it tabs in its header ("Play" for the quick reference, "Learn" for the rules);
	  without them it shows `children`.
	- The contents come from the page's own `h3`s (each `.rules > section` is one numbered rule);
	  the one being read is lit as you scroll. A page of fewer than four rules shows none.
	- Search, behind its button, hides the rules that don't mention the words and lights them where
	  they do; `/` opens it, Esc clears and folds it.
	- The text size (three steps, the "Aa" button) is remembered (`prefs.rulesSize`).
	- Its page takes the table theme's `--rule-*` tokens (`design/themes.ts`).

	Rules are written with `rulebook/Rule`, `Example` and `Callout`, or as plain `.rules` HTML.
-->
<script lang="ts" module>
	import type { Snippet } from 'svelte';
	export interface RulebookPage {
		id: string;
		label: string;
		body: Snippet;
	}
</script>

<script lang="ts">
	import { tick, untrack } from 'svelte';
	import { pushState } from '$app/navigation';
	import { page as nav } from '$app/state';
	import Icon from './Icon.svelte';
	import Deco from './table/Deco.svelte';
	import Segmented from './Segmented.svelte';
	import { hits, holds, needle } from './rulebook/search.js';
	import { prefs, setRulesSize } from '#lib/prefs.svelte.js';
	import './rulebook/rules.css';

	interface Props {
		/** Dialog mode: shown while true. */
		open?: boolean;
		/** Render in the page instead of as a dialog. */
		inline?: boolean;
		/** "Marchwall". */
		game: string;
		/** Above the title. */
		kicker?: string;
		/** Tabs, each its own page; the first shows first. */
		pages?: RulebookPage[];
		/** The page shown (a `pages` id); bindable. */
		page?: string;
		/** The rules, when there are no `pages`. */
		children?: Snippet;
		/** The game's own picture left of the title. */
		crest?: Snippet;
		/** Optional bar directly under the header (e.g. expansion pills). */
		subbar?: Snippet;
		/** Called when the dialog closes. */
		onclose?: () => void;
	}
	let {
		open = $bindable(false),
		inline = false,
		game,
		kicker = 'How to play',
		pages = [],
		page = $bindable(''),
		children,
		crest,
		subbar,
		onclose
	}: Props = $props();

	let dialog = $state<HTMLDialogElement>();
	let body = $state<HTMLElement>();
	let field = $state<HTMLInputElement>();
	let tocEl = $state<HTMLElement>();
	let sections = $state<{ id: string; title: string; shown: boolean }[]>([]);
	let reading = $state('');
	let query = $state('');
	/** The search field is open (it opens with its button or `/`, and stays while it holds words). */
	let finding = $state(false);
	/** The text-size menu is open. */
	let sizing = $state(false);
	/** On phones, the collapsible contents drawer is open (avoids horizontal scrolling). */
	let tocOpen = $state(false);
	/** Fewer rules than this need no contents list. */
	const TOC_MIN = 4;
	const uid = $props.id();
	const SIZES = ['1.0625rem', '1.1875rem', '1.375rem'];
	const HIT = 'rulebook-hit';

	const current = $derived(pages.find((p) => p.id === page) ?? pages[0]);
	const q = $derived(needle(query));
	const found = $derived(sections.filter((s) => s.shown).length);
	const toc = $derived(sections.length >= TOC_MIN);
	const activeSection = $derived(
		sections.find((s) => s.id === reading && s.shown) ?? sections.find((s) => s.shown) ?? null
	);
	const activeIndex = $derived(
		activeSection ? sections.findIndex((s) => s.id === activeSection.id) : -1
	);

	// The browser's back closes the book: opening it adds a history entry (shallow, so the table's
	// own back guard is not asked), closing it any other way takes that entry off again.
	let pushed = false;
	let sawPush = false;
	$effect(() => {
		if (inline || !dialog) return;
		if (open && !dialog.open) {
			dialog.showModal();
			dialog.focus();
			if (!pushed) {
				pushed = true;
				sawPush = false;
				pushState('', { ...nav.state, rulebook: true });
			}
		} else if (!open && dialog.open) dialog.close();
	});
	$effect(() => {
		const there = (nav.state as { rulebook?: boolean }).rulebook === true;
		if (there && pushed) sawPush = true;
		else if (!there && pushed && sawPush) {
			pushed = false;
			sawPush = false;
			open = false;
		}
	});
	function closed() {
		open = false;
		tocOpen = false;
		sizing = false;
		if (pushed) {
			pushed = false;
			sawPush = false;
			history.back();
		}
		onclose?.();
	}

	/** Reads the headings, hides the rules the search misses and lights its words. */
	function read() {
		const el = body;
		if (!el) return;
		const next = [...el.querySelectorAll<HTMLElement>('.rules > section')].map((s, i) => {
			const h = s.querySelector('h3');
			if (h) {
				h.id ||= `${uid}-${current?.id ?? 'p'}-s${i}`;
				// numbered here, not by a CSS counter: a rule the search hides keeps its number
				h.dataset.n = String(i + 1);
			}
			const shown = holds(s.textContent ?? '', q);
			s.hidden = !shown;
			return { id: h?.id ?? '', title: h?.textContent?.trim() ?? '', shown };
		});
		const same =
			next.length === sections.length &&
			next.every((s, i) => s.id === sections[i].id && s.shown === sections[i].shown);
		if (!same) sections = next.filter((s) => s.id);
		light(el);
	}
	function light(el: HTMLElement) {
		const reg = globalThis.CSS?.highlights;
		if (!reg) return;
		if (!q) return void reg.delete(HIT);
		const ranges: Range[] = [];
		const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
		for (let n = walk.nextNode(); n; n = walk.nextNode()) {
			for (const at of hits(n.textContent ?? '', q)) {
				const r = new Range();
				r.setStart(n, at);
				r.setEnd(n, at + q.length);
				ranges.push(r);
			}
		}
		reg.set(HIT, new Highlight(...ranges));
	}

	$effect(() => {
		if (!(open || inline) || !body) return;
		void current;
		const el = body;
		tick().then(read);
		// The rules may load after the book opens, and live pages change while it is open.
		const watch = new MutationObserver(read);
		watch.observe(el, { childList: true, subtree: true, characterData: true });
		return () => watch.disconnect();
	});
	// a new search: read again, and start at the top
	$effect(() => {
		void q;
		untrack(read);
		if (!inline) body?.scrollTo({ top: 0 });
	});
	$effect(() => () => globalThis.CSS?.highlights?.delete(HIT));

	function turnTo(id: string) {
		page = id;
		tocOpen = false;
		if (!inline) body?.scrollTo({ top: 0 });
	}

	/** The rule being read: the last heading at or above the top of the page. */
	function spy() {
		const el = body;
		if (!el) return;
		const top = inline ? 80 : el.getBoundingClientRect().top + 24;
		let at = sections.find((s) => s.shown)?.id ?? '';
		for (const s of sections) {
			const h = s.shown ? document.getElementById(s.id) : null;
			if (h && h.getBoundingClientRect().top <= top) at = s.id;
		}
		// at the very end the last rule may never reach the top: it is the one being read
		const doc = document.documentElement;
		const [y, seen, all] = inline
			? [scrollY, innerHeight, doc.scrollHeight]
			: [el.scrollTop, el.clientHeight, el.scrollHeight];
		const last = sections.findLast((s) => s.shown);
		if (last && y > 0 && y + seen >= all - 4) at = last.id;
		if (at === reading) return;
		reading = at;
		// keep the lit entry in view in the contents (the phone's row scrolls sideways)
		tocEl?.querySelector(`[data-id="${CSS.escape(at)}"]`)?.scrollIntoView({
			block: 'nearest',
			inline: 'nearest'
		});
	}

	async function openFind() {
		finding = true;
		sizing = false;
		await tick();
		field?.focus();
	}
	function toggleFind() {
		if (finding && !query) finding = false;
		else void openFind();
	}

	function jump(id: string) {
		reading = id;
		tocOpen = false;
		document.getElementById(id)?.scrollIntoView({
			behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
			block: 'start'
		});
	}

	function keys(e: KeyboardEvent) {
		const typing = (e.target as HTMLElement).closest('input, textarea, [contenteditable]');
		if (e.key === '/' && !typing) {
			e.preventDefault();
			void openFind();
		} else if (e.key === 'Escape' && typing && (query || finding)) {
			// the first Esc clears and folds the search, the next closes the book
			e.preventDefault();
			query = '';
			finding = false;
		}
	}
</script>

{#snippet book()}
	<div class="book" class:embedded={inline}>
		<header class="head">
			{#if crest}<div class="crest" aria-hidden="true">{@render crest()}</div>{/if}
			<div class="min-w-0 flex-1">
				<p class="label">{kicker}</p>
				<svelte:element this={inline ? 'h1' : 'h2'} class="title" id="{uid}-title">
					{game}
				</svelte:element>
			</div>
			{#if pages.length > 1}
				<Segmented
					class="tabs"
					options={pages.map((p) => ({ value: p.id, label: p.label }))}
					value={current?.id ?? ''}
					onchange={turnTo}
					kind="tabs"
					label="{game} pages"
				/>
			{/if}
			<div class="tools">
				<button
					class="tool"
					class:on={finding}
					onclick={toggleFind}
					aria-label="Find in the rules"
					aria-expanded={finding}
					title="Find (/)"
				>
					<Icon name="search" size={20} />
				</button>
				<div class="size">
					<button
						class="tool"
						class:on={sizing}
						onclick={() => (sizing = !sizing)}
						aria-label="Text size"
						aria-expanded={sizing}
					>
						Aa
					</button>
					{#if sizing}
						<div class="size-menu" role="group" aria-label="Text size">
							<button
								class="tool"
								disabled={prefs.rulesSize === 0}
								onclick={() => setRulesSize(prefs.rulesSize - 1)}
								aria-label="Smaller text"
							>
								A−
							</button>
							<button
								class="tool big"
								disabled={prefs.rulesSize === 2}
								onclick={() => setRulesSize(prefs.rulesSize + 1)}
								aria-label="Larger text"
							>
								A+
							</button>
						</div>
					{/if}
				</div>
				{#if !inline}
					<button class="tool" onclick={closed} aria-label="Close">
						<Icon name="close" size={22} />
					</button>
				{/if}
			</div>
		</header>
		{#if subbar}
			<div class="subbar">{@render subbar()}</div>
		{/if}
		{#if finding || q}
			<div class="bar">
				<label class="find">
					<Icon name="search" size={18} />
					<input
						bind:this={field}
						bind:value={query}
						type="search"
						placeholder="Find in the rules"
						aria-label="Find in the rules"
						enterkeyhint="search"
					/>
					{#if q}
						<span class="count" aria-live="polite">
							{found ? `${found} ${found === 1 ? 'rule' : 'rules'}` : 'Nothing'}
						</span>
					{/if}
				</label>
			</div>
		{/if}
		<div class="main" class:no-toc={!toc}>
			{#if toc}
				<div class="toc-wrap">
					<button
						type="button"
						class="toc-toggle"
						aria-expanded={tocOpen}
						onclick={() => (tocOpen = !tocOpen)}
					>
						<span class="toc-toggle-left">
							{#if activeSection}
								<span class="n">{activeIndex + 1}</span>
								<span class="truncate">{activeSection.title}</span>
							{:else}
								<span>Contents</span>
							{/if}
						</span>
						<span class="toc-toggle-right">
							<span class="toc-label">Jump to</span>
							<span class="toc-chev" class:open={tocOpen} aria-hidden="true">
								<Icon name="chevron" size={18} />
							</span>
						</span>
					</button>
					<nav class="toc" class:open={tocOpen} aria-label="Contents" bind:this={tocEl}>
						{#each sections as s, i (s.id)}
							{#if s.shown}
								<button
									type="button"
									class="chip"
									data-id={s.id}
									class:now={reading === s.id}
									aria-current={reading === s.id ? 'location' : undefined}
									onclick={() => jump(s.id)}
								>
									<span class="n">{i + 1}</span>
									<span class="chip-title">{s.title}</span>
								</button>
							{/if}
						{/each}
					</nav>
				</div>
			{/if}
			<div
				bind:this={body}
				class="body rb-body"
				style="--rules-size: {SIZES[prefs.rulesSize]}"
				onscroll={spy}
				role={pages.length > 1 ? 'tabpanel' : undefined}
				aria-label={pages.length > 1 ? current?.label : undefined}
			>
				{#if q && !found}
					<p class="none">Nothing on this page mentions “{query.trim()}”.</p>
				{/if}
				{#if current}{@render current.body()}{:else}{@render children?.()}{/if}
			</div>
		</div>
		<Deco part="rule" />
	</div>
{/snippet}

<svelte:window onscroll={inline ? spy : undefined} onkeydown={open || inline ? keys : undefined} />

{#if inline}
	{@render book()}
{:else}
	<dialog
		bind:this={dialog}
		class="rulebook"
		aria-labelledby="{uid}-title"
		tabindex="-1"
		onclose={closed}
		onclick={(e) => e.target === dialog && closed()}
	>
		{@render book()}
	</dialog>
{/if}

<style>
	.rulebook {
		margin: auto;
		width: min(calc(100vw - 2rem), 68rem);
		height: auto;
		max-height: min(92dvh, 62rem);
		max-width: none;
		padding: 0;
		border: 2px solid var(--rule);
		border-radius: 0.875rem;
		background: var(--surface);
		color: var(--ink);
		box-shadow: 6px 6px 0 var(--shadow-ink);
		overflow: hidden;
	}
	/* the page is the table theme's (--rule-*), whatever ink the table around it uses */
	.book {
		--surface: var(--rule-bg);
		--surface-2: var(--rule-card);
		--sunken: var(--rule-card);
		--bg: var(--rule-bg);
		--ink: var(--rule-ink);
		--ink-soft: var(--rule-soft);
		--ink-faint: var(--rule-soft);
		--line: var(--rule-line);
		--line-strong: var(--rule-line);
		--accent: var(--rule-accent);
		--accent-ink: var(--rule-accent-ink);
		--accent-soft: var(--rule-card);
		background: var(--surface);
		color: var(--ink);
		/* the zine's type whatever the table around it uses */
		font-family: var(--font-sans);
	}
	.rulebook:focus {
		outline: none;
	}
	.rulebook::backdrop {
		background: rgb(8 9 12 / 0.6);
	}
	.book {
		position: relative;
		display: flex;
		flex-direction: column;
		max-height: inherit;
		min-height: 0;
		overflow: hidden;
	}
	.subbar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.4rem 0.5rem;
		padding: 0.55rem 1rem;
		border-bottom: 1px solid var(--line);
		background: color-mix(in srgb, var(--surface-2) 55%, var(--surface));
	}
	.head {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 0.75rem;
		padding: 0.75rem 1rem;
		border-bottom: 2px solid var(--rule);
	}
	.head :global(.label) {
		font-family: var(--font-mono);
		font-size: 0.7rem;
		font-weight: 700;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}
	.head :global(.tabs) {
		flex: 0 1 14rem;
		min-width: 10rem;
	}
	.tools {
		display: flex;
		gap: 0.35rem;
	}
	.tool {
		display: grid;
		width: 2.75rem;
		height: 2.75rem;
		place-items: center;
		border: 2px solid var(--rule);
		border-radius: 0.5rem;
		background: var(--surface);
		font-weight: 800;
		color: var(--ink);
		box-shadow: 2px 2px 0 var(--shadow-ink);
		cursor: pointer;
	}
	.tool:hover:not(:disabled),
	.tool.on {
		background: var(--surface-2);
	}
	.tool:active:not(:disabled) {
		box-shadow: none;
		translate: 1px 1px;
	}
	.tool:disabled {
		opacity: 0.4;
		cursor: default;
	}
	.tool:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 1px;
	}
	.tool.big {
		font-size: 1.2rem;
	}
	.size {
		position: relative;
	}
	.size-menu {
		position: absolute;
		top: calc(100% + 0.35rem);
		right: 0;
		z-index: 2;
		display: flex;
		gap: 0.35rem;
		border: 2px solid var(--rule);
		border-radius: 0.5rem;
		background: var(--surface);
		padding: 0.35rem;
		box-shadow: 3px 3px 0 var(--shadow-ink);
	}
	.crest {
		flex: none;
		display: grid;
		place-items: center;
	}
	.title {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-family: var(--font-brand);
		font-size: 1.75rem;
		font-weight: 800;
		letter-spacing: -0.02em;
		line-height: 1.1;
	}
	/* the search, under the header while it is open */
	.bar {
		display: flex;
		padding: 0.6rem 1rem;
		border-bottom: 1px solid var(--line);
	}
	.find {
		display: flex;
		flex: 1 1 14rem;
		align-items: center;
		gap: 0.5rem;
		min-height: 2.75rem;
		max-width: 32rem;
		border: 2px solid var(--rule);
		border-radius: 0.5rem;
		background: var(--surface);
		padding: 0 0.75rem;
		color: var(--ink-soft);
	}
	.find:focus-within {
		outline: 2px solid var(--accent);
		outline-offset: 1px;
	}
	.find input {
		min-width: 0;
		flex: 1;
		background: none;
		font-size: 1rem;
		color: var(--ink);
		outline: none;
	}
	.find input::placeholder {
		color: var(--ink-soft);
	}
	.count {
		flex: none;
		font-size: 0.875rem;
		font-weight: 600;
	}
	.main {
		display: grid;
		flex: 1;
		min-height: 0;
		grid-template-rows: auto minmax(0, 1fr);
		overflow: hidden;
	}
	.toc-wrap {
		border-bottom: 1px solid var(--line);
		background: var(--surface);
	}
	.toc-toggle {
		display: flex;
		width: 100%;
		min-height: 2.75rem;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		padding: 0.45rem 1rem;
		font-size: 0.9375rem;
		font-weight: 550;
		color: var(--ink);
		text-align: left;
		cursor: pointer;
	}
	.toc-toggle-left {
		display: flex;
		min-width: 0;
		flex: 1;
		align-items: center;
		gap: 0.5rem;
	}
	.toc-toggle-right {
		display: inline-flex;
		flex: none;
		align-items: center;
		gap: 0.25rem;
		font-size: 0.8125rem;
		font-weight: 600;
		color: var(--ink-soft);
	}
	.toc-chev {
		display: inline-flex;
		transition: transform 0.16s var(--ease-out);
	}
	.toc-chev.open {
		transform: rotate(180deg);
	}
	.toc {
		display: none;
		flex-direction: column;
		gap: 0.2rem;
		max-height: min(46dvh, 18rem);
		overflow-x: hidden;
		overflow-y: auto;
		border-top: 1px solid var(--line);
		padding: 0.5rem 0.75rem 0.75rem;
		scrollbar-width: thin;
	}
	.toc.open {
		display: flex;
	}
	.body {
		min-height: 0;
		overflow-x: hidden;
		overflow-y: auto;
		padding: 1.25rem 1rem 2rem;
		overscroll-behavior: contain;
	}
	.no-toc {
		grid-template-rows: minmax(0, 1fr);
	}
	.none {
		margin-bottom: 1rem;
		color: var(--ink-soft);
	}
	.chip {
		display: flex;
		width: 100%;
		align-items: center;
		gap: 0.5rem;
		min-height: 2.75rem;
		border-radius: 0.65rem;
		background: none;
		padding: 0.35rem 0.6rem;
		font-size: 0.9375rem;
		font-weight: 550;
		text-align: left;
		color: var(--ink);
		cursor: pointer;
	}
	.chip:hover {
		background: var(--surface-2);
	}
	.chip.now {
		background: var(--ink);
		color: var(--surface);
		font-weight: 700;
	}
	.chip.now .n {
		border-color: var(--surface);
		color: var(--surface);
	}
	.chip-title {
		min-width: 0;
		flex: 1;
	}
	.n {
		display: grid;
		flex-shrink: 0;
		place-items: center;
		width: 1.6rem;
		height: 1.6rem;
		border: 1.5px solid var(--rule);
		border-radius: 0.3rem;
		font-family: var(--font-mono);
		font-size: 0.75rem;
		font-weight: 800;
		color: var(--ink);
	}
	@media (min-width: 768px) {
		.head {
			padding: 0.85rem 1.5rem;
		}
		.subbar {
			padding: 0.55rem 1.5rem;
		}
		.bar {
			padding: 0.6rem 1.5rem;
		}
		.main {
			grid-template-columns: 15rem minmax(0, 1fr);
			grid-template-rows: minmax(0, 1fr);
		}
		.no-toc {
			grid-template-columns: minmax(0, 1fr);
		}
		.toc-wrap {
			display: flex;
			min-height: 0;
			flex-direction: column;
			border-right: 1px solid var(--line);
			border-bottom: 0;
		}
		.toc-toggle {
			display: none;
		}
		.toc {
			display: flex;
			flex: 1;
			max-height: none;
			gap: 0.15rem;
			border-top: 0;
			padding: 1rem 0.6rem;
		}
		.body {
			padding: 1.75rem 2.5rem 3rem;
		}
	}
	/* phones: the whole screen, rising from the bottom */
	@media (max-width: 767.98px) {
		.rulebook {
			width: 100%;
			height: 100dvh;
			max-height: 100dvh;
			border: 0;
			border-radius: 0;
			box-shadow: none;
		}
		.rulebook .book {
			height: 100%;
			padding-top: env(safe-area-inset-top);
		}
		.title {
			font-size: 1.375rem;
		}
		.head :global(.tabs) {
			order: 3;
			flex: 1 1 100%;
		}
		.find {
			max-width: none;
		}
	}
	/* inline (`/rules`): the page scrolls, the contents stay beside it */
	.embedded {
		height: auto;
		max-height: none;
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--surface);
		overflow: visible;
	}
	.embedded .main {
		overflow: visible;
	}
	.embedded .body {
		overflow: visible;
	}
	/* the contents stay in view while the page scrolls: a jump bar on top on phones, a column beside */
	.embedded .toc-wrap {
		position: sticky;
		top: 0;
		z-index: 1;
	}
	@media (min-width: 768px) {
		.embedded .toc-wrap {
			align-self: start;
			max-height: 100dvh;
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		.rulebook[open] {
			animation: pop 0.2s var(--ease-out);
		}
		@media (max-width: 767.98px) {
			.rulebook[open] {
				animation: rise 0.26s var(--ease-out);
			}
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
</style>
