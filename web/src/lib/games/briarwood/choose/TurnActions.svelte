<!--
	What the prompt offers to press: confirm the drafted move, answer the question asked, or move
	the turn on. One of these at a time, so the same spot always does the next thing.
-->
<script lang="ts">
	import PromptAction from '#lib/design/PromptAction.svelte';
	import StagedActions from '#lib/design/StagedActions.svelte';
	import {
		COLUMN_NAME,
		COLUMNS,
		FACTION_SHORT,
		LORD_NAME,
		LORD_TEXT,
		WORKS_NAME
	} from '../data.js';
	import { cardOf } from '../data.js';
	import { ofType } from '../plan.js';
	import { discardAction, keepAction, trimAction } from '../turn/pending.js';
	import type { Planner } from '../turn/planner.svelte.js';
	import Choice from '#lib/design/Choice.svelte';
	import ConfirmMove from './ConfirmMove.svelte';
	import SetupChoices from './SetupChoices.svelte';

	let {
		p,
		/** Beside the board the faction and character choices are here, not in your mat. */
		side
	}: { p: Planner; side: boolean } = $props();

	const prompt = $derived(p.myPrompt?.type);
	const placing = $derived(
		p.setup?.type === 'faction' && p.setup.faction === 'marquise' && p.pub?.marquise?.dam !== null
	);
	const dropLast = () => (p.picks = p.picks.slice(0, -1));
</script>

{#snippet quiet(label: string, onclick: () => void, title?: string, tut?: string)}
	<Choice disabled={p.busy} {title} {tut} {onclick}>{label}</Choice>
{/snippet}

{#snippet picking(need: number, confirm: () => void)}
	<StagedActions
		label={p.move?.confirm ?? `Pick ${need - p.picks.length} more`}
		disabled={p.busy || p.picks.length !== need}
		onconfirm={confirm}
		onundo={p.picks.length ? dropLast : null}
	/>
{/snippet}

{#if !p.myTurn || !p.pub}
	<!-- nothing to press -->
{:else if p.choosing}
	<!-- below the board the choices are in your mat -->
	<span class="flex flex-wrap items-center justify-center gap-1">
		{#if side}<SetupChoices {p} />{/if}
		{#if p.draft}<ConfirmMove {p} />{/if}
	</span>
{:else if p.keeping}
	{@render picking(2, () => p.send(keepAction(p.picks)))}
{:else if prompt === 'allies' && !p.draft}
	<span class="flex flex-wrap gap-1">
		{#each ofType(p.legal, 'allies') as a (a.faction)}
			{@render quiet(
				a.faction ? `With the ${FACTION_SHORT[a.faction]}` : 'Alone',
				() => (p.draft = a)
			)}
		{/each}
	</span>
{:else if p.itemMode}
	<StagedActions
		label={p.move?.confirm ??
			(p.itemPicks.length < p.itemNeed
				? `Pick ${p.itemNeed - p.itemPicks.length} more`
				: 'Not these')}
		disabled={p.busy || !p.itemAction}
		onconfirm={() => p.itemAction && p.send(p.itemAction)}
		onundo={p.itemPicks.length
			? () => (p.itemPicks = p.itemPicks.slice(0, -1))
			: p.itemMode === 'repair' || p.itemMode === 'lieLow'
				? p.clear
				: null}
	/>
{:else if p.offers.length && !p.draft}
	{@render quiet('Cancel', p.cancel)}
{:else if placing && !p.draft}
	<span class="flex flex-wrap gap-1" role="group" aria-label="Building to place">
		{#each [...new Set(p.pub.marquise?.toPlace ?? [])] as w (w)}
			<Choice
				pressed={p.mode === `works-${w}`}
				tut="works:{w}"
				onclick={() => (p.mode = `works-${w}`)}
			>
				{WORKS_NAME[w]}
			</Choice>
		{/each}
	</span>
{:else if p.lordChoices.length && !p.draft}
	<span class="flex flex-wrap gap-1">
		{#each p.lordChoices as a (a.lord)}
			{@render quiet(
				LORD_NAME[a.lord],
				() => (p.draft = a),
				`${LORD_TEXT[a.lord].text} Stewards: ${LORD_TEXT[a.lord].stewards.map((c) => COLUMN_NAME[c]).join(' and ')}.`,
				`lord:${a.lord}`
			)}
		{/each}
	</span>
{:else if p.discardNeed}
	{@render picking(p.discardNeed, () => p.send(discardAction(p.hand, p.picks)))}
{:else if prompt === 'effects'}
	{@const usable = [...new Set(ofType(p.legal, 'effects').flatMap((a) => a.cards))]}
	<span class="flex flex-wrap items-center gap-1">
		{#each usable as c (c)}
			{@const f = p.pub.players[p.me].area.find((x) => x.card === c)?.face}
			<Choice
				pressed={p.picks.includes(c)}
				onclick={() =>
					(p.picks = p.picks.includes(c) ? p.picks.filter((x) => x !== c) : [...p.picks, c])}
			>
				{p.picks.includes(c) ? '✓ ' : ''}{f != null ? cardOf(f)?.name : 'Card'}
			</Choice>
		{/each}
		<PromptAction
			label="Done"
			disabled={p.busy}
			onclick={() => p.send({ type: 'effects', cards: p.picks })}
		/>
	</span>
{:else if prompt === 'losses' && !p.draft}
	<span class="flex flex-wrap gap-1">
		{#each ofType(p.legal, 'losses') as a, i (i)}
			{@render quiet(`Lose ${[...a.buildings, ...a.tokens].join(', ')}`, () => (p.draft = a))}
		{/each}
	</span>
{:else if p.purge}
	<PromptAction
		label={p.purge.cards.length ? `Discard ${p.purge.cards.length}` : 'None match'}
		disabled={p.busy}
		onclick={() => p.purge && p.send(p.purge)}
	/>
{:else if p.trimNeed}
	{@render picking(p.trimNeed, () => p.send(trimAction(p.pile, p.picks)))}
{:else if prompt === 'outcry' && !p.draft}
	{@const none = ofType(p.legal, 'noMatch')[0]}
	{#if none}
		<PromptAction label="Show my hand" disabled={p.busy} onclick={() => p.send(none)} />
	{/if}
{:else if (prompt === 'ambush' || prompt === 'foil' || prompt === 'mend') && !p.draft}
	{@render quiet(
		prompt === 'mend' ? 'Let them go' : 'No ambush',
		() => p.send({ type: 'decline' }),
		undefined,
		'prompt-decline'
	)}
{:else if prompt === 'protector' && !p.draft}
	<span class="flex flex-wrap gap-1">
		{@render quiet('Enlist the Arbiter', () => p.send({ type: 'protect', enlist: true }))}
		{@render quiet('Fight alone', () => p.send({ type: 'protect', enlist: false }))}
	</span>
{:else if prompt === 'loot' && !p.draft}
	<span class="flex flex-wrap gap-1">
		{#each ofType(p.legal, 'loot') as a, i (i)}
			{@const face = a.card === null ? null : p.pub?.discard.find((c) => c.card === a.card)?.face}
			{@render quiet(
				a.card === null
					? 'Take nothing'
					: face != null
						? (cardOf(face)?.name ?? 'A card')
						: 'A card',
				() => (p.draft = a)
			)}
		{/each}
	</span>
{:else if prompt === 'trade' && !p.draft}
	{@const lose = ofType(p.legal, 'disrupt')[0]}
	{#if lose}
		<PromptAction label="Lose these funds" disabled={p.busy} onclick={() => p.send(lose)} />
	{/if}
{:else if p.timberDraft && !p.draft}
	<StagedActions
		label="Place timber"
		disabled={p.busy}
		onconfirm={() => p.timberDraft && p.send(p.timberDraft)}
		onundo={p.timber ? () => (p.timber = null) : null}
	/>
{:else if p.edicting && p.edictCard}
	<span class="flex flex-wrap gap-1">
		{#each COLUMNS as c (c)}
			{@render quiet(COLUMN_NAME[c], () => p.addToEdict(c), undefined, `edict-col:${c}`)}
		{/each}
		{@render quiet('✕', () => (p.edictCard = null))}
	</span>
{:else if p.edicting}
	<StagedActions
		label={p.edictPlan.length ? 'Add to the Edict' : 'Pick a card'}
		disabled={p.busy || !p.edictLegal}
		onconfirm={() => p.send({ type: 'edict', cards: p.edictPlan })}
		onundo={p.edictPlan.length ? () => (p.edictPlan = p.edictPlan.slice(0, -1)) : null}
	/>
{:else if p.draft}
	<ConfirmMove {p} />
{:else if p.mode && p.chose}
	<!-- an action is chosen: Confirm waits here, so nothing else lands under your thumb -->
	<StagedActions
		label={p.waitingFor}
		disabled
		onconfirm={() => {}}
		onundo={p.from !== null || p.mill !== null ? () => p.pick(p.mode!) : p.cancel}
		undo="cancel"
	/>
{:else if p.next}
	<PromptAction
		label={p.nextLabel}
		tut="prompt-next"
		disabled={p.busy}
		onclick={() => p.next && p.send(p.next)}
	/>
{/if}
