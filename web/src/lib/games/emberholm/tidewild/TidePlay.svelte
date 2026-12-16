<!--
	Tidewild on the rulebook's Play page (`../Reference.svelte`): the scenario at this table, then the
	sea in short lines beside its painted pieces (a ship, the corsair, an ember vein, the mist).
-->
<script lang="ts">
	import {
		SCENARIOS,
		SCENARIO_RULES,
		SHIPS,
		STAGES,
		WALLS,
		LOOM_CLOTH,
		type Scenario
	} from '#lib/engine/tidewild.js';
	import { useArt } from '#lib/skins/art.js';
	import { paint } from '../paint.js';

	let { scenario, seat = 0 }: { scenario: Scenario; seat?: number } = $props();
	const art = useArt('emberholm');
	const s = $derived(SCENARIOS.find((x) => x.id === scenario));
	const r = $derived(SCENARIO_RULES[scenario]);
	const mist = $derived(scenario === 'fogbound');
	const GOAL_LINE = {
		weavers: `Looms hold ${LOOM_CLOTH} cloth: their number pays settlements beside them cloth, 2 a point`,
		kin: 'Kin wait at sea: the first ship on a side of their hex brings them home, 1 point',
		works: `With a building beside the works, build your next of ${STAGES} stages on your turn`,
		keeps: `Keeps have ${WALLS} walls: with a ship beside one, raid it once a turn; the last wall takes it`
	} as const;
</script>

<section>
	<h3>The sea · {s?.name}</h3>
	<div class="pics" aria-hidden="true">
		<img class="piece" src={paint.piece(art(), 'ship', seat)} alt="" />
		<img class="piece wide" src={paint.part(art(), 'corsair')} alt="" />
		<img class="tile" src={paint.land(art(), 'vein', 0)} alt="" />
		{#if mist}<img class="tile" src={paint.land(art(), 'mist', 0)} alt="" />{/if}
	</div>
	<ul>
		<li>
			<b>Ships</b> ({SHIPS} each) go on sides with sea, from your settlement, city or ship. Roads and
			ships join only at your own building
		</li>
		<li>Once a turn, sail the loose end of a line of ships elsewhere</li>
		<li><b>Ember veins</b> pay whatever resource their owner picks</li>
		<li>On a 7 or a knight move the robber or the <b>corsair</b>: it robs ships beside it</li>
		{#if mist}<li>Reach a corner of the <b>mist</b> to reveal what's under it</li>{/if}
		<li>
			<b>Landfall</b>: your first settlement on each new island, {r.landfall}
			{r.landfall === 1 ? 'point' : 'points'}
		</li>
		{#if r.goal}<li>{GOAL_LINE[r.goal]}</li>{/if}
	</ul>
</section>

<style>
	.pics {
		display: flex;
		align-items: flex-end;
		gap: 0.8em;
		margin-bottom: 0.6em;
	}
	.piece {
		height: 4em;
		width: auto;
	}
	.wide {
		height: 5em;
	}
	.tile {
		height: 4.6em;
		width: auto;
	}
</style>
