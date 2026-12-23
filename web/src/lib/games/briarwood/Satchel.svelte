<!--
	The Vagabond's board (RULES.md R9): its items as a row of tiles (face down when exhausted,
	struck through when damaged; tiles are buttons while items are being picked), how each faction
	regards it, and the quests face up. `part` chooses what to draw: `items` alone sits in the mat
	where cards are held, `rest` beside it.
-->
<script lang="ts">
	import type { Faction, PublicView, WItem } from '#lib/engine/briarwood.js';
	import {
		CHARACTER,
		FACTION_SHORT,
		ITEM_NAME,
		RULES,
		STANDING_NAME,
		SUITS,
		SUIT_NAME,
		questOf
	} from './data.js';
	import ActMark from '#lib/design/ActMark.svelte';
	import type { BoardActs } from './board-acts.js';
	import Tip from '#lib/design/Tip.svelte';
	import { tooltip } from '#lib/design/tooltip.js';
	import { itemHelp, questHelp, standingHelp } from './explain.js';
	import ItemGlyph from './ItemGlyph.svelte';
	import SuitGlyph from './SuitGlyph.svelte';

	interface Props {
		pub: PublicView;
		part?: 'all' | 'items' | 'rest';
		/** Items a tap can pick now; absent when nothing is being picked. */
		pickable?: ((i: number) => boolean) | null;
		picked?: number[];
		onpick?: (i: number) => void;
		/** In your Day, whether pressing an item starts something, and the press. */
		usable?: ((i: number) => boolean) | null;
		onuse?: (i: number) => void;
		/** Your own board: a quest you can do here is a button. */
		acts?: BoardActs;
		/** Another action is in hand. */
		chosen?: boolean;
	}
	let {
		pub,
		part = 'all',
		pickable = null,
		picked = [],
		onpick,
		usable = null,
		onuse,
		acts,
		chosen = false
	}: Props = $props();
	const w = $derived(pub.vagabond);
	const friends = $derived(
		pub.players.flatMap((p) => (p.faction && IDX[p.faction] !== undefined ? [p.faction] : []))
	);
	const IDX: Partial<Record<Faction, 0 | 1 | 2>> = { marquise: 0, eyrie: 1, alliance: 2 };
	const doneIn = (s: string) =>
		w?.done.filter((c) => c.face !== null && questOf(c.face)?.suit === s).length ?? 0;
	const says = (x: WItem) =>
		`${ITEM_NAME[x.item]}, ${x.damaged ? 'damaged' : x.up ? 'ready' : 'exhausted'}`;
</script>

{#snippet tile(x: WItem)}
	<span class="tile" class:down={!x.up} class:damaged={x.damaged}>
		<ItemGlyph item={x.item} size={27} />
		<span class="name">{ITEM_NAME[x.item]}</span>
		{#if !x.up || x.damaged}<span class="state">{x.damaged ? 'broken' : 'used'}</span>{/if}
	</span>
{/snippet}

{#snippet quest(q: ReturnType<typeof questOf>)}
	{#if q}
		<SuitGlyph suit={q.suit} size={18} />
		<span class="min-w-0 flex-1 truncate">
			{q.name}<span class="sr-only">, {SUIT_NAME[q.suit]}</span>
		</span>
		{#each q.items as it, k (k)}
			<span role="img" aria-label={ITEM_NAME[it]}><ItemGlyph item={it} size={20} /></span>
		{/each}
	{:else}Hidden quest{/if}
{/snippet}

{#if w}
	<div class="flex min-w-0 flex-col gap-2 text-xs">
		{#if part !== 'rest'}
			<ul class="items" aria-label="Items">
				{#each w.items as x, i (i)}
					<li class="flex-none" data-tut="item:{i}">
						{#if pickable}
							<button
								class="block min-h-11 min-w-11 rounded-md"
								aria-pressed={picked.includes(i)}
								aria-label={says(x)}
								{@attach tooltip(itemHelp(x))}
								disabled={!pickable(i)}
								onclick={() => onpick?.(i)}
							>
								{@render tile(x)}
							</button>
						{:else if usable?.(i)}
							<button
								class="use"
								aria-label="Use {says(x)}"
								onclick={() => onuse?.(i)}
								{@attach tooltip(itemHelp(x))}
							>
								<ActMark radius={6} inset={0} still={chosen} />
								{@render tile(x)}
							</button>
						{:else}
							<!-- your own: a tap says what it is for, where there is no hover -->
							<Tip text={itemHelp(x)} label={says(x)} class="!m-0">{@render tile(x)}</Tip>
						{/if}
					</li>
				{:else}
					<li class="text-ink-soft">No items yet.</li>
				{/each}
			</ul>
		{/if}
		{#if part !== 'items'}
			{#if w.character}
				<p>
					<b>{CHARACTER[w.character].name}.</b>
					{CHARACTER[w.character].special}: {CHARACTER[w.character].text}
				</p>
			{/if}
			<ul class="friends" aria-label="How the factions regard the Vagabond">
				{#each friends as f (f)}
					{@const s = w.standing[IDX[f]!]}
					{@const cost =
						s === 'wary' ? 0 : s === 'friendlyOne' ? 1 : s === 'friendlyTwo' ? 2 : null}
					<li {@attach tooltip(standingHelp(s, w.aided[IDX[f]!]))}>
						<span>{FACTION_SHORT[f]}</span>
						<b class:text-danger={s === 'hostile'}>
							{STANDING_NAME[s]}{cost !== null && w.aided[IDX[f]!]
								? ` · ${w.aided[IDX[f]!]}/${RULES.aidCost[cost]}`
								: ''}
						</b>
					</li>
				{/each}
			</ul>
			<ul
				class="flex flex-col gap-0.5"
				aria-label="Quests face up"
				data-tut={acts ? 'act:quest' : undefined}
			>
				{#each w.quests as c (c.card)}
					{@const q = c.face !== null ? questOf(c.face) : undefined}
					<li {@attach tooltip(c.face === null ? '' : questHelp(c.face))}>
						{#if acts?.quest.open(c.card)}
							{@const held = acts.quest.held === c.card}
							<button
								class="quest"
								class:held
								aria-pressed={held}
								data-tut="quest:{c.card}"
								onclick={() => acts?.quest.press(c.card)}
							>
								{#if !held}<ActMark radius={6} inset={0} long still={chosen || acts.chosen} />{/if}
								{@render quest(q)}
							</button>
						{:else}<span class="quest">{@render quest(q)}</span>{/if}
					</li>
				{/each}
			</ul>
			<p class="flex flex-wrap items-center gap-x-2">
				Quests done:
				{#each SUITS.filter((s) => s !== 'bird') as s (s)}
					<span class="flex items-center gap-0.5 tabular-nums">
						<SuitGlyph suit={s} size={14} /><span class="sr-only">{SUIT_NAME[s]}</span>
						{doneIn(s)}
					</span>
				{/each}
				<span class="text-ink-soft">{w.questDeck} left to draw</span>
			</p>
		{/if}
	</div>
{/if}

<style>
	/* who likes you, side by side: one row for up to three factions */
	.friends {
		display: flex;
		flex-wrap: wrap;
		gap: 0.1rem 0.9rem;
	}
	.friends li {
		display: flex;
		gap: 0.3rem;
	}
	.friends span {
		color: var(--ink-soft);
	}
	/* every item at once: a second row rather than a scroll */
	.items {
		display: flex;
		flex-wrap: wrap;
		gap: 0.3rem;
		padding: 2px;
	}
	.use {
		position: relative;
		display: block;
		border-radius: 0.375rem;
	}
	.quest {
		position: relative;
		display: flex;
		width: 100%;
		min-height: 1.4rem;
		align-items: center;
		gap: 0.375rem;
		border-radius: 0.375rem;
		text-align: left;
	}
	button.quest {
		min-height: 2.2rem;
		padding: 0 0.4rem;
	}
	.quest.held {
		background: var(--accent);
		color: var(--accent-ink);
	}
	.tile {
		display: flex;
		width: 2.9rem;
		height: 3.1rem;
		flex: none;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 1px;
		border-radius: 0.375rem;
		border: 1px solid var(--line-strong);
		background: var(--bw-card);
		color: var(--bw-card-ink);
	}
	.name {
		font-size: 0.625rem;
		line-height: 1.1;
	}
	.tile.down {
		background: var(--sunken);
		color: var(--ink-soft);
		border-style: dashed;
	}
	.tile.damaged {
		border-color: var(--danger);
		background: linear-gradient(
			to top right,
			transparent calc(50% - 1px),
			var(--danger) 50%,
			transparent calc(50% + 1px)
		);
		color: var(--ink);
	}
	button[aria-pressed='true'] .tile {
		outline: 3px solid var(--accent);
		outline-offset: -1px;
	}
	.state {
		font-size: 0.55rem;
		font-weight: 800;
		line-height: 1;
		text-transform: uppercase;
	}
	/* while picking, the ones to tap are outlined; the others keep their own look */
	button:not(:disabled) .tile {
		outline: 2px solid var(--accent);
		outline-offset: -1px;
	}
	/* a tablet on its side, or a low window: closer together, so your side fits without a scroll */
	@media (min-width: 768px) and (max-height: 820px) {
		.use,
		.items li > :global(*) {
			width: 100%;
			min-width: 0;
		}
		.tile {
			width: 100%;
			height: 2.9rem;
			gap: 0;
		}
		.tile :global(img) {
			width: 1.35rem;
			height: 1.35rem;
		}
		.quest {
			min-height: 1.25rem;
		}
		.name {
			letter-spacing: -0.03em;
		}
		/* six across: what a Vagabond starts with and finds, in one row */
		.items {
			display: grid;
			grid-template-columns: repeat(6, minmax(0, 1fr));
			gap: 0.2rem;
		}
	}
</style>
