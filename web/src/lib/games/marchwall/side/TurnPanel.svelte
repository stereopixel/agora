<!--
	The tile being placed, large, and the followers that could go with it. Tap the tile to turn it.
	The chips are the spots on the map, in words: pointing at one lights its feature, a tap sends a
	follower there. On another player's turn it shows their tile.
-->
<script lang="ts">
	import Icon from '#lib/design/Icon.svelte';
	import { seatVar } from '#lib/design/table/seats.js';
	import { pieceKey, samePiece } from '#lib/engine/marchwall.js';
	import type { Draft } from '../draft.svelte.js';
	import { signOf } from '../symbols.js';
	import { choiceRow, type Choice } from '../table.logic.js';
	import TileArt from '../TileArt.svelte';

	interface Props {
		draft: Draft;
		/** Layout of the drawn tile; null until it is turned over. */
		drawn: number | null;
		/** Tiles left to draw. */
		left: number;
		/** Tells one drawn tile from the next, so each turns over as it comes. */
		turnKey: string;
		seat: number;
		supply: number;
		who: (seat: number) => string;
		/** When you play, while someone else does. */
		next: string;
		onturn: () => void;
		onsend: (c: Choice | null) => void;
	}
	let { draft, drawn, left, turnKey, seat, supply, who, next, onturn, onsend }: Props = $props();
	const mine = $derived(draft.myMove);
	const rot = $derived(mine ? (draft.space?.rot ?? draft.turned) : 0);
	const rows = $derived(
		drawn === null || !draft.space
			? []
			: draft.choices.map((c) => ({
					c,
					...choiceRow(c, draft.choices, { layout: drawn, rot }, { supply, who })
				}))
	);
	const stuck = $derived(!!draft.space && draft.fits < 2);
</script>

<div class="turn-panel">
	<div class="top">
		<button
			class="tile"
			data-tut="drawn-tile"
			disabled={!mine || stuck}
			aria-label={mine ? 'Turn your tile' : 'The tile being placed'}
			style:--edge={mine ? 'var(--accent)' : seatVar(seat)}
			onclick={onturn}
		>
			{#if drawn !== null}
				{#key turnKey}
					<svg viewBox="-2 -38 104 140" class="face" aria-hidden="true">
						<TileArt layout={drawn} {rot} />
					</svg>
				{/key}
			{:else}
				<span class="back" aria-hidden="true"></span>
			{/if}
		</button>
		<div class="words">
			<b>
				{drawn === null ? 'Drawing a tile' : mine ? 'Your tile' : `${who(seat)}’s tile`}
			</b>
			{#if mine}
				<button class="btn-secondary turn" disabled={stuck} onclick={onturn}>
					<Icon name="refresh" size={16} />{stuck ? 'Fits one way' : 'Turn'}
				</button>
			{/if}
			<span class="left" data-tut="tiles-left"><b class="num">{left}</b> left to draw</span>
		</div>
	</div>
	<div class="send" role="group" aria-label="Send a follower">
		{#if !mine}
			<p>{next}</p>
		{:else if !draft.space}
			<p>Lay the tile on the map to see where a follower could go.</p>
		{:else}
			{#each rows as r (pieceKey(r.c.piece))}
				{@const picked = !!draft.choice && samePiece(draft.choice.piece, r.c.piece)}
				<button
					class="row"
					class:picked
					disabled={!r.c.open}
					aria-pressed={picked}
					data-tut="send:{pieceKey(r.c.piece)}"
					onclick={() => onsend(r.c)}
				>
					<svg viewBox="0 0 24 24" aria-hidden="true">
						<path d={signOf(r.c.feature.kind).d} />
					</svg>
					<span class="what">
						<b>
							{r.title}{#if r.where}<small>{r.where}</small>{/if}
						</b>
						<span>{r.line}</span>
					</span>
					{#if r.now}<span class="now num">+{r.now}</span>{/if}
				</button>
			{/each}
		{/if}
	</div>
</div>

<style>
	.turn-panel {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.6rem;
	}
	.top {
		display: flex;
		align-items: center;
		gap: 0.8rem;
	}
	.tile {
		display: grid;
		width: 6.9rem;
		height: 7.9rem;
		flex: none;
		place-items: center;
		border: 2px solid var(--edge);
		border-radius: var(--ui-radius);
		background: var(--surface-2);
		cursor: pointer;
	}
	.tile:disabled {
		cursor: default;
	}
	.face {
		width: 6.2rem;
		height: 7.5rem;
		overflow: visible;
		animation: over 0.45s ease-out;
	}
	@keyframes over {
		from {
			transform: rotateY(90deg) scale(0.9);
		}
	}
	.back {
		width: 5.6rem;
		height: 5.6rem;
		border: 1.5px dashed var(--line-strong);
		border-radius: 0.4rem;
	}
	.words {
		display: grid;
		justify-items: start;
		gap: 0.45rem;
	}
	.words > b {
		font-size: 1.05rem;
	}
	.turn {
		display: flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.4rem;
		padding-inline: 0.7rem;
		white-space: nowrap;
	}
	.left {
		font-size: 0.85rem;
		color: var(--ink-soft);
	}
	.left b {
		color: var(--ink);
	}
	.send {
		display: grid;
		/* three rows, the most a tile offers: the claims below never move */
		min-height: 9.7rem;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		align-content: start;
		gap: 0.35rem;
	}
	.send p {
		grid-column: 1 / -1;
		color: var(--ink-soft);
		font-size: 0.85rem;
	}
	.row {
		position: relative;
		display: flex;
		min-height: 3rem;
		align-items: center;
		gap: 0.45rem;
		border: 1px solid var(--line-strong);
		border-radius: 0.5rem;
		background: var(--surface);
		padding: 0.2rem 0.45rem;
		text-align: left;
		line-height: 1.2;
	}
	.row:not(:disabled):hover {
		background: var(--surface-2);
	}
	.row:disabled {
		border-style: dashed;
		color: var(--ink-soft);
	}
	.row.picked {
		border-color: var(--accent);
		box-shadow: inset 0 0 0 1px var(--accent);
	}
	.row svg:first-child {
		width: 1.3rem;
		height: 1.3rem;
		flex: none;
		fill: currentColor;
	}
	.what {
		min-width: 0;
		flex: 1;
	}
	.what b {
		display: block;
		font-size: 0.84rem;
	}
	.what small {
		margin-left: 0.3rem;
		font-size: 0.76rem;
		font-weight: 500;
		color: var(--ink-soft);
	}
	.what span {
		font-size: 0.78rem;
		color: var(--ink-soft);
	}
	.now {
		border-radius: 0.3rem;
		background: var(--good);
		padding: 0.05rem 0.4rem;
		color: var(--surface);
		font-weight: 750;
	}
	/* on a phone the sheet is short and wide: the tile beside its followers */
	@media (max-width: 767px) {
		.turn-panel {
			grid-template-columns: auto minmax(0, 1fr);
		}
		.top {
			flex-direction: column;
			align-items: flex-start;
			gap: 0.4rem;
		}
		.tile {
			width: 5.4rem;
			height: 6.2rem;
		}
		.face {
			width: 4.9rem;
			height: 5.9rem;
		}
		.back {
			width: 4rem;
			height: 4rem;
		}
		.send {
			min-height: 0;
		}
		/* the bar has Turn, and the tile itself turns */
		.turn,
		.words > b {
			display: none;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.face {
			animation: none;
		}
	}
</style>
