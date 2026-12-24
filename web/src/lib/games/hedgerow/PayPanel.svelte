<!-- How you pay for the bird you are playing, when there is more than one way: over the shared row, which has
     nothing to do then. The Play button is in the bar. -->
<script lang="ts">
	import type { Purse } from '#lib/engine/hedgerow.js';
	import { bird } from './data.js';
	import Cost from './Cost.svelte';
	import { each } from './moves.svelte.js';
	import Sign from './Sign.svelte';

	interface Props {
		id: number;
		ways: readonly Purse[];
		way: number;
		eggs: number;
		onway: (i: number) => void;
	}
	let { id, ways, way, eggs, onway }: Props = $props();
	const words = (w: Purse) => each(w).join(', ') || 'nothing';
</script>

<div class="pay" data-tut="pay">
	<p>
		<b>{bird(id).name}</b>
		<span class="cost"><Cost of={bird(id)} /></span>
		{#if eggs}
			<span>
				and {eggs}<Sign of="egg" />
				<span class="note">Tap another bird to take an egg from it instead.</span>
			</span>
		{/if}
	</p>
	{#if ways.length > 1}
		<div class="ways" role="radiogroup" aria-label="Pay with">
			{#each ways.slice(0, 12) as w, i (i)}
				<button
					role="radio"
					aria-checked={i === way}
					aria-label={words(w)}
					onclick={() => onway(i)}
				>
					{#each each(w) as f, k (k)}<Sign of={f} size={1.5} />{/each}
				</button>
			{/each}
		</div>
	{/if}
</div>

<style>
	.pay {
		pointer-events: auto;
		position: absolute;
		z-index: 3;
		inset: 0.4rem 0.4rem auto;
		display: flex;
		height: calc((100% - 3.7rem) * 0.294);
		flex-direction: column;
		justify-content: center;
		gap: 0.4rem;
		border: 2px solid var(--hg-ink);
		border-radius: 0.7rem;
		background: var(--hg-paper);
		padding: 0.4rem 0.8rem;
		color: var(--hg-ink);
	}
	p {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0 0.7rem;
	}
	b {
		font: 800 1.1rem/1.2 var(--font-brand);
	}
	.cost {
		font-size: 1.1rem;
	}
	.note {
		margin-left: 0.4rem;
		font-size: 0.8125rem;
	}
	.ways {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem;
	}
	button {
		display: inline-flex;
		min-width: 2.75rem;
		min-height: 2.75rem;
		align-items: center;
		justify-content: center;
		gap: 0.1rem;
		border: 1.5px solid color-mix(in srgb, var(--hg-ink) 40%, transparent);
		border-radius: 0.6rem;
		padding: 0 0.5rem;
	}
	button[aria-checked='true'] {
		border: 2.5px solid var(--accent);
		background: color-mix(in srgb, var(--accent) 12%, var(--hg-paper));
	}
	@media (max-width: 767px) {
		.pay {
			height: auto;
			min-height: calc((100% - 4rem) / 4);
		}
	}
</style>
