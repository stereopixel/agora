<!-- One bird's card, for the rulebook. -->
<script lang="ts">
	import BirdCard from './BirdCard.svelte';
	import { RULES } from './data.js';

	let { name }: { name: string } = $props();
	const id = $derived(RULES.birds.findIndex((b) => b.name === name));
</script>

<span class="sample"><BirdCard {id} whole /></span>

<style>
	.sample {
		display: block;
		width: 10.5rem;
	}
</style>
