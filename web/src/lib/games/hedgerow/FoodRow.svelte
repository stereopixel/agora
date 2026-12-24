<!-- Your food, one place each, always in the same order. The ones you may give or gain now are
     buttons with the moving edge. -->
<script lang="ts">
	import type { Food, Purse } from '#lib/engine/hedgerow.js';
	import { FOODS } from '#lib/engine/hedgerow.js';
	import ActMark from '#lib/design/ActMark.svelte';
	import Sign from './Sign.svelte';

	interface Props {
		food: Purse;
		lit: ReadonlySet<Food>;
		/** Picked to keep. */
		on?: readonly Food[];
		/** Leaving to pay for a bird. */
		paying?: Purse | null;
		onfood: (f: Food) => void;
	}
	let { food, lit, on = [], paying = null, onfood }: Props = $props();
</script>

<div class="foods" data-tut="food">
	{#each FOODS as f, i (f)}
		{@const can = lit.has(f)}
		{@const out = paying?.[i] ?? 0}
		<button
			class="food num"
			class:none={!food[i] && !can}
			class:out={out > 0}
			class:on={on.includes(f)}
			disabled={!can}
			onclick={() => onfood(f)}
			data-food={f}
			data-tut="food:{f}"
			aria-label="{food[i]} {f}{can ? ': pick it' : ''}"
		>
			<Sign of={f} size={1.7} /><b>{food[i]}</b>
			{#if out}<i>−{out}</i>{/if}
			{#if can}<ActMark radius={9} inset={0} still={on.includes(f)} />{/if}
		</button>
	{/each}
</div>

<style>
	.foods {
		display: grid;
		grid-template-columns: repeat(5, minmax(0, 1fr));
		gap: 0.3rem;
	}
	.food {
		position: relative;
		display: flex;
		min-height: 2.75rem;
		align-items: center;
		justify-content: center;
		gap: 0.15rem;
		border: 1.5px solid var(--line);
		border-radius: 0.6rem;
		background: color-mix(in srgb, var(--hg-paper) 86%, var(--hg-ink));
		color: var(--hg-ink);
		font-size: 1rem;
	}
	@media (min-width: 768px) and (max-width: 1199px) {
		.food {
			font-size: 0.8rem;
		}
	}
	.food b {
		font-size: 1.15rem;
		font-weight: 800;
	}
	.none :global(.sign) {
		opacity: 0.6;
		filter: grayscale(0.7);
	}
	.food:enabled {
		border-color: transparent;
		background: var(--hg-paper);
		cursor: pointer;
	}
	.food.on {
		background: var(--hg-now);
	}
	.out {
		border-color: var(--accent);
	}
	i {
		position: absolute;
		top: -0.45rem;
		right: -0.2rem;
		border-radius: 99px;
		background: var(--accent);
		padding: 0 0.35rem;
		color: var(--accent-ink);
		font-size: 0.8125rem;
		font-style: normal;
		font-weight: 800;
	}
</style>
