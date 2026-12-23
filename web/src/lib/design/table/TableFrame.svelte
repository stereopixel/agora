<!--
	A table's layout (`docs/ui-standard.md`), inside `GameShell`.
	Every region is named (`data-region`) and sized up front, so nothing that opens (a trade, a
	picker, another sheet tab) moves or resizes another region; `scripts/stability.ts` checks it.

	Wide (landscape tablets and desktops, phone landscape):
	  ┌ me ──────┬ opponents ───────────────┐
	  │ head     ├ board ───────────────────┤
	  │ sections │  (overlay floats here)   │
	  ├──────────┴──────────────────────────┤
	  └ bar ────────────────────────────────┘
	Narrow (phones held upright): `you` and the opponents in a two-column grid, the board, then a
	thumb sheet with one tab per section (its body has one height whatever the tab), then the bar.
-->
<script lang="ts" module>
	export interface FrameSection {
		id: string;
		label: string;
		/** A count after the label ("Offers 2"); hidden at 0. */
		count?: number;
		/** A short note at the right of its heading ("+130k a year"). */
		note?: string;
		/** The note is a warning (a hand over its limit): red, and on a phone the tab says so. */
		warn?: string;
		/** No card or heading in the sidebar: the section draws its own. */
		bare?: boolean;
	}
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import Icon from '../Icon.svelte';
	import { compactLandscape, tableSideMat } from './placement.svelte.js';

	interface Props {
		/**
		 * The other players: a strip over the board (wide) or the grid's cells (narrow). `short`:
		 * a wide layout with little height (phone landscape): draw them compact.
		 */
		opponents: Snippet<[{ wide: boolean; short: boolean }]>;
		/** Narrow only: your own row, first in the grid, full width. */
		you?: Snippet;
		/** Wide only: your state card at the top of the sidebar (`short`: little height). */
		head: Snippet<[{ short: boolean }]>;
		/** What you hold and can do: stacked in the sidebar (wide), tabs in the sheet (narrow). */
		sections: FrameSection[];
		section: Snippet<[string]>;
		board: Snippet;
		/** The prompt and its answers. `short`: it sits under the sidebar, in its width. */
		bar: Snippet<[{ wide: boolean; short: boolean }]>;
		/**
		 * Wide only: the other players down the right edge instead of along the top. For a board
		 * that is taller than it is wide (a big map with five rivals), which height limits.
		 */
		rivals?: 'row' | 'column';
		/** Wide only: a roomier sidebar, for a hand of painted cards. */
		roomy?: boolean;
		/** The sheet's open tab (narrow). */
		tab?: string;
		/** Whether the wide layout is in use (read it to fit the board to it). */
		wide?: boolean;
	}
	let {
		opponents,
		you,
		head,
		sections,
		section,
		board,
		bar,
		rivals = 'row',
		roomy = false,
		tab = $bindable(''),
		wide = $bindable(false)
	}: Props = $props();

	$effect.pre(() => {
		wide = tableSideMat.current;
	});
	const current = $derived(sections.find((s) => s.id === tab) ?? sections[0]);
	/** The sheet folded to its tabs: the board takes the room (your choice, so not a shift). */
	let folded = $state(false);
	// the table opening a tab for you (an offer to answer) unfolds the sheet to show it
	let shownTab = tab;
	$effect(() => {
		if (tab !== shownTab) {
			shownTab = tab;
			folded = false;
		}
	});
	/**
	 * The bar's height, as `--table-bar-h` on the page: what floats over the table from outside it
	 * (the tutorial's coach card) sits above the bar, never over its answers.
	 */
	let barH = $state(0);
	$effect(() => {
		const root = document.documentElement.style;
		root.setProperty('--table-bar-h', `${barH}px`);
		return () => root.removeProperty('--table-bar-h');
	});
</script>

{#snippet title(s: FrameSection)}
	{s.label}{#if s.warn && !tableSideMat.current}<span class="count warn">
			{s.warn}
		</span>{/if}{#if s.count}<span class="count">{s.count}</span>{/if}
{/snippet}

{#if tableSideMat.current}
	{@const short = compactLandscape.current}
	<!-- short (phone landscape): the bar moves under the sidebar so the board keeps the height -->
	<div class="frame wide" class:short class:roomy class:column={rivals === 'column' && !short}>
		<aside class="me" data-region="me" aria-label="Your side of the table">
			<!-- short: the head scrolls with the rest, so your hand is never out of reach -->
			{#if !short}<div class="head">{@render head({ short })}</div>{/if}
			<div class="scroll">
				{#if short}<div class="head">{@render head({ short })}</div>{/if}
				{#each sections as s (s.id)}
					{#if s.bare}
						<section aria-label={s.label}>{@render section(s.id)}</section>
					{:else}
						<!-- each section a card: ruled, its heading a band over what it holds -->
						<section class="card" aria-label={s.label}>
							<h3 class="sec-head">
								<span>{@render title(s)}</span>
								{#if s.note}<span class="note" class:warn={s.warn}>{s.note}</span>{/if}
							</h3>
							<div class="card-body">{@render section(s.id)}</div>
						</section>
					{/if}
				{/each}
			</div>
		</aside>
		<div class="main">
			<div class="opps" data-region="opponents">
				{@render opponents({ wide: true, short })}
			</div>
			<div class="board" data-region="board">
				{@render board()}
			</div>
		</div>
		<div class="bar" data-region="bar" bind:offsetHeight={barH}>
			{@render bar({ wide: true, short })}
		</div>
	</div>
{:else}
	<div class="frame narrow">
		<div class="opps grid2" data-region="opponents">
			{#if you}<div class="you">{@render you()}</div>{/if}
			{@render opponents({ wide: false, short: false })}
		</div>
		<div class="board" data-region="board">
			{@render board()}
		</div>
		<div class="sheet" data-region="me">
			<div class="tabs" role="tablist" aria-label="Your side of the table">
				{#each sections as s (s.id)}
					<button
						role="tab"
						class="tab"
						aria-selected={!folded && current?.id === s.id}
						onclick={() => {
							tab = s.id;
							folded = false;
						}}
					>
						{@render title(s)}
					</button>
				{/each}
				<button
					class="tab fold"
					aria-label={folded ? 'Show your side' : 'Fold your side away'}
					aria-expanded={!folded}
					onclick={() => (folded = !folded)}
				>
					<span class="fold-mark" class:up={folded}><Icon name="chevron" size={18} /></span>
				</button>
			</div>
			{#if !folded && current}
				<div class="sheet-body" role="tabpanel" aria-label={current.label}>
					{@render section(current.id)}
				</div>
			{/if}
		</div>
		<div class="bar" data-region="bar" bind:offsetHeight={barH}>
			{@render bar({ wide: false, short: false })}
		</div>
	</div>
{/if}

<style>
	.frame {
		display: grid;
		min-height: 0;
		flex: 1;
	}
	.wide {
		grid-template-columns: var(--frame-side, clamp(16rem, 24.5vw, 22rem)) minmax(0, 1fr);
		grid-template-rows: minmax(0, 1fr) auto;
	}
	.wide.short .main {
		grid-row: 1 / -1;
		grid-column: 2;
	}
	/* one height whatever it holds, so the sidebar above it never changes */
	.wide.short .bar {
		grid-column: 1;
		height: var(--frame-short-bar, 12rem);
		overflow: hidden;
		padding: 0.25rem 0.25rem calc(0.4rem + env(safe-area-inset-bottom)) 0.5rem;
	}
	.wide.short .opps {
		padding-top: 0.35rem;
		padding-bottom: 0.35rem;
	}
	.roomy:not(.short) {
		--frame-side: clamp(18rem, 28vw, 25rem);
	}
	.wide.column .main {
		flex-direction: row-reverse;
	}
	.wide.column .opps {
		width: 14.5rem;
		grid-template-columns: minmax(0, 1fr);
		align-content: start;
		overflow-y: auto;
		padding: 0.5rem 0.75rem 0.5rem 0;
	}
	.wide.column .board {
		margin: 0.5rem 0.5rem 0 0.25rem;
	}
	.narrow {
		grid-template-columns: minmax(0, 1fr);
		grid-template-rows: auto minmax(0, 1fr) auto auto;
	}
	.me {
		display: flex;
		min-height: 0;
		flex-direction: column;
		gap: 0.6rem;
		padding: 0.5rem 0.5rem 0.5rem 0.75rem;
	}
	.scroll {
		display: flex;
		min-height: 0;
		flex: 1;
		flex-direction: column;
		gap: 0.6rem;
		overflow-y: auto;
		/* room for the cards' hard shadows */
		padding: 0.15rem 0.35rem 0.5rem 0.1rem;
	}
	.card {
		flex: none;
		border: var(--ui-w) solid var(--ui-panel-line);
		border-radius: var(--ui-radius-panel);
		background: var(--surface);
		box-shadow: var(--ui-panel-shadow);
	}
	.card-body {
		padding: 0.5rem;
	}
	.note {
		margin-left: auto;
		font-family: var(--font-sans);
		font-size: 0.78rem;
		font-weight: 800;
		letter-spacing: 0;
		text-transform: none;
		color: var(--ink);
		font-variant-numeric: tabular-nums;
	}
	.note.warn {
		border-radius: 0.3rem;
		background: var(--danger);
		padding: 0.05rem 0.4rem;
		color: var(--danger-ink);
	}
	.sec-head {
		display: flex;
		align-items: baseline;
		gap: 0.4rem;
		border-bottom: 1px solid var(--line);
		padding: 0.45rem 0.7rem 0.4rem;
		font-family: var(--font-mono, ui-monospace, monospace);
		font-size: 0.72rem;
		font-weight: 700;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		color: var(--ink-soft);
	}
	.count {
		margin-left: 0.3rem;
		border-radius: 0.3rem;
		background: var(--accent);
		padding: 0 0.3rem;
		color: var(--accent-ink);
		font-size: 0.68rem;
		letter-spacing: 0;
	}
	.count.warn {
		background: var(--danger);
		color: var(--danger-ink);
	}
	.main {
		display: flex;
		min-width: 0;
		min-height: 0;
		flex-direction: column;
	}
	.opps {
		flex: none;
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(10.5rem, 1fr));
		/* the cards in a row share one height: none sticks out when it holds more */
		align-items: stretch;
		gap: 0.5rem;
		padding: 0.5rem 0.75rem 0.5rem 0.25rem;
	}
	.board {
		position: relative;
		display: flex;
		min-height: 0;
		min-width: 0;
		flex: 1;
		flex-direction: column;
		overflow: hidden;
	}
	.wide .board {
		margin: 0 0.75rem 0 0.25rem;
		border-radius: 1rem;
	}

	/* a container: what's in it can fit its own width (`@max-md:` in a game's answers) */
	.bar {
		grid-column: 1 / -1;
		min-width: 0;
		container-type: inline-size;
		padding: 0.4rem 0.75rem calc(0.4rem + env(safe-area-inset-bottom));
	}
	.opps.grid2 {
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.375rem;
		padding: 0.375rem 0.5rem;
	}
	/* your row is full width when that leaves the grid even, else one cell like the others */
	.you:nth-last-child(odd) {
		grid-column: 1 / -1;
	}
	.you > :global(*) {
		width: 100%;
	}
	.sheet {
		display: flex;
		flex-direction: column;
		gap: 0.4rem;
		border-top: 1px solid var(--line);
		padding: 0.4rem 0.5rem 0;
	}
	.tabs {
		display: flex;
		gap: 0.25rem;
	}
	.tab {
		display: inline-flex;
		min-height: 2.75rem;
		flex: 1;
		align-items: center;
		justify-content: center;
		border-radius: 0.5rem;
		background: var(--surface-2);
		font-size: 0.82rem;
		font-weight: 650;
		color: var(--ink);
	}
	.tab[aria-selected='true'] {
		background: var(--ink);
		color: var(--bg);
	}
	.tab.fold {
		flex: 0 0 2.75rem;
	}
	.fold-mark {
		display: inline-flex;
		transition: rotate 0.15s;
	}
	.fold-mark.up {
		rotate: 180deg;
	}
	@media (prefers-reduced-motion: reduce) {
		.fold-mark {
			transition: none;
		}
	}
	.tab:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 1px;
	}
	/* one height whatever the tab: switching never moves the board */
	.sheet-body {
		height: var(--frame-sheet, clamp(6rem, 17dvh, 10rem));
		overflow-y: auto;
		padding: 0.1rem 0.1rem 0.25rem;
	}
	/* a tablet on its side, or a low window: closer together, so your side fits without a scroll */
	@media (min-width: 768px) and (max-height: 820px) {
		.roomy:not(.short) {
			--frame-side: clamp(20rem, 28vw, 25rem);
		}
		/* four rivals still share one row, so the board keeps its height */
		.wide:not(.short, .column) .opps {
			grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr));
		}
		.wide:not(.short) .me,
		.wide:not(.short) .scroll {
			gap: 0.4rem;
		}
		.wide:not(.short) .me {
			padding-block: 0.35rem 0.25rem;
		}
		.wide:not(.short) .scroll {
			padding-bottom: 0.3rem;
		}
		.wide:not(.short) .sec-head {
			padding: 0.2rem 0.6rem 0.15rem;
		}
		.wide:not(.short) .card-body {
			padding: 0.3rem 0.4rem;
		}
	}
</style>
