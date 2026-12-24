<!-- What a bird of your hand still needs before it can be played. -->
<script lang="ts">
	import type { Need } from './needs.js';
	import Sign from './Sign.svelte';

	let { need }: { need: Exclude<Need, { type: 'ready' }> } = $props();
</script>

<span class="lacks">
	{#if need.type === 'full'}No space left
	{:else if need.type === 'eggs'}Needs {need.n}<Sign of="egg" named />
	{:else}Needs {#each need.foods as f, i (i)}{#if need.either && i}or{/if}<Sign
				of={f}
				named
			/>{/each}{#if need.any}{need.any} more{/if}{/if}
</span>

<style>
	.lacks {
		display: inline-flex;
		align-items: center;
		gap: 0.15rem;
		border: 1.5px solid var(--hg-ink);
		border-radius: 99px;
		background: var(--hg-paper);
		padding: 0.05rem 0.5rem;
		color: var(--hg-ink);
		font-size: 0.8125rem;
		font-weight: 750;
		white-space: nowrap;
	}
</style>
