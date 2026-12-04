<!-- The year, on a card that floats over the board: the years passed, this one, and your colour. -->
<script lang="ts">
	import SeatMark from '#lib/design/SeatMark.svelte';

	interface Props {
		/** 0-based. */
		year: number;
		years: number;
		me: number;
		/** On one line, where height is dear (a phone). */
		row?: boolean;
	}
	let { year, years, me, row = false }: Props = $props();
</script>

<div class="card" class:row>
	<span class="head">
		<span>Year</span>
		<span class="lots">Your lots <SeatMark seat={me} size={11} /></span>
	</span>
	<ol class="years" aria-label="Year {year + 1} of {years}">
		{#each { length: years }, i (i)}
			<li
				class:past={i < year}
				class:now={i === year}
				aria-current={i === year ? 'step' : undefined}
			>
				{i + 1}
			</li>
		{/each}
	</ol>
</div>

<style>
	.card {
		display: inline-flex;
		flex-direction: column;
		gap: 0.5rem;
		border-radius: 0.9rem;
		background: var(--surface);
		padding: 0.7rem 0.85rem 0.85rem;
		color: var(--ink);
		box-shadow: var(--shadow-float);
	}
	.head {
		display: flex;
		align-items: center;
		gap: 1rem;
		font-size: 1rem;
		font-weight: 700;
		color: var(--ink-soft);
	}
	.lots {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		margin-left: auto;
		font-size: 0.85rem;
		font-weight: 500;
	}
	/* on one line: "Year", the years, your colour */
	.card.row {
		display: flex;
		width: 100%;
		flex-direction: row;
		align-items: center;
		gap: 0.5rem;
		padding: 0.45rem 0.6rem;
	}
	.row .head {
		display: contents;
	}
	.row .head > span {
		font-size: 0.8rem;
		font-weight: 700;
		color: var(--ink-soft);
	}
	.row .years {
		order: 1;
	}
	.row .lots {
		order: 2;
	}
	.years {
		display: flex;
		align-items: center;
		gap: 0.35rem;
	}
	.row .years {
		gap: 0.2rem;
	}
	.years li {
		display: grid;
		width: 2.4rem;
		height: 2.4rem;
		place-items: center;
		border-radius: 999px;
		border: 1.5px solid var(--line-strong);
		color: var(--ink-soft);
		font-size: 1.05rem;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}
	.row .years li {
		width: 1.85rem;
		height: 1.85rem;
		font-size: 0.9rem;
	}
	.years li.past {
		border-color: transparent;
		background: var(--line-strong);
		color: var(--ink);
	}
	.years li.now {
		border: 3px solid var(--ink);
		background: var(--surface-2);
		color: var(--ink);
		font-weight: 800;
	}
</style>
