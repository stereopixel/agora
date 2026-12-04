<!--
	The decision in front of you, on the board right above the prompt and its buttons (`over` the
	mat below the board, or over the prompt beside a column mat).
-->
<script lang="ts">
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
	<div class="decision mx-auto mb-2 flex w-full max-w-2xl flex-col gap-1.5 overflow-y-auto">
		<Choosing {plan} {pub} {me} {name} {busy} {roomy} />
	</div>
{/if}

<style>
	.decision {
		max-height: min(24rem, 48vh);
		border-radius: 1rem;
		border: 1px solid var(--line);
		background: var(--surface);
		padding: 0.4rem;
		color: var(--ink);
		box-shadow: var(--shadow-float);
	}
</style>
