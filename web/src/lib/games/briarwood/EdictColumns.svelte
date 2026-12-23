<!--
	The Edict as four columns, left to right, each with its Stewards and the cards added to it. The
	column being carried out is ringed and cards already done are dimmed; planned cards show as
	ghosts.
-->
<script lang="ts">
	import { tooltip } from '#lib/design/tooltip.js';
	import CardFace from './CardFace.svelte';
	import { COLUMN_NAME } from './data.js';
	import { resolvingColumn, stillToDo, type EdictProps } from './edict.js';
	import { STEWARD_HELP, cardHelp, columnHelp } from './explain.js';

	let { edict, turn = null, plan = [], oncolumn }: EdictProps = $props();
	const resolving = $derived(resolvingColumn(turn));
	const todo = (col: EdictProps['edict'][number]['column'], card: number | null) =>
		stillToDo(turn, col, card);
</script>

<ol class="grid grid-cols-4 gap-1" aria-label="The Edict">
	{#each edict as col, i (col.column)}
		{@const done = resolving > i}
		{@const now = resolving === i}
		<li class="column flex min-w-0 flex-col gap-1 rounded-md p-1" class:now class:done>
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
			{#each Array.from({ length: col.stewards }) as _, k (k)}
				<span
					{@attach tooltip(STEWARD_HELP)}
					class="steward flex h-8 items-center truncate rounded-md px-1.5 font-semibold"
					class:spent={now && !todo(col.column, null)}
				>
					Steward
				</span>
			{/each}
			{#each col.cards as c (c.card)}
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
		color: var(--bw-on-cloth);
	}
	.ghost {
		outline: 2px dashed var(--accent);
		border-radius: 0.375rem;
	}
</style>
