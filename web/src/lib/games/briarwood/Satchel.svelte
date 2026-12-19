<!--
	The Vagabond's board (RULES.md R9): its items as a row of tiles (face down when exhausted,
	struck through when damaged; tiles are buttons while items are being picked), how each faction
	regards it, and the quests face up. `part` chooses what to draw: `items` alone sits in the mat
	where cards are held, `rest` beside it, and `compact` is another seat's view of it all.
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
		questOf,
		isWanderer
	} from './data.js';
	import Tip from '#lib/design/Tip.svelte';
	import { tooltip } from '#lib/design/tooltip.js';
	import { itemHelp, questHelp, standingHelp } from './explain.js';
	import ItemGlyph from './ItemGlyph.svelte';
	import SuitGlyph from './SuitGlyph.svelte';

	interface Props {
		pub: PublicView;
		part?: 'all' | 'items' | 'rest';
		compact?: boolean;
		/** Items a tap can pick now; absent when nothing is being picked. */
		pickable?: ((i: number) => boolean) | null;
		picked?: number[];
		onpick?: (i: number) => void;
	}
	let {
		pub,
		part = 'all',
		compact = false,
		pickable = null,
		picked = [],
		onpick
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
	<span class="tile" class:down={!x.up} class:damaged={x.damaged} class:compact>
		<ItemGlyph item={x.item} size={compact ? 14 : 22} />
		{#if !compact}
			<span class="name">{ITEM_NAME[x.item]}</span>
			{#if !x.up || x.damaged}<span class="state">{x.damaged ? 'broken' : 'used'}</span>{/if}
		{/if}
	</span>
{/snippet}

{#if w}
	<div class="flex min-w-0 flex-col gap-2 text-xs">
		{#if part !== 'rest'}
			<ul class="flex gap-1" class:scroll={!compact} class:flex-wrap={compact} aria-label="Items">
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
						{:else if compact}
							<span role="img" aria-label={says(x)} {@attach tooltip(itemHelp(x))}>
								{@render tile(x)}
							</span>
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
					{#if !compact}{CHARACTER[w.character].special}: {CHARACTER[w.character].text}{/if}
				</p>
			{/if}
			<ul class="flex flex-col gap-0.5" aria-label="How the factions regard the Vagabond">
				{#each friends as f (f)}
					{@const s = w.standing[IDX[f]!]}
					{@const cost =
						s === 'wary' ? 0 : s === 'friendlyOne' ? 1 : s === 'friendlyTwo' ? 2 : null}
					<li
						class="flex justify-between gap-2"
						{@attach tooltip(standingHelp(s, w.aided[IDX[f]!]))}
					>
						<span>{FACTION_SHORT[f]}</span>
						<span class:font-semibold={s === 'allied'} class:text-danger={s === 'hostile'}>
							{STANDING_NAME[s]}{cost !== null && w.aided[IDX[f]!]
								? ` · ${w.aided[IDX[f]!]}/${RULES.aidCost[cost]}`
								: ''}
						</span>
					</li>
				{/each}
			</ul>
			<ul class="flex flex-col gap-0.5" aria-label="Quests face up">
				{#each w.quests as c (c.card)}
					{@const q = c.face !== null ? questOf(c.face) : undefined}
					<li
						class="flex items-center gap-1.5"
						{@attach tooltip(c.face === null ? '' : questHelp(c.face))}
					>
						{#if q}
							<SuitGlyph suit={q.suit} size={16} />
							<span class="min-w-0 flex-1 truncate">
								{q.name}<span class="sr-only">, {SUIT_NAME[q.suit]}</span>
							</span>
							{#each q.items as it, k (k)}
								<span role="img" aria-label={ITEM_NAME[it]}><ItemGlyph item={it} size={15} /></span>
							{/each}
						{:else}
							Hidden quest
						{/if}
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
				<span class="text-ink-soft">{w.questDeck} left in the deck</span>
			</p>
		{/if}
	</div>
{/if}

<style>
	.scroll {
		overflow-x: auto;
		padding: 2px;
	}
	.tile {
		display: flex;
		width: 2.9rem;
		height: 2.75rem;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 1px;
		border-radius: 0.375rem;
		border: 1px solid var(--line-strong);
		background: var(--bw-card);
		color: var(--bw-card-ink);
	}
	.tile.compact {
		width: 1.4rem;
		height: 1.4rem;
	}
	.name {
		font-size: 0.55rem;
		line-height: 1;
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
</style>
