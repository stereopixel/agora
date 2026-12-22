<!--
	The year, as a slim M16 `plate` pill centred along the top of the town stage:
	clears the entire left side of the board and keeps vertical keep-out minimal.
-->
<script lang="ts">
	interface Props {
		/** 0-based. */
		year: number;
		years: number;
	}
	let { year, years }: Props = $props();
</script>

<div class="year-pill plate" data-tut="year-pill" aria-label="Year {year + 1} of {years}">
	<span class="label">Year</span>
	<span class="short" aria-hidden="true">{year + 1}/{years}</span>
	<ol class="years">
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
	.year-pill {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.3rem 0.65rem;
		border-radius: 999px;
	}
	.label {
		font-family: var(--font-mono);
		font-size: 0.75rem;
		font-weight: 700;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--on-plate-soft);
	}
	.short {
		display: none;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
	}
	/* a phone's header: "Year 3/6" */
	@media (max-width: 639px) {
		.years {
			display: none !important;
		}
		.short {
			display: inline;
		}
	}
	.years {
		display: flex;
		align-items: center;
		gap: 0.25rem;
	}
	.years li {
		display: grid;
		width: 1.55rem;
		height: 1.55rem;
		place-items: center;
		border-radius: 999px;
		border: 1.5px solid var(--plate-line);
		background: var(--plate-sunk);
		color: var(--on-plate-soft);
		font-size: 0.82rem;
		font-weight: 650;
		font-variant-numeric: tabular-nums;
		line-height: 1;
	}
	.years li.past {
		border-color: transparent;
		background: var(--plate-2);
		color: var(--on-plate-soft);
	}
	.years li.now {
		border: 2px solid var(--on-plate-hot);
		background: var(--on-plate-hot);
		color: var(--plate);
		font-weight: 800;
	}
</style>
