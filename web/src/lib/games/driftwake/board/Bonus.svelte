<!-- The bonus card you are looking at, over the table. -->
<script lang="ts">
	import type { PublicView } from '#lib/engine/driftwake.js';
	import CardFace from '../CardFace.svelte';
	import ShipPartCard from '../ShipPartCard.svelte';

	let { pub, me, bottom }: { pub: PublicView; me: number; bottom: number } = $props();
</script>

{#if pub.bonus && pub.bonus[0] === me && (pub.bonus[1] !== null || pub.bonus[2])}
	<div
		class="bonus pointer-events-none absolute right-3 w-56"
		style:bottom="{bottom + 12}px"
		aria-hidden="true"
	>
		{#if pub.bonus[1] !== null}
			<ShipPartCard id={pub.bonus[1]} />
		{:else if pub.bonus[2]}
			<div class="w-28"><CardFace face={pub.bonus[2].face} /></div>
		{/if}
	</div>
{/if}
