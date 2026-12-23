<!-- What a bird costs: its foods, "or" between them when any one will do. -->
<script lang="ts">
	import { FOODS } from '#lib/engine/hedgerow.js';
	import type { Bird } from './data.js';
	import Sign from './Sign.svelte';

	let { of }: { of: Bird } = $props();
	const foods = $derived(FOODS.flatMap((f, i) => Array.from({ length: of.cost[i] }, () => f)));
	const any = $derived(of.cost[5]);
</script>

<span class="foods">
	{#each foods as f, i (i)}{#if of.either && i}<i>or</i>{/if}<Sign of={f} named />{/each}
	{#if any}<b class="any" title="Any food" aria-label="{any} of any food">
			{any > 1 ? any : ''}?
		</b>{/if}
	{#if !foods.length && !any}<i>free</i>{/if}
</span>

<style>
	.foods {
		display: inline-flex;
		align-items: center;
		gap: 0.1em;
	}
	i {
		font-size: 0.8em;
		font-style: normal;
		font-weight: 600;
	}
	.any {
		display: grid;
		width: 1.25em;
		height: 1.25em;
		place-items: center;
		border: 1.5px solid currentColor;
		border-radius: 50%;
		font-size: 0.82em;
		line-height: 1;
	}
</style>
