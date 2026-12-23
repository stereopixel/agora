<!--
	The Edict as one row per column, cards as chips with their suit and full name (M16: your column
	and mat, where four columns would cut names to a letter). The column being carried out is
	ringed and cards already done are dimmed; planned cards show as ghosts.
-->
<script lang="ts">
	import { tooltip } from '#lib/design/tooltip.js';
	import { COLUMN_NAME, cardOf } from './data.js';
	import { resolvingColumn, stillToDo, type EdictProps } from './edict.js';
	import { STEWARD_HELP, cardHelp, columnHelp } from './explain.js';
	import SuitGlyph from './SuitGlyph.svelte';

	let { edict, turn = null, plan = [], oncolumn }: EdictProps = $props();
	const resolving = $derived(resolvingColumn(turn));
	const todo = (col: EdictProps['edict'][number]['column'], card: number | null) =>
		stillToDo(turn, col, card);
</script>

<ol class="flex flex-col gap-1" aria-label="The Edict">
	{#each edict as col, i (col.column)}
		{@const done = resolving > i}
		{@const now = resolving === i}
		<li class="column row" class:now class:done aria-current={now ? 'step' : undefined}>
			{#if oncolumn}
				<button
					class="btn-secondary h-11 px-2 text-sm font-semibold"
					data-tut="edict-col:{col.column}"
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
		border-radius: 3px;
		background: var(--accent);
		padding: 0 0.3rem;
		color: var(--accent-ink);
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
