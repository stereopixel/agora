<!--
	The decision in front of you: the move waiting for your confirm, over the chooser it was picked
	from or the terms you are composing. Its buttons are in the prompt bar, right by it.
-->
<script lang="ts">
	import ConfirmCard from '#lib/design/ConfirmCard.svelte';
	import type { PublicView } from '#lib/engine/driftwake.js';
	import { currentContract } from '../plan.js';
	import type { Planner } from '../turn/planner.svelte.js';
	import Chooser from './Chooser.svelte';
	import Terms from './Terms.svelte';

	interface Props {
		plan: Planner;
		pub: PublicView | null;
		me: number;
		name: (seat: number) => string;
		busy: boolean;
		/** There is room for a line each. */
		roomy: boolean;
	}
	let { plan, pub, me, name, busy, roomy }: Props = $props();
	const negotiatedContract = $derived(pub ? currentContract(pub) : null);
</script>

{#if plan.move}<div class="w-full"><ConfirmCard move={plan.move} {roomy} /></div>{/if}

{#if plan.composing && negotiatedContract !== null && pub}
	<Terms
		contractId={negotiatedContract}
		missionLeader={pub.missionLeader}
		{me}
		seats={pub.seats}
		{name}
		onchange={plan.offer}
	/>
{:else if plan.shown}
	<Chooser chooser={plan.shown} {busy} picked={plan.draft?.action} onpick={plan.press} />
{/if}
