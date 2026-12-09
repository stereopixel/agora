<!--
	A row of a track on a plate (M16 table standard): "Mills 0 1 2 3 3 4", with the spaces already
	used filled in the seat's colour and the next one ringed. Numbers in the sans: never the pixel
	font.
-->
<script lang="ts">
	interface Props {
		label: string;
		/** What each space shows (points, "+2", a cost). */
		cells: (string | number)[];
		/** How many spaces are used (filled). */
		used: number;
		/** The fill colour (a token): the seat's. */
		colour: string;
		/** Ink on the fill. */
		onColour?: string;
		/** What a filled space means, for screen readers ("built"). */
		usedWord?: string;
		class?: string;
	}
	let {
		label,
		cells,
		used,
		colour,
		onColour = 'var(--on-plate)',
		usedWord = 'used',
		class: klass = ''
	}: Props = $props();
</script>

<div
	class="row {klass}"
	style="--fill: {colour}; --on-fill: {onColour}"
	role="group"
	aria-label="{label}: {used} of {cells.length} {usedWord}{used < cells.length
		? `, next ${cells[used]}`
		: ''}"
>
	<span class="label" aria-hidden="true">{label}</span>
	<span class="cells" aria-hidden="true" style="--n: {cells.length}">
		{#each cells as c, i (i)}
			<span class:used={i < used} class:next={i === used}>{c}</span>
		{/each}
	</span>
</div>

<style>
	.row {
		display: grid;
		grid-template-columns: minmax(4.5rem, auto) 1fr;
		align-items: center;
		gap: 0.5rem;
		font-size: 0.8125rem;
	}
	.label {
		color: var(--on-plate-soft);
	}
	.cells {
		display: grid;
		grid-template-columns: repeat(var(--n), minmax(0, 1fr));
		gap: 3px;
	}
	.cells span {
		display: grid;
		height: 1.4rem;
		place-items: center;
		border: 1px solid var(--plate-line);
		border-radius: 3px;
		background: var(--plate-sunk);
		font-size: 0.78rem;
		font-weight: 750;
		font-variant-numeric: tabular-nums;
		color: var(--on-plate-soft);
	}
	.cells .used {
		border-color: transparent;
		background: var(--fill);
		color: var(--on-fill);
	}
	.cells .next {
		border: 2px solid var(--on-plate-hot);
		color: var(--on-plate);
	}
</style>
