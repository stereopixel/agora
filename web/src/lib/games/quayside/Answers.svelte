<!-- The bar's answers: keep your deeds, trade or be done, build. -->
<script lang="ts">
	import Icon from '#lib/design/Icon.svelte';
	import PromptAction from '#lib/design/PromptAction.svelte';
	import StagedActions from '#lib/design/StagedActions.svelte';
	import type { Action } from '#lib/engine/quayside.js';
	import type { Building } from './building.svelte.js';
	import type { Keeping } from './keeping.svelte.js';
	import type { Trade } from './trade.svelte.js';

	interface Props {
		phase: string;
		/** How many deeds you keep this year. */
		keep: number;
		keeping: Keeping;
		building: Building;
		trade: Trade;
		busy: boolean;
		send: (action: Action) => unknown;
	}
	let { phase, keep, keeping, building, trade, busy, send }: Props = $props();
</script>

{#if phase === 'keeping' && keeping.can}
	<StagedActions
		label={`Keep ${keeping.staged.size}/${keep}`}
		disabled={keeping.staged.size !== keep || busy}
		onconfirm={() => keeping.send()}
		onundo={keeping.staged.size ? () => keeping.staged.undo() : null}
	/>
{:else if phase === 'building' && building.can}
	<StagedActions
		label={building.plan.size ? 'Done' : 'Build nothing'}
		disabled={busy}
		onconfirm={() => building.send()}
		onundo={building.plan.size || building.picking ? () => building.undo() : null}
	/>
{:else if phase === 'trading' && !trade.done}
	<div class="flex items-center gap-2">
		<button
			class="btn-ghost h-11 min-w-11 justify-center px-3"
			disabled={busy}
			onclick={() => trade.start()}
		>
			<Icon name="swap" size={16} /><span class="@max-md:sr-only">Make an offer</span>
		</button>
		<PromptAction
			label="Done"
			tut="trading-done"
			disabled={busy}
			onclick={() => send({ type: 'done' })}
		/>
	</div>
{/if}
