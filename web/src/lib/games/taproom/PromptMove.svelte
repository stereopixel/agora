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
		/**
		 * `'all'` renders inline; `'bar'` keeps `TurnBar` to 1–2 compact buttons; `'tray'` renders
		 * multi-option pickers (`freeUpgrade` > 2 tiles or `plan.choices`) in `ChoiceTray`.
		 */
		mode?: 'all' | 'bar' | 'tray';
	}
	let { plan, pub, me, busy, mode = 'all' }: Props = $props();

	const inBar = $derived(mode !== 'tray');
	const inTray = $derived(mode !== 'bar');

	const p = $derived(pub.players[me]);
	const legal = $derived(plan.legal);
	const options = $derived(TURN_TRACK[pub.turn - 1]?.options);
	const upgrades = $derived(ofType(legal, 'freeUpgrade'));
	const upgradesInTray = $derived(upgrades.length > 2);
	const coaster = $derived(pub.coasters[me] ?? []);
</script>

{#if plan.myMove}
	{#if pub.phase === 'bonus'}
		{#if options}
			{#if inBar}
				{#each options as text, i (i)}
					<PromptAction
						label={text}
						tut={`bonus:${i}`}
						disabled={busy}
						onclick={() => plan.send({ type: 'choose', option: i })}
					/>
				{/each}
			{/if}
		{:else if upgradesInTray ? inTray : inBar}
			<div class={upgradesInTray ? 'choice-grid' : 'flex flex-wrap justify-center gap-1.5'}>
				{#each upgrades as a (a.tile)}
					<PromptAction
						label={TILE_NAME[a.tile]}
						tut={`free-upgrade:${a.tile}`}
						disabled={busy}
						onclick={() => plan.send({ type: 'freeUpgrade', tile: a.tile })}
					/>
				{/each}
			</div>
		{/if}
	{:else if pub.phase === 'draw'}
		{#if inBar}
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
		{/if}
	{:else if pub.phase === 'draft'}
		{#if inBar}
			<StagedActions
				label={plan.pick === null ? 'Take a die' : `Take the ${coaster[plan.pick]}`}
				disabled={busy || plan.pick === null}
				onconfirm={() => plan.takePick()}
				onundo={plan.pick === null ? null : () => (plan.pick = null)}
				undo="cancel"
			/>
		{/if}
	{:else if pub.phase === 'plan'}
		{#if inBar}
			<PromptAction
				label="Ready"
				tut="ready"
				disabled={busy}
				onclick={() => plan.send({ type: 'ready' })}
			/>
		{/if}
	{:else if pub.phase === 'serve'}
		{#if plan.draft}
			{#if inBar}
				<StagedActions
					label="Confirm"
					disabled={busy}
					onconfirm={() => plan.confirm()}
					onundo={() => plan.cancel()}
					undo="cancel"
				/>
			{/if}
		{:else if plan.choices}
			{#if inTray}
				<div class="choice-grid wide">
					{#each plan.choices as c, i (c.text)}
						<PromptAction
							label={c.text}
							tut={`choice:${i}`}
							disabled={busy}
							onclick={() => plan.choose(c)}
						/>
					{/each}
				</div>
			{/if}
			{#if inBar}
				<PromptAction label="Back" quiet onclick={() => plan.cancel()} />
			{/if}
		{:else if p.denied > 0}
			{#if inBar}
				<PromptAction
					label="Skip"
					tut="skip"
					quiet
					disabled={busy}
					onclick={() => plan.send({ type: 'skip' })}
				/>
			{/if}
		{:else if inBar}
			<PromptAction
				label="End turn"
				tut="done"
				disabled={busy}
				onclick={() => plan.send({ type: 'done' })}
			/>
		{/if}
	{/if}
{/if}
