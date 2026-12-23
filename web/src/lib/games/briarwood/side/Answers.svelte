<!--
	The bar's answers: confirm the move in hand, answer what is asked, or move the turn on. One of
	these at a time, so the same spot always does the next thing. Choices between several things are
	in your side (`Setup`) or the panel over the woods (`ChoiceDock`); only their Confirm is here.
-->
<script lang="ts">
	import PromptAction from '#lib/design/PromptAction.svelte';
	import StagedActions from '#lib/design/StagedActions.svelte';
	import Icon from '#lib/design/Icon.svelte';
	import { ofType } from '../plan.js';
	import { discardAction, keepAction, trimAction } from '../turn/pending.js';
	import type { Planner } from '../turn/planner.svelte.js';

	let { p }: { p: Planner } = $props();
	const prompt = $derived(p.myPrompt?.type);
	const dropLast = () => (p.picks = p.picks.slice(0, -1));
	/** A march of two moves is taken back one at a time. */
	const stepped = $derived(p.draft?.type === 'march' && p.moves.length > 1);
	/** Something can still be done: moving on is the quiet choice then. */
	const canAct = $derived(p.tilesNow.some((t) => !t.why));
</script>

{#snippet quiet(label: string, onclick: () => void, tut?: string)}
	<PromptAction {label} {tut} quiet disabled={p.busy} {onclick} />
{/snippet}

{#snippet picking(need: number, verb: string, confirm: () => void)}
	<StagedActions
		label="{verb} {p.picks.length}/{need}"
		disabled={p.busy || p.picks.length !== need}
		onconfirm={confirm}
		onundo={p.picks.length ? dropLast : null}
	/>
{/snippet}

{#if !p.myTurn || !p.pub}
	<!-- nothing to press -->
{:else if p.itemMode}
	<StagedActions
		label={p.move?.confirm ?? `Pick ${Math.max(0, p.itemNeed - p.itemPicks.length)} more`}
		disabled={p.busy || !p.itemAction}
		onconfirm={() => p.itemAction && p.send(p.itemAction)}
		onundo={p.itemPicks.length
			? () => (p.itemPicks = p.itemPicks.slice(0, -1))
			: p.itemMode === 'repair' || p.itemMode === 'lieLow'
				? p.clear
				: null}
	/>
{:else if p.draft}
	<div class="flex items-center gap-2">
		{#if p.step && p.countMax > 1}
			<!-- how many go, beside what sends them -->
			<div class="count" role="group" aria-label="Warriors to move">
				<button
					aria-label="One fewer"
					data-tut="count-less"
					disabled={p.step.count <= 1}
					onclick={() => p.setCount(p.step!.count - 1)}
				>
					−
				</button>
				<b>{p.step.count}<small>/{p.countMax}</small></b>
				<button
					aria-label="One more"
					data-tut="count-more"
					disabled={p.step.count >= p.countMax}
					onclick={() => p.setCount(p.step!.count + 1)}
				>
					<Icon name="plus" size={16} />
				</button>
			</div>
		{/if}
		<StagedActions
			label={p.move?.confirm ?? 'Confirm'}
			disabled={p.busy || (!!p.spending && p.spending.supporters.length !== p.spendCost)}
			onconfirm={() => p.draft && p.send(p.draft)}
			onundo={stepped ? p.undoStep : p.cancel}
			undo={stepped ? 'undo' : 'cancel'}
		/>
	</div>
{:else if p.choosing || p.lordChoices.length}
	<!-- picked in your side -->
{:else if p.keeping}
	{@render picking(2, 'Put back', () => p.send(keepAction(p.picks)))}
{:else if p.discardNeed}
	{@render picking(p.discardNeed, 'Discard', () => p.send(discardAction(p.hand, p.picks)))}
{:else if p.trimNeed}
	{@render picking(p.trimNeed, 'Discard', () => p.send(trimAction(p.pile, p.picks)))}
{:else if prompt === 'effects'}
	<PromptAction
		label={p.picks.length ? `Use ${p.picks.length}` : 'Use none'}
		disabled={p.busy}
		onclick={() => p.send({ type: 'effects', cards: p.picks })}
	/>
{:else if p.purge}
	<PromptAction
		label={p.purge.cards.length ? `Discard ${p.purge.cards.length}` : 'None match'}
		disabled={p.busy}
		onclick={() => p.purge && p.send(p.purge)}
	/>
{:else if prompt === 'outcry'}
	{@const none = ofType(p.legal, 'noMatch')[0]}
	{#if none}
		<PromptAction label="Show my hand" disabled={p.busy} onclick={() => p.send(none)} />
	{/if}
{:else if prompt === 'ambush' || prompt === 'foil' || prompt === 'mend'}
	{@render quiet(
		prompt === 'mend' ? 'Let them go' : 'No ambush',
		() => p.send({ type: 'decline' }),
		'prompt-decline'
	)}
{:else if prompt === 'protector'}
	<div class="flex gap-2">
		{@render quiet('Fight alone', () => p.send({ type: 'protect', enlist: false }))}
		<PromptAction
			label="Enlist the Arbiter"
			disabled={p.busy}
			onclick={() => p.send({ type: 'protect', enlist: true })}
		/>
	</div>
{:else if prompt === 'trade'}
	{@const lose = ofType(p.legal, 'disrupt')[0]}
	{#if lose}
		<PromptAction label="Lose these funds" disabled={p.busy} onclick={() => p.send(lose)} />
	{/if}
{:else if prompt === 'allies' || prompt === 'losses' || prompt === 'loot'}
	<!-- picked in the panel -->
{:else if p.timberDraft}
	<StagedActions
		label="Place timber"
		disabled={p.busy}
		onconfirm={() => p.timberDraft && p.send(p.timberDraft)}
		onundo={p.timber ? () => (p.timber = null) : null}
	/>
{:else if p.edicting}
	<StagedActions
		label={p.edictCard ? 'Pick a column' : p.edictPlan.length ? 'Add to the Edict' : 'Pick a card'}
		disabled={p.busy || !p.edictLegal || !!p.edictCard}
		onconfirm={() => p.send({ type: 'edict', cards: p.edictPlan })}
		onundo={p.edictCard
			? () => (p.edictCard = null)
			: p.edictPlan.length
				? () => (p.edictPlan = p.edictPlan.slice(0, -1))
				: null}
	/>
{:else if p.mode && p.chose}
	{@render quiet(p.from !== null || p.mill !== null ? 'Start over' : 'Cancel', () =>
		p.from !== null || p.mill !== null ? p.restart() : p.cancel()
	)}
{:else if p.at !== null || p.which || p.waiting !== null}
	{@render quiet('Never mind', p.cancel)}
{:else if p.next}
	<PromptAction
		label={p.nextLabel}
		tut="prompt-next"
		quiet={canAct}
		disabled={p.busy}
		onclick={() => p.next && p.send(p.next)}
	/>
{/if}

<style>
	.count {
		display: inline-flex;
		height: 2.75rem;
		align-items: center;
		border: 2px solid var(--ui-panel-line);
		border-radius: 0.5rem;
		background: var(--surface);
	}
	.count button {
		display: grid;
		width: 2.6rem;
		height: 100%;
		place-items: center;
		font-size: 1.2rem;
		font-weight: 800;
	}
	.count button:hover:not(:disabled) {
		background: var(--surface-2);
	}
	.count button:disabled {
		opacity: 0.35;
	}
	.count b {
		min-width: 2rem;
		text-align: center;
		font-variant-numeric: tabular-nums;
	}
	.count small {
		font-weight: 600;
		color: var(--ink-soft);
	}
</style>
