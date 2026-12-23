<!-- Choosing your monument's side: both, each with its stages, each one button. -->
<script lang="ts">
	import ActMark from '#lib/design/ActMark.svelte';
	import type { CityView } from '#lib/engine/colossi.js';
	import MonumentView from './MonumentView.svelte';

	interface Props {
		city: CityView;
		seat: number;
		tight?: boolean;
		/** Chosen: the others still are. */
		chosen: number | null;
		onpick?: (side: number) => void;
	}
	let { city, seat, tight = false, chosen, onpick }: Props = $props();
</script>

<div class="sides" data-tut="sides">
	{#each ['Day', 'Night'] as name, side (name)}
		<button
			disabled={!onpick}
			class:on={chosen === side}
			class:dim={chosen !== null && chosen !== side}
			aria-label="The {name.toLowerCase()} side"
			onclick={() => onpick?.(side)}
		>
			<b>{name}</b>
			<MonumentView city={{ ...city, side }} {seat} size={tight ? 17 : 26} big={!tight} whole />
			{#if onpick}<ActMark radius={12} inset={0} long />{/if}
		</button>
	{/each}
</div>

<style>
	.sides {
		display: grid;
		min-height: 0;
		height: 100%;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.7rem;
	}
	button {
		position: relative;
		display: grid;
		min-height: 0;
		grid-template-rows: auto minmax(0, 1fr);
		gap: 0.3rem;
		border-radius: 0.8rem;
		background: var(--surface);
		padding: 0.5rem;
		text-align: left;
	}
	button > :global(.monument) {
		width: 100%;
		height: 100%;
		max-width: 42rem;
	}
	b {
		font: 800 1.05rem/1.1 var(--font-brand);
	}
	.on {
		outline: 3px solid var(--accent);
	}
	.dim {
		opacity: 0.55;
	}
</style>
