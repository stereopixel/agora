<!--
	A game's rulebook, the frame every "How to play" can sit in. Over a table it is a large page
	(a full-screen sheet on phones, a wide dialog otherwise) that closes with Esc, the close button
	or the browser's back; on `/rules` it is the page itself (`inline`).

	- `pages` gives it tabs ("Play" for the quick reference, "Learn" for the rules); without them
	  it shows `children`.
	- The contents come from the page's own `h3`s (each `.rules > section` is one numbered rule);
	  the one being read is lit as you scroll.
	- Search hides the rules that don't mention the words and lights them where they do; `/`
	  focuses it, Esc clears it.
	- The text size (three steps) is remembered (`prefs.rulesSize`).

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
	}
	let {
		open = $bindable(false),
		inline = false,
		game,
		kicker = 'How to play',
		pages = [],
		page = $bindable(''),
		children,
		crest
	}: Props = $props();

	let dialog = $state<HTMLDialogElement>();
	let body = $state<HTMLElement>();
	let field = $state<HTMLInputElement>();
	let toc = $state<HTMLElement>();
	let sections = $state<{ id: string; title: string; shown: boolean }[]>([]);
	let reading = $state('');
	let query = $state('');
	const uid = $props.id();
	const SIZES = ['1.0625rem', '1.1875rem', '1.375rem'];
	const HIT = 'rulebook-hit';

	const current = $derived(pages.find((p) => p.id === page) ?? pages[0]);
	const q = $derived(needle(query));
	const found = $derived(sections.filter((s) => s.shown).length);

	// The browser's back closes the book: opening it adds a history entry (shallow, so the table's
	// own back guard is not asked), closing it any other way takes that entry off again.
	let pushed = false;
	$effect(() => {
		if (inline || !dialog) return;
		if (open && !dialog.open) {
			dialog.showModal();
			dialog.focus();
			if (!pushed) {
				pushed = true;
				pushState('', { ...nav.state, rulebook: true });
			}
		} else if (!open && dialog.open) dialog.close();
	});
	$effect(() => {
		const there = (nav.state as { rulebook?: boolean }).rulebook === true;
		if (!there && pushed) {
			pushed = false;
			open = false;
		}
	});
	function closed() {
		open = false;
		if (pushed) {
			pushed = false;
			history.back();
		}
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
		toc?.querySelector(`[data-id="${CSS.escape(at)}"]`)?.scrollIntoView({
			block: 'nearest',
			inline: 'nearest'
		});
	}

	function jump(id: string) {
		reading = id;
		document.getElementById(id)?.scrollIntoView({
			behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
			block: 'start'
		});
	}

	function keys(e: KeyboardEvent) {
		const typing = (e.target as HTMLElement).closest('input, textarea, [contenteditable]');
		if (e.key === '/' && !typing) {
			e.preventDefault();
			field?.focus();
		} else if (e.key === 'Escape' && typing && query) {
			// the first Esc clears the search, the next closes the book
			e.preventDefault();
			query = '';
		}
	}
</script>

{#snippet book()}
	<div class="book" class:embedded={inline}>
		<header class="head">
			{#if crest}<div class="crest" aria-hidden="true">{@render crest()}</div>{/if}
			<div class="min-w-0 flex-1">
				<p class="label">{kicker}</p>
				<h2 class="title" id="{uid}-title">{game}</h2>
			</div>
			<div class="flex items-center gap-1" role="group" aria-label="Text size">
				<button
					class="btn-secondary btn-sm size-btn text-sm"
					disabled={prefs.rulesSize === 0}
					onclick={() => setRulesSize(prefs.rulesSize - 1)}
					aria-label="Smaller text"
				>
					A−
				</button>
				<button
					class="btn-secondary btn-sm size-btn text-lg"
					disabled={prefs.rulesSize === 2}
					onclick={() => setRulesSize(prefs.rulesSize + 1)}
					aria-label="Larger text"
				>
					A+
				</button>
			</div>
			{#if !inline}
				<button class="btn-icon -mr-2" onclick={closed} aria-label="Close">
					<Icon name="close" size={24} />
				</button>
			{/if}
		</header>
		<div class="bar" class:tabbed={pages.length > 1}>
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
		<div class="main" class:no-toc={sections.length < 2}>
			{#if sections.length > 1}
				<nav class="toc" aria-label="Contents" bind:this={toc}>
					{#each sections as s, i (s.id)}
						{#if s.shown}
							<button
								class="chip"
								data-id={s.id}
								class:now={reading === s.id}
								aria-current={reading === s.id ? 'location' : undefined}
								onclick={() => jump(s.id)}
							>
								<span class="n">{i + 1}</span>{s.title}
							</button>
						{/if}
					{/each}
				</nav>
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
		height: min(94dvh, 64rem);
		max-height: 94dvh;
		max-width: none;
		padding: 0;
		border: 1px solid var(--line);
		border-radius: 1.25rem;
		background: var(--surface);
		color: var(--ink);
		box-shadow: var(--shadow-float);
		overflow: hidden;
	}
	.rulebook:focus {
		outline: none;
	}
	.rulebook::backdrop {
		background: rgb(8 9 12 / 0.6);
	}
	.book {
		display: flex;
		flex-direction: column;
		height: 100%;
		min-height: 0;
	}
	.head {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		padding: 0.75rem 1rem 0.5rem;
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
		font-family: var(--font-display);
		font-size: 1.625rem;
		font-weight: 650;
		line-height: 1.1;
	}
	.size-btn {
		width: 2.75rem;
		height: 2.75rem;
		padding: 0;
	}
	/* the tabs and the search, one row on wide screens, two on phones */
	.bar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 0.75rem;
		padding: 0.25rem 1rem 0.75rem;
		border-bottom: 1px solid var(--line);
	}
	.bar :global(.tabs) {
		flex: 0 1 16rem;
		min-width: 12rem;
	}
	.find {
		display: flex;
		flex: 1 1 14rem;
		align-items: center;
		gap: 0.5rem;
		min-height: 2.75rem;
		max-width: 26rem;
		border: 1px solid var(--line-strong);
		border-radius: 0.75rem;
		background: var(--surface-2);
		padding: 0 0.75rem;
		color: var(--ink-soft);
	}
	.tabbed .find {
		margin-left: auto;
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
	}
	.toc {
		display: flex;
		gap: 0.5rem;
		overflow-x: auto;
		border-bottom: 1px solid var(--line);
		padding: 0.6rem 1rem;
		scrollbar-width: thin;
	}
	.body {
		min-height: 0;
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
		display: inline-flex;
		flex-shrink: 0;
		align-items: center;
		gap: 0.5rem;
		min-height: 2.75rem;
		border-radius: 0.75rem;
		background: var(--surface-2);
		padding: 0 0.75rem 0 0.5rem;
		font-size: 0.9375rem;
		font-weight: 500;
		white-space: nowrap;
		text-align: left;
		color: var(--ink);
	}
	.chip.now {
		box-shadow: inset 0 0 0 2px var(--accent);
	}
	.n {
		display: grid;
		flex-shrink: 0;
		place-items: center;
		width: 1.5rem;
		height: 1.5rem;
		border-radius: 0.4rem;
		background: var(--accent-soft);
		font-size: 0.8rem;
		font-weight: 650;
		color: var(--accent);
	}
	@media (min-width: 768px) {
		.head {
			padding: 1rem 1.5rem 0.5rem;
		}
		.bar {
			padding: 0.25rem 1.5rem 0.85rem;
		}
		.main {
			grid-template-columns: 15rem minmax(0, 1fr);
			grid-template-rows: minmax(0, 1fr);
		}
		.no-toc {
			grid-template-columns: minmax(0, 1fr);
		}
		.toc {
			flex-direction: column;
			gap: 0.15rem;
			overflow-x: visible;
			overflow-y: auto;
			border-right: 1px solid var(--line);
			border-bottom: 0;
			padding: 1rem 0.6rem;
		}
		.chip {
			background: none;
			white-space: normal;
		}
		.chip:hover {
			background: var(--surface-2);
		}
		.chip.now {
			background: var(--accent-soft);
			box-shadow: none;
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
			padding-top: env(safe-area-inset-top);
		}
		.title {
			font-size: 1.375rem;
		}
		.bar :global(.tabs) {
			flex: 1 1 100%;
		}
		.find {
			max-width: none;
			margin-left: 0;
		}
	}
	/* inline (`/rules`): the page scrolls, the contents stay beside it */
	.embedded {
		height: auto;
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--surface);
	}
	.embedded .body {
		overflow: visible;
	}
	/* the contents stay in view while the page scrolls: a row on top on phones, a column beside */
	.embedded .toc {
		position: sticky;
		top: 0;
		z-index: 1;
		background: var(--surface);
	}
	@media (min-width: 768px) {
		.embedded .toc {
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
