<!--
	The bar's buttons, every answer the table asks of you: the move waiting for its confirm, or the
	one next step of the phase. The next step is loud only when nothing better is left to do.
-->
<script lang="ts">
	import PromptAction from '#lib/design/PromptAction.svelte';
	import StagedActions from '#lib/design/StagedActions.svelte';
	import type { PublicView } from '#lib/engine/taproom.js';
	import { loose, ofType, spilt } from '../plan.js';
	import type { Planner } from '../planner.svelte.js';
	import { affordable, placeable } from '../words.js';

	interface Props {
		plan: Planner;
		pub: PublicView;
		me: number;
		busy: boolean;
		wide: boolean;
	}
	let { plan, pub, me, busy, wide }: Props = $props();
	/** A die or a place is in hand: the bar only says where it goes. */
	const holding = $derived(plan.die !== null || plan.aim !== null);
	const p = $derived(pub.players[me]);
	const toPlace = $derived(placeable({ pub, me, legal: plan.legal }));
	const left = $derived(loose(p).length);
	const toCollect = $derived(ofType(plan.legal, 'remove').length);
	const spare = $derived(affordable(plan.legal).length > 0);
</script>

{#if plan.myMove || plan.collecting}
	<div class="flex shrink-0 items-center justify-end gap-2 pe-1.5">
		{#if plan.staged}
			<StagedActions
				label={plan.staged.label}
				disabled={busy}
				undo="cancel"
				onundo={() => plan.cancel()}
				onconfirm={() => plan.confirm()}
			/>
		{:else if plan.ways}
			<PromptAction label="Cancel" quiet onclick={() => plan.cancel()} />
			{#each plan.ways as w (w.label)}
				<PromptAction label={w.label} disabled={busy} onclick={() => plan.send(w.action)} />
			{/each}
		{:else if pub.phase === 'draw'}
			{#if p.counterGuests > 0}
				<PromptAction
					label={wide ? 'Draw again' : 'Redraw'}
					tut="redo"
					quiet
					disabled={busy}
					onclick={() => plan.send({ type: 'redo' })}
				/>
			{/if}
			<PromptAction
				label={wide ? 'Keep them' : 'Keep'}
				tut="keep"
				disabled={busy}
				onclick={() => plan.send({ type: 'keep' })}
			/>
		{:else if pub.phase === 'draft'}
			<PromptAction
				label={plan.pick === null ? 'Take it' : `Take the ${pub.coasters[me][plan.pick]}`}
				tut="prompt-confirm"
				disabled={busy || plan.pick === null}
				onclick={() => plan.take()}
			/>
		{:else if holding}
			<PromptAction label="Put it back" quiet onclick={() => plan.clear()} />
		{:else if pub.phase === 'plan'}
			<PromptAction
				label={!left
					? wide
						? 'Ready to serve'
						: 'Ready'
					: wide
						? `Start, leave ${left}`
						: 'Start'}
				tut="ready"
				quiet={toPlace > 0}
				disabled={busy}
				onclick={() => plan.send({ type: 'ready' })}
			/>
		{:else if pub.phase === 'serve' && plan.moving}
			<PromptAction
				label="Done"
				disabled={busy}
				onclick={() => {
					plan.clear();
					plan.moving = false;
				}}
			/>
		{:else if pub.phase === 'serve'}
			{#if plan.canMove && !plan.collecting}
				<PromptAction
					label={wide ? 'Move dice' : 'Move'}
					tut="move"
					quiet
					disabled={busy}
					onclick={() => {
						plan.clear();
						plan.moving = true;
					}}
				/>
			{/if}
			{#if p.denied > 0}
				<PromptAction
					label={wide ? 'Keep them all' : 'Keep all'}
					tut="skip-denied"
					quiet
					disabled={busy}
					onclick={() => plan.send({ type: 'skip' })}
				/>
			{:else if toCollect || plan.collecting}
				<PromptAction
					label={plan.improveFirst.length && wide ? 'Collect the rest' : 'Collect all'}
					tut="collect"
					big={wide}
					quiet={plan.improveFirst.length > 0}
					disabled={busy || plan.collecting}
					onclick={() => plan.collectAll()}
				/>
			{:else}
				<PromptAction
					label={spilt(p) ? 'Close anyway' : wide ? 'Close for tonight' : 'Close'}
					tut="done"
					quiet={spare}
					disabled={busy}
					onclick={() => plan.send({ type: 'done' })}
				/>
			{/if}
		{/if}
	</div>
{/if}
