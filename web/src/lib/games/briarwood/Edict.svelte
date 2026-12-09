<!--
	The Eyrie Dynasties's Edict (RULES.md R7.5.2): four columns, left to right, each with its Stewards
	and the cards added to it. While the Eyrie resolves it, the column being carried out is ringed
	and cards already done are dimmed. Planned cards (not yet sent) show as ghosts. `compact` for
	an opponent's mat.
-->
<script lang="ts">
	import type { Eyrie, EdictAdd, EdictView, Turn } from '#lib/engine/briarwood.js';
	import { COLUMN_NAME, LORD_NAME, LORD_TEXT } from './data.js';
	import { tooltip } from '#lib/design/tooltip.js';
	import CardFace from './CardFace.svelte';
	import { STEWARD_HELP, cardHelp, columnHelp } from './explain.js';
	import SuitGlyph from './SuitGlyph.svelte';
	import { cardOf } from './data.js';

	interface Props {
		edict: EdictView[];
		eyrie: Eyrie;
		/** The Eyrie's turn, while it is in its Day. */
		turn?: Turn | null;
		plan?: EdictAdd[];
		compact?: boolean;
		/** The lord and its rule above the columns. */
		lordLine?: boolean;
		/** Tapping a column (to add the picked card to it). */
		oncolumn?: (column: EdictView['column']) => void;
		/**
		 * One row per column, cards as chips with their suit and full name (M16: your column and
		 * mat, where four columns would cut names to a letter).
		 */
		rows?: boolean;
	}
	let {
		edict,
		eyrie,
		turn = null,
		plan = [],
		compact = false,
		lordLine = true,
		oncolumn,
		rows = false
	}: Props = $props();
	const resolving = $derived(turn?.stage.type === 'day' ? turn.column : -1);
	const todo = (col: EdictView['column'], card: number | null) =>
		!!turn?.todo.some((s) => s.column === col && s.card === card);
</script>

<div class="flex flex-col gap-1.5 text-xs">
	{#if eyrie.lord && !compact && lordLine}
		<p>
			<b>{LORD_NAME[eyrie.lord]}</b>: {LORD_TEXT[eyrie.lord].text}
			{#if eyrie.spent.length}<span class="text-ink-soft">
					Disgraced: {eyrie.spent.map((l) => LORD_NAME[l]).join(', ')}.
				</span>{/if}
		</p>
	{/if}
	{#if rows}
		<ol class="flex flex-col gap-1" aria-label="The Edict">
			{#each edict as col, i (col.column)}
				{@const done = resolving > i}
				{@const now = resolving === i}
				<li class="column row" class:now class:done aria-current={now ? 'step' : undefined}>
					{#if oncolumn}
						<button
							class="btn-secondary h-11 px-2 text-sm font-semibold"
							onclick={() => oncolumn(col.column)}
						>
							+ {COLUMN_NAME[col.column]}
						</button>
					{:else}
						<span class="name" {@attach tooltip(columnHelp(col.column))}>
							{COLUMN_NAME[col.column]}{#if done}<span aria-hidden="true">{' ✓'}</span>{/if}
							{#if now}<span class="now-tag">now</span>{/if}
						</span>
					{/if}
					<span class="chips">
						{#each Array.from({ length: col.stewards }) as _, k (k)}
							<span
								{@attach tooltip(STEWARD_HELP)}
								class="chip"
								class:spent={now && !todo(col.column, null)}
							>
								<svg viewBox="-12 -12 24 24" class="size-4" aria-hidden="true">
									<SuitGlyph suit="bird" x={0} y={0} r={11} />
								</svg>
								Steward
							</span>
						{/each}
						{#each col.cards as c (c.card)}
							{@const d = c.face === null ? undefined : cardOf(c.face)}
							<span
								class="chip"
								class:spent={now && !todo(col.column, c.card)}
								{@attach tooltip(c.face === null ? '' : cardHelp(c.face))}
							>
								{#if d}
									<svg viewBox="-12 -12 24 24" class="size-4" aria-hidden="true">
										<SuitGlyph suit={d.suit} x={0} y={0} r={11} />
									</svg>
									{d.name}
								{/if}
							</span>
						{/each}
						{#each plan.filter((p) => p.column === col.column) as p (p.card)}
							{@const d = cardOf(p.face)}
							<span class="chip ghost">
								{#if d}
									<svg viewBox="-12 -12 24 24" class="size-4" aria-hidden="true">
										<SuitGlyph suit={d.suit} x={0} y={0} r={11} />
									</svg>
									{d.name}
								{/if}
							</span>
						{/each}
						{#if !col.stewards && !col.cards.length && !plan.some((p) => p.column === col.column)}
							<span class="text-ink-soft">empty</span>
						{/if}
					</span>
				</li>
			{/each}
		</ol>
	{:else}
		<ol class="grid grid-cols-4 gap-1" aria-label="The Edict">
			{#each edict as col, i (col.column)}
				{@const done = resolving > i}
				{@const now = resolving === i}
				<li
					class="column flex min-w-0 flex-col gap-1 rounded-md {compact
						? 'p-0.5 text-[0.7rem]'
						: 'p-1'}"
					class:now
					class:done
				>
					{#if oncolumn}
						<button
							class="btn-secondary aria-pressed:border-accent aria-pressed:bg-accent/15 h-11 w-full px-1 text-xs font-semibold"
							onclick={() => oncolumn(col.column)}
						>
							+ {COLUMN_NAME[col.column]}
						</button>
					{:else}
						<span class="truncate font-semibold" {@attach tooltip(columnHelp(col.column))}>
							{COLUMN_NAME[col.column]}
						</span>
					{/if}
					{#if compact}
						<!-- another's Edict: suits only, so nothing is cut to a letter or two -->
						<span class="flex flex-wrap items-center justify-center gap-1">
							{#if col.stewards}
								<span
									{@attach tooltip(STEWARD_HELP)}
									class="steward grid size-6 place-items-center rounded-full font-semibold tabular-nums"
									class:spent={now && !todo(col.column, null)}
								>
									<span aria-hidden="true">{col.stewards}</span>
									<span class="sr-only">{col.stewards} stewards</span>
								</span>
							{/if}
							{#each col.cards as c (c.card)}
								{@const d = c.face === null ? undefined : cardOf(c.face)}
								<span
									class:spent={now && !todo(col.column, c.card)}
									{@attach tooltip(c.face === null ? '' : cardHelp(c.face))}
								>
									{#if d}
										<svg viewBox="-12 -12 24 24" class="size-6" aria-hidden="true">
											<SuitGlyph suit={d.suit} x={0} y={0} r={11} />
										</svg>
										<span class="sr-only">{d.name}</span>
									{/if}
								</span>
							{/each}
						</span>
					{/if}
					{#each Array.from({ length: compact ? 0 : col.stewards }) as _, k (k)}
						<span
							{@attach tooltip(STEWARD_HELP)}
							class="steward flex h-8 items-center truncate rounded-md px-1.5 font-semibold"
							class:spent={now && !todo(col.column, null)}
						>
							Steward
						</span>
					{/each}
					{#each compact ? [] : col.cards as c (c.card)}
						<div
							class:spent={now && !todo(col.column, c.card)}
							{@attach tooltip(c.face === null ? '' : cardHelp(c.face))}
						>
							<CardFace face={c.face} small />
						</div>
					{/each}
					{#each plan.filter((p) => p.column === col.column) as p (p.card)}
						<div class="ghost"><CardFace face={p.face} small /></div>
					{/each}
				</li>
			{/each}
		</ol>
	{/if}
</div>

<style>
	.column {
		background: var(--surface-2);
		border: 2px solid transparent;
	}
	.column.now {
		border-color: var(--accent);
	}
	.column.done {
		background: var(--sunken);
	}
	/* carried out this turn: struck through, still readable */
	.spent {
		text-decoration: line-through;
		filter: grayscale(1);
	}
	.steward {
		background: var(--bw-bird);
		color: white;
	}
	.ghost {
		outline: 2px dashed var(--accent);
		border-radius: 0.375rem;
	}
	.row {
		display: grid;
		grid-template-columns: 6.5rem minmax(0, 1fr);
		align-items: center;
		gap: 0.5rem;
		border-radius: 5px;
		padding: 0.3rem 0.5rem;
		font-size: 0.875rem;
	}
	.row .name {
		font-weight: 650;
	}
	.now-tag {
		margin-left: 0.3rem;
		color: var(--accent);
		font-size: 0.8125rem;
		font-weight: 750;
	}
	.chips {
		display: flex;
		min-width: 0;
		flex-wrap: wrap;
		gap: 0.3rem;
	}
	.chip {
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
		border-radius: 4px;
		background: var(--bw-card);
		color: var(--bw-card-ink);
		padding: 0.15rem 0.45rem 0.15rem 0.3rem;
		font-size: 0.8125rem;
		font-weight: 600;
	}
</style>
