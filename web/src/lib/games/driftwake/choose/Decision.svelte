<!--
	The decision in front of you, floating over the board right above the prompt (`Stage.tray`
	beside a column mat, or `PlayerMat.float` below the board). Never takes layout space from the
	board.
-->
<script lang="ts">
	import ChoiceTray from '#lib/design/table/ChoiceTray.svelte';
	import type { PublicView } from '#lib/engine/driftwake.js';
	import type { Planner } from '../turn/planner.svelte.js';
	import Choosing from './Choosing.svelte';

	interface Props {
		plan: Planner;
		pub: PublicView | null;
		me: number;
		name: (seat: number) => string;
		busy: boolean;
		/** There is room for a line each in the confirm card. */
		roomy: boolean;
	}
	let { plan, pub, me, name, busy, roomy }: Props = $props();
</script>

{#if plan.move || plan.shown || plan.composing}
	<ChoiceTray>
		<Choosing {plan} {pub} {me} {name} {busy} {roomy} />
	</ChoiceTray>
{/if}
