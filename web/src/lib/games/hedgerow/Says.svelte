<!-- Words with the pictures of things among them. -->
<script lang="ts">
	import Sign from './Sign.svelte';
	import type { Piece } from './text.js';

	let { says }: { says: readonly Piece[] } = $props();
	/** No space before a comma, a colon or the like. */
	const tight = (p: Piece | undefined) => typeof p === 'string' && /^[:;,?]/.test(p);
</script>

{#each says as p, i (i)}{#if typeof p === 'string'}{p}{:else}<Sign of={p.sign} named />{/if}{tight(
		says[i + 1]
	)
		? ''
		: ' '}{/each}
