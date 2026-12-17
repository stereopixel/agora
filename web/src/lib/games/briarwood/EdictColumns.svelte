<!--
	The Edict as four columns, left to right, each with its Stewards and the cards added to it. The
	column being carried out is ringed and cards already done are dimmed; planned cards show as
	ghosts. `compact` for an opponent's mat: suits only, so nothing is cut to a letter or two.
-->
<script lang="ts">
	import { tooltip } from '#lib/design/tooltip.js';
	import CardFace from './CardFace.svelte';
	import { COLUMN_NAME, cardOf } from './data.js';
	import { resolvingColumn, stillToDo, type EdictProps } from './edict.js';
	import { STEWARD_HELP, cardHelp, columnHelp } from './explain.js';
	import SuitGlyph from './SuitGlyph.svelte';

	let {
		edict,
		turn = null,
		plan = [],
		oncolumn,
		compact = false
	}: EdictProps & { compact?: boolean } = $props();
	const resolving = $derived(resolvingColumn(turn));
	const todo = (col: EdictProps['edict'][number]['column'], card: number | null) =>
		stillToDo(turn, col, card);
</script>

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
</style>
