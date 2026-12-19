<!-- The Dispatch as your table plays it: what can be tapped and what is in hand, above your mat. -->
<script lang="ts">
	import type { PublicView } from '#lib/engine/driftwake.js';
	import type { Look } from '../look/look.svelte.js';
	import type { Planner } from '../turn/planner.svelte.js';
	import Board from './Board.svelte';

	interface Props {
		plan: Planner;
		look: Look;
		pub: PublicView;
		me: number;
		name: (seat: number) => string;
		rolling: number | null;
		/** Room kept clear below for the prompt. */
		bottom: number;
	}
	let { plan, look, pub, me, name, rolling, bottom }: Props = $props();
</script>

<div class="stage-box absolute inset-0">
	<div class="scroll absolute inset-x-0 top-0 overflow-auto" style:bottom="{bottom}px">
		<Board
			{pub}
			{me}
			{name}
			contracts={plan.targets.contracts}
			contract={plan.picked.contract}
			oncontract={plan.tapContract}
			armory={plan.targets.armory}
			armoryPick={plan.picked.armory}
			onarmory={plan.tapArmory}
			crew={plan.targets.crew}
			crewPick={plan.picked.crew}
			oncrew={plan.tapCrew}
			merc={plan.targets.merc}
			mercPick={plan.picked.merc}
			onmerc={plan.tapMerc}
			{rolling}
			onread={look.read}
			onpiles={() => look.openPile(me)}
		/>
	</div>
</div>

<style>
	/* Full constant stage box: board & card sizes stay invariant when bottom drawers open/close. */
	.stage-box {
		container: stage / size;
	}
</style>
