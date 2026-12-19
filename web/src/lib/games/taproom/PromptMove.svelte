<!--
	The prompt bar's buttons: every answer to what is asked lives here and nowhere else. The turn's
	bonus choices, keep or redo the draw, take the picked die, ready, and while serving the move in
	hand to confirm (or the ways to do it) and End turn.
-->
<script lang="ts">
	import PromptAction from '#lib/design/PromptAction.svelte';
	import StagedActions from '#lib/design/StagedActions.svelte';
	import { TILE_NAME, type PublicView } from '#lib/engine/taproom.js';
	import { TURN_TRACK } from './data.js';
	import { ofType } from './plan.js';
	import type { Planner } from './planner.svelte.js';

	interface Props {
		plan: Planner;
		pub: PublicView;
		me: number;
		busy: boolean;
	}
	let { plan, pub, me, busy }: Props = $props();

	const p = $derived(pub.players[me]);
	const legal = $derived(plan.legal);
	const options = $derived(TURN_TRACK[pub.turn - 1]?.options);
	const coaster = $derived(pub.coasters[me] ?? []);
</script>

{#if plan.myMove}
	{#if pub.phase === 'bonus'}
		{#if options}
			{#each options as text, i (i)}
				<PromptAction
					label={text}
					tut={`bonus:${i}`}
					disabled={busy}
					onclick={() => plan.send({ type: 'choose', option: i })}
				/>
			{/each}
		{:else}
			{#each ofType(legal, 'freeUpgrade') as a (a.tile)}
				<PromptAction
					label={TILE_NAME[a.tile]}
					tut={`free-upgrade:${a.tile}`}
					disabled={busy}
					onclick={() => plan.send({ type: 'freeUpgrade', tile: a.tile })}
				/>
			{/each}
		{/if}
	{:else if pub.phase === 'draw'}
		<PromptAction
			label="Keep"
			tut="keep"
			disabled={busy}
			onclick={() => plan.send({ type: 'keep' })}
		/>
		<PromptAction
			label="Redo (Counter Guest)"
			tut="redo"
			quiet
			disabled={busy || p.counterGuests === 0}
			onclick={() => plan.send({ type: 'redo' })}
		/>
	{:else if pub.phase === 'draft'}
		<StagedActions
			label={plan.pick === null ? 'Take a die' : `Take the ${coaster[plan.pick]}`}
			disabled={busy || plan.pick === null}
			onconfirm={() => plan.takePick()}
			onundo={plan.pick === null ? null : () => (plan.pick = null)}
			undo="cancel"
		/>
	{:else if pub.phase === 'plan'}
		<PromptAction
			label="Ready"
			tut="ready"
			disabled={busy}
			onclick={() => plan.send({ type: 'ready' })}
		/>
	{:else if pub.phase === 'serve'}
		{#if plan.draft}
			<StagedActions
				label="Confirm"
				disabled={busy}
				onconfirm={() => plan.confirm()}
				onundo={() => plan.cancel()}
				undo="cancel"
			/>
		{:else if plan.choices}
			{#each plan.choices as c, i (c.text)}
				<PromptAction
					label={c.text}
					tut={`choice:${i}`}
					disabled={busy}
					onclick={() => plan.choose(c)}
				/>
			{/each}
			<PromptAction label="Back" quiet onclick={() => plan.cancel()} />
		{:else if p.denied > 0}
			<PromptAction
				label="Skip"
				tut="skip"
				quiet
				disabled={busy}
				onclick={() => plan.send({ type: 'skip' })}
			/>
		{:else}
			<PromptAction
				label="End turn"
				tut="done"
				disabled={busy}
				onclick={() => plan.send({ type: 'done' })}
			/>
		{/if}
	{/if}
{/if}
