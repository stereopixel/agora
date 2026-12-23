<!--
	A die: white ones come from the draft, the others are in a seat's colour. A button when it can
	be tapped (pick, place, collect), else a picture. `selected` rings it in the accent.
-->
<script lang="ts">
	import { seatVar } from '#lib/design/table/seats.js';

	interface Props {
		value: number;
		/** The seat whose colour it wears; null: a white die. */
		seat?: number | null;
		/** Edge in px; null: `--die` from around it. */
		size?: number | null;
		selected?: boolean;
		dim?: boolean;
		label?: string;
		onclick?: () => void;
		/** A small number under it: Dishwasher lifts it uses here. */
		boost?: number;
		/** Optional `data-tut` anchor for interactive tutorials. */
		tut?: string;
	}
	let {
		value,
		seat = null,
		size = 36,
		selected = false,
		dim = false,
		label = `Die showing ${value}`,
		onclick,
		boost = 0,
		tut
	}: Props = $props();
	const PIPS: Record<number, number[]> = {
		1: [4],
		2: [0, 8],
		3: [0, 4, 8],
		4: [0, 2, 6, 8],
		5: [0, 2, 4, 6, 8],
		6: [0, 2, 3, 5, 6, 8]
	};
	const cells = $derived(PIPS[value] ?? []);
	const style = $derived(
		`--s:${size === null ? 'var(--die)' : `${size}px`}; --c:${seat === null ? 'var(--tp-die)' : seatVar(seat)}; --p:${seat === null ? 'var(--tp-pip)' : seatVar(seat, 'on')}`
	);
</script>

{#snippet face()}
	<span class="face" class:selected class:dim>
		{#each { length: 9 } as _, i (i)}
			<span class="cell">
				{#if cells.includes(i)}<i></i>{/if}
			</span>
		{/each}
		{#if boost > 0}<b class="boost">+{boost}</b>{/if}
	</span>
{/snippet}

{#if onclick}
	<button
		type="button"
		class="die tap"
		{style}
		data-tut={tut}
		aria-label={label}
		aria-pressed={selected}
		{onclick}
	>
		{@render face()}
	</button>
{:else}
	<span class="die" {style} data-tut={tut} role="img" aria-label={label}>{@render face()}</span>
{/if}

<style>
	.die {
		display: inline-grid;
		flex: none;
		place-items: center;
		min-width: var(--s);
		min-height: var(--s);
	}
	.tap {
		cursor: pointer;
		background: none;
		border: 0;
		padding: 0;
	}
	.face {
		position: relative;
		display: grid;
		width: var(--s);
		height: var(--s);
		grid-template: repeat(3, 1fr) / repeat(3, 1fr);
		box-sizing: border-box;
		padding: calc(var(--s) * 0.12);
		border-radius: calc(var(--s) * 0.2);
		background: var(--c);
		box-shadow:
			inset 0 0 0 1px rgb(0 0 0 / 0.3),
			0 2px 0 rgb(0 0 0 / 0.35);
		transition: transform 0.12s;
	}
	.cell {
		display: grid;
		place-items: center;
	}
	i {
		width: 72%;
		height: 72%;
		border-radius: 50%;
		background: var(--p);
	}
	.selected {
		transform: translateY(-3px);
		box-shadow:
			0 0 0 3px var(--accent),
			0 3px 0 rgb(0 0 0 / 0.35);
	}
	.dim {
		opacity: 0.45;
	}
	.boost {
		position: absolute;
		top: -0.35rem;
		right: -0.3rem;
		border-radius: 999px;
		background: var(--tp-ink);
		padding: 0 0.25rem;
		font-size: 0.65rem;
		line-height: 1.1;
		color: var(--tp-paper);
	}
</style>
