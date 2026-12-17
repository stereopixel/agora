<!-- A card from your hand, opened: what it does, and crafting or playing it when you can. -->
<script lang="ts">
	import ReadCard from '../ReadCard.svelte';
	import CardFace from './CardFace.svelte';
	import { SUIT_NAME, cardText, costText } from './data.js';
	import type { Planner } from './turn/planner.svelte.js';
	import { readWhen } from './turn/reading.js';

	let { p }: { p: Planner } = $props();
</script>

{#if p.reading && p.readDef}
	{@const def = p.readDef}
	{#snippet card()}<CardFace face={p.reading!.face} />{/snippet}
	<ReadCard
		bind:open={() => p.reading !== null, (v) => (p.reading = v ? p.reading : null)}
		name={def.name}
		kind="{SUIT_NAME[def.suit]} card · craft cost: {costText(def.cost)}"
		text={cardText(def)}
		when={readWhen(def, p.faction)}
		color="var(--bw-{def.suit})"
		face={card}
		why={p.readWhy}
		verb={def.kind.type === 'dominance' ? 'Play' : 'Craft'}
		playable={def.kind.type !== 'ambush'}
		hideBlocked
		busy={p.busy}
		onplay={p.playRead}
	/>
{/if}
