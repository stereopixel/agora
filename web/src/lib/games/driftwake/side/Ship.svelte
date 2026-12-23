<!--
	Your ship: its four sockets, each part with what it does. A part you can use now carries the
	moving dashes and is used from here.
-->
<script lang="ts">
	import type { SeatView } from '#lib/engine/driftwake.js';
	import ShipPartCard from '../ShipPartCard.svelte';
	import { RULES } from '../data.js';
	import type { Planner } from '../turn/planner.svelte.js';

	let { mine, plan }: { mine: SeatView; plan: Planner } = $props();
</script>

<ul class="ship" data-tut="my-ship">
	{#each { length: RULES.sockets } as _, i (i)}
		{@const id = mine.shipParts[i] ?? null}
		<li data-socket={i} data-part={id}>
			<ShipPartCard
				{id}
				on={id !== null && plan.picked.part === id}
				lit={id !== null && plan.usable(id)}
				onclick={id !== null && plan.usable(id) ? () => plan.tapPart(id) : undefined}
			/>
		</li>
	{/each}
</ul>

<style>
	.ship {
		/* no painting to show: just its colour above the words */
		--card-window: 0.2rem;
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 0.45rem;
	}
</style>
