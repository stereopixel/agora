<!--
	The Lizard Cult's board (RIVERFOLK.md RV10): its acolytes, a column a suit with the gardens out
	and what scoring them gives, the Outcast's marked, and the cards shown this Day. Yours can be
	tapped: a shown card asks which ritual it is for.
-->
<script lang="ts">
	import type { Cult } from '#lib/engine/briarwood.js';
	import ActMark from '#lib/design/ActMark.svelte';
	import Sym from '#lib/design/Sym.svelte';
	import { tooltip } from '#lib/design/tooltip.js';
	import type { BoardActs } from './board-acts.js';
	import { SUIT_NAME, cardOf } from './data.js';
	import SuitGlyph from './SuitGlyph.svelte';
	import { BW, warriorPic } from './symbols.js';
	import { GARDEN_POINTS } from './turn/walk.js';

	let { cult, seat, acts }: { cult: Cult; seat: number; acts?: BoardActs } = $props();
	const SUITS = ['fox', 'rabbit', 'mouse'] as const;
</script>

<div class="board">
	<p class="line">
		<img src={warriorPic('cult', seat)} alt="" draggable="false" />
		<b>{cult.acolytes}</b> acolyte{cult.acolytes === 1 ? '' : 's'}
		<span class="soft">· {cult.lostSouls.length} Lost Souls</span>
	</p>
	<ul class="suits" aria-label="Gardens on the map">
		{#each SUITS as suit, i (suit)}
			{@const n = cult.gardens[i]}
			{@const out = cult.outcast === suit}
			<li
				class:out
				{@attach tooltip(
					`${n} ${SUIT_NAME[suit]} garden${n === 1 ? '' : 's'} out: the Score ritual gives ${GARDEN_POINTS[n]}.${out ? ' The Outcast: your acolytes act in these glades.' : ''}`
				)}
			>
				<span class="top">
					<SuitGlyph {suit} size={22} />
					<b>{n}</b><Sym set={BW} of="garden" {seat} size={20} />
				</span>
				<span class="track" aria-hidden="true">
					{#each GARDEN_POINTS.slice(1) as pts, k (k)}
						<i class:built={k < n} class:now={k === n - 1}>{pts}</i>
					{/each}
				</span>
				<span class="says">
					{out ? (cult.hated ? 'Outcast, hated' : 'Outcast') : `scores ${GARDEN_POINTS[n]}`}
				</span>
			</li>
		{/each}
	</ul>
	{#if cult.revealed.length}
		<ul class="shown" class:first={acts?.phone} aria-label="Revealed this Day">
			{#each cult.revealed as c (c.card)}
				{@const d = c.face === null ? undefined : cardOf(c.face)}
				{@const open = !!acts?.revealed.open(c.card)}
				{@const held = acts?.revealed.held === c.card}
				<li>
					<button
						class="card"
						class:held
						class:done={!!acts && !open}
						disabled={!open}
						aria-pressed={held}
						data-tut="shown:{c.card}"
						onclick={() => acts?.revealed.press(c.card)}
					>
						{#if open && !held}<ActMark radius={7} inset={0} still={acts?.chosen} />{/if}
						{#if d}<SuitGlyph suit={d.suit} size={22} />{/if}
						<span>
							<b>{d?.name ?? 'Hidden'}</b>
							{#if acts}<small>{open ? 'use it once' : 'used'}</small>{/if}
						</span>
					</button>
				</li>
			{/each}
		</ul>
	{/if}
</div>

<style>
	.board {
		display: grid;
		gap: 0.45rem;
		font-size: 0.78rem;
	}
	.line {
		display: flex;
		align-items: center;
		gap: 0.3rem;
	}
	.line img {
		width: 20px;
		height: 24px;
		object-fit: contain;
	}
	.line b,
	.top b {
		font-size: 1rem;
	}
	.soft {
		color: var(--ink-soft);
	}
	.suits {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.35rem;
	}
	.suits li {
		display: grid;
		gap: 0.2rem;
		border: 1px solid var(--line-strong);
		border-radius: 0.45rem;
		padding: 0.25rem 0.3rem;
	}
	.suits li.out {
		border: 2px solid var(--ink);
		padding: calc(0.25rem - 1px) calc(0.3rem - 1px);
	}
	.top {
		display: flex;
		align-items: center;
		gap: 0.25rem;
	}
	.track {
		display: grid;
		grid-template-columns: repeat(5, 1fr);
		gap: 2px;
	}
	.track i {
		border: 1px solid var(--line-strong);
		border-radius: 3px;
		font-size: 0.68rem;
		font-style: normal;
		line-height: 1.15rem;
		text-align: center;
		color: var(--ink-soft);
	}
	.track .built {
		background: var(--sunken);
	}
	.track .now {
		border-color: var(--ink);
		font-weight: 800;
		color: var(--ink);
	}
	.says {
		font-size: 0.7rem;
		line-height: 1.15;
		color: var(--ink-soft);
	}
	.out .says {
		font-weight: 750;
		color: var(--ink);
	}
	.shown {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.35rem;
	}
	.first {
		order: -1;
	}
	.card {
		position: relative;
		display: flex;
		width: 100%;
		height: 2.75rem;
		align-items: center;
		gap: 0.35rem;
		border: 1px solid var(--line-strong);
		border-radius: 0.45rem;
		background: var(--surface);
		padding: 0 0.4rem;
		text-align: left;
		line-height: 1.12;
	}
	.card span {
		display: grid;
		min-width: 0;
	}
	.card b {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.card small {
		color: var(--ink-soft);
	}
	.card.done {
		opacity: 0.6;
	}
	.card.held {
		background: var(--accent);
		color: var(--accent-ink);
	}
	.held small {
		color: inherit;
	}
	.card:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	@container (max-width: 15rem) {
		.card small {
			display: none;
		}
		.card b {
			white-space: normal;
		}
	}
</style>
