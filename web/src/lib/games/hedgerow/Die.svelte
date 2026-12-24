<!-- A die of the birdfeeder: a food, or two of which its taker picks one. -->
<script lang="ts">
	import type { Face } from '#lib/engine/hedgerow.js';
	import ActMark from '#lib/design/ActMark.svelte';
	import { foodsOf } from './data.js';
	import Sign from './Sign.svelte';

	let {
		face,
		lit = false,
		on = false,
		onclick
	}: { face: Face; lit?: boolean; on?: boolean; onclick?: () => void } = $props();
	const foods = $derived(foodsOf(face));
	const label = $derived(foods.join(' or '));
</script>

<svelte:element
	this={onclick ? 'button' : 'span'}
	role={onclick ? undefined : 'img'}
	class="die"
	class:two={foods.length > 1}
	class:on
	aria-label={onclick ? `Take the ${label}` : label}
	data-die={face}
	data-tut="die:{face}"
	{onclick}
>
	{#each foods as f (f)}<Sign of={f} size={1} />{/each}
	{#if lit}<ActMark radius={8} inset={1} still={on} />{/if}
</svelte:element>

<style>
	.die {
		position: relative;
		display: grid;
		width: var(--die, clamp(2.4rem, 3.2vw, 3rem));
		aspect-ratio: 1;
		flex: none;
		place-items: center;
		border: 2px solid var(--hg-ink);
		border-radius: 0.5rem;
		background: var(--hg-paper);
		font-size: calc(var(--die, clamp(2.4rem, 3.2vw, 3rem)) * 0.72);
		line-height: 1;
	}
	.two {
		grid-template-columns: 1fr 1fr;
		font-size: calc(var(--die, clamp(2.4rem, 3.2vw, 3rem)) * 0.46);
		background: linear-gradient(135deg, var(--hg-paper) 50%, var(--hg-paper-2) 50%);
	}
	.two > :global(.sign:first-child) {
		align-self: start;
	}
	.two > :global(.sign:nth-child(2)) {
		align-self: end;
	}
	.on {
		background: var(--accent-soft);
	}
	button.die:hover {
		filter: brightness(1.05);
	}
</style>
