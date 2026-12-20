<!-- A card from your hand, opened: what it does, and crafting or playing it when you can. -->
<script lang="ts">
	import ReadCard from '../ReadCard.svelte';
	import CardFace from './CardFace.svelte';
	import type { Planner } from './turn/planner.svelte.js';

	let { p }: { p: Planner } = $props();
</script>

{#if p.reading && p.readDef}
	{@const def = p.readDef}
	{#snippet card()}<CardFace face={p.reading!.face} />{/snippet}
	<ReadCard
		bind:open={() => p.reading !== null, (v) => (p.reading = v ? p.reading : null)}
		name={def.name}
		face={card}
		why={p.readWhy}
		verb={def.kind.type === 'dominance' ? 'Play' : 'Craft'}
		playable={def.kind.type !== 'ambush'}
		hideBlocked
		busy={p.busy}
		onplay={p.playRead}
	/>
{/if}
