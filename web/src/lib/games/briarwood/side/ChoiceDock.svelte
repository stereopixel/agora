<!--
	What the move in hand still needs deciding, or a question with several answers, in the
	see-through panel over the woods' edge: whom to fight, what to pay with, which allies come, what
	to lose. It opens for the choice and closes with it; Confirm stays in the bar.
-->
<script lang="ts">
	import Choice from '#lib/design/Choice.svelte';
	import MarginDock from '#lib/design/table/MarginDock.svelte';
	import type { ActionOf } from '#lib/engine/briarwood.js';
	import { pieceArt } from '../board/px.js';
	import { gladeAt } from '../story.js';
	import AidPicks from '../choose/AidPicks.svelte';
	import AllyPicks from '../choose/AllyPicks.svelte';
	import Sharing from '../choose/Sharing.svelte';
	import { COLUMNS, COLUMN_NAME, FACTION_SHORT, cardOf, cardText, pieceName } from '../data.js';
	import { ofType, targetOf } from '../plan.js';
	import { ART } from '../px.js';
	import type { Mode } from '../table.types.js';
	import type { Planner } from '../turn/planner.svelte.js';
	import { questPoints } from '../turn/walk.js';

	let {
		p,
		name,
		wide,
		height = $bindable(0)
	}: { p: Planner; name: (seat: number) => string; wide: boolean; height?: number } = $props();
	/** The glade a question is about: the panel stands where it covers none of it. */
	const beside = $derived(
		p.myPrompt && 'glade' in p.myPrompt && typeof p.myPrompt.glade === 'number'
			? gladeAt(p.myPrompt.glade)
			: null
	);
	const draft = $derived(p.draft);
	const lossOf = (a: ActionOf<'losses'>) => [...a.buildings, ...a.tokens];
	const area = $derived(p.pub?.players[p.me].area ?? []);
	const toggle = (c: number) =>
		(p.picks = p.picks.includes(c) ? p.picks.filter((x) => x !== c) : [...p.picks, c]);
	/** A discard with its name; the engine's word for one it can't name. */
	const discardName = (card: number) => {
		const f = p.pub?.discard.find((c) => c.card === card)?.face;
		return f != null ? (cardOf(f)?.name ?? 'A card') : 'A card';
	};
</script>

<MarginDock label={p.dockTitle} {wide} bind:height tut="choices" {beside}>
	{#snippet head()}<b class="title">{p.dockTitle}</b>{/snippet}
	<div class="list" class:pairs={p.question === 'column' || (p.question === 'losses' && !wide)}>
		{#if p.question === 'glade'}
			{#each p.here as a (a.id)}
				<Choice tut="here:{a.id}" disabled={p.busy} onclick={() => p.doHere(a.id as Mode)}>
					<span class="here">
						{#if a.art}<img src={a.art} alt="" draggable="false" />{/if}
						<b>{a.label}</b>
						<span>
							{#each a.tokens ?? [] as t (t.id)}
								{t.need}{#if t.img}<img class="cost" src={t.img} alt={t.label} />{/if}
							{/each}
							{a.note ?? ''}
						</span>
					</span>
				</Choice>
			{/each}
		{:else if p.question === 'which'}
			{#each p.whichTiles as a (a.id)}
				<Choice tut="which:{a.id}" disabled={p.busy} onclick={a.onclick}>
					<span class="here"><b>{a.label}</b><span>{a.note ?? ''}</span></span>
				</Choice>
			{/each}
		{:else if p.question === 'card'}
			{#each p.cardChoices as c (c.label)}
				<Choice disabled={p.busy} onclick={c.run}>
					<span class="here"><b>{c.label}</b><span>{c.note ?? ''}</span></span>
				</Choice>
			{/each}
		{:else if p.question === 'column'}
			{#each COLUMNS as c (c)}
				<Choice tut="edict-col:{c}" disabled={p.busy} onclick={() => p.addToEdict(c)}>
					{COLUMN_NAME[c]}
				</Choice>
			{/each}
		{:else if p.question === 'allies'}
			{#each ofType(p.legal, 'allies') as a (a.faction)}
				<Choice disabled={p.busy} onclick={() => (p.draft = a)}>
					{a.faction ? `With the ${FACTION_SHORT[a.faction]}` : 'Alone'}
				</Choice>
			{/each}
		{:else if p.question === 'effects'}
			{#each [...new Set(ofType(p.legal, 'effects').flatMap((a) => a.cards))] as c (c)}
				{@const f = area.find((x) => x.card === c)?.face}
				{@const d = f != null ? cardOf(f) : undefined}
				<Choice pressed={p.picks.includes(c)} class="px-3 py-1.5" onclick={() => toggle(c)}>
					<span class="told">
						<b>{d?.name ?? 'Card'}</b>
						{#if d}<span>{cardText(d).replace('Craft it to keep: ', '')}</span>{/if}
					</span>
				</Choice>
			{/each}
		{:else if p.question === 'losses'}
			{#each ofType(p.legal, 'losses') as a, i (i)}
				<Choice class="h-auto! px-2 py-1.5" disabled={p.busy} onclick={() => (p.draft = a)}>
					<span class="lost" title={lossOf(a).map(pieceName).join(', ')}>
						{#each lossOf(a) as piece, k (k)}
							<span><img src={ART.href(pieceArt(piece), p.me)} alt="" />{pieceName(piece)}</span>
						{/each}
					</span>
				</Choice>
			{/each}
		{:else if p.question === 'loot'}
			{#each ofType(p.legal, 'loot') as a, i (i)}
				<Choice disabled={p.busy} onclick={() => (p.draft = a)}>
					{a.card === null ? 'Take nothing' : discardName(a.card)}
				</Choice>
			{/each}
		{:else if p.itemMode === 'damage'}
			{#each p.allyOptions as n (n)}
				<Choice pressed={p.allyHits === n} onclick={() => ((p.allyHits = n), (p.itemPicks = []))}>
					Your allies take {n}
				</Choice>
			{/each}
		{:else if p.offers.length}
			{#each p.offers as o, i (i)}
				<Choice
					tut={o.action.type === 'quest' ? `quest:${o.action.card}` : undefined}
					disabled={p.busy}
					onclick={() => (p.draft = o.action)}
				>
					{o.label}
				</Choice>
			{/each}
		{/if}
		{#if p.share}<Sharing share={p.share} busy={p.busy} />{/if}
		{#if draft}
			{#each p.crusadeEnds as a (a.defender)}
				<Choice
					pressed={a.defender === (draft.type === 'crusade' ? draft.defender : null)}
					onclick={() => (p.draft = a)}
				>
					{a.defender === null ? 'Only move' : `Fight ${name(a.defender)}`}
				</Choice>
			{/each}
			{#each p.targetChoices as c (c.seat)}
				<Choice pressed={targetOf(draft) === c.seat} onclick={() => (p.draft = c.action)}>
					{name(c.seat)}
				</Choice>
			{/each}
			{#if draft.type === 'aid'}<AidPicks {p} aid={draft} {name} />{/if}
			{#if draft.type === 'quest' && p.pub}
				<Choice pressed={!draft.draw} onclick={() => (p.draft = { ...draft, draw: false })}>
					Score {questPoints(p.pub, draft.card)}
				</Choice>
				<Choice pressed={draft.draw} onclick={() => (p.draft = { ...draft, draw: true })}>
					Draw 2 cards
				</Choice>
			{/if}
			{#if p.companions.length}<AllyPicks {p} />{/if}
		{/if}
	</div>
</MarginDock>

<style>
	.title {
		font: 800 1rem/1.2 var(--font-brand);
	}
	.list {
		display: grid;
		gap: 0.4rem;
	}
	.here {
		display: flex;
		width: 100%;
		align-items: center;
		gap: 0.5rem;
		text-align: left;
	}
	.here img {
		width: 1.7rem;
		height: 1.7rem;
		object-fit: contain;
	}
	.here span {
		display: inline-flex;
		margin-left: auto;
		align-items: center;
		gap: 0.2rem;
		font-size: 0.8rem;
		font-weight: 500;
	}
	.here .cost {
		width: 1.1rem;
		height: 1.1rem;
	}
	.lost {
		display: flex;
		width: 100%;
		justify-content: space-evenly;
		gap: 0.3rem;
	}
	.lost span {
		display: grid;
		justify-items: center;
		font-size: 0.78rem;
		line-height: 1.2;
	}
	.lost img {
		width: 2.6rem;
		height: 2.6rem;
		object-fit: contain;
	}
	.pairs {
		grid-template-columns: 1fr 1fr;
	}
	.told {
		display: grid;
		text-align: left;
		line-height: 1.25;
	}
	.told span {
		font-size: 0.8rem;
		font-weight: 500;
	}
</style>
