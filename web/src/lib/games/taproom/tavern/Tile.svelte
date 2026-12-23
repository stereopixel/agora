<!--
	One tile of a tavern: its painting, what it does in words, the dice on it, and the price of
	improving it, lit when you can pay. `dice`: it takes dice, so it is larger and can be tapped. An
	improved tile says so and has no price.
-->
<script lang="ts">
	import ActMark from '#lib/design/ActMark.svelte';
	import {
		TILES,
		TILE_NAME,
		type PlayerView,
		type SpaceName,
		type Tile
	} from '#lib/engine/taproom.js';
	import Amount from '../Amount.svelte';
	import { TILE_TEXT } from '../data.js';
	import Die from '../Die.svelte';
	import type { Marks } from '../marks.js';
	import { paint } from '../paint.js';
	import { diceAt, improveCost, liftsFor, liftsLeft, upgradesFor } from '../plan.js';
	import type { Planner } from '../planner.svelte.js';

	interface Props {
		tile: Tile;
		p: PlayerView;
		seat: number;
		yours: boolean;
		plan: Planner;
		marks: Marks | null;
		/** It takes dice. */
		dice?: boolean;
	}
	let { tile, p, seat, yours, plan, marks, dice = false }: Props = $props();

	const up = $derived(p.upgraded[TILES.indexOf(tile)]);
	const art = $derived(paint.tile(tile, up) ?? paint.card({ kind: 'table' }));
	const space = $derived(dice ? { type: tile as Exclude<SpaceName, 'table'> } : null);
	const here = $derived(space ? diceAt(p, space) : []);
	const many = $derived(tile === 'brewer' || tile === 'monk');
	/** What it does tonight, with the staff drawn. */
	const text = $derived.by(() => {
		if (tile === 'brewer') return `Each 1 or 6: ${(up ? 2 : 1) + p.drawn[4]} Beer`;
		if (tile === 'dishwasher') {
			const left = yours ? liftsLeft(p) : p.dishCap;
			return p.dishCap ? `${left} of ${p.dishCap} lifts left` : 'No lifts tonight';
		}
		if (tile === 'server') {
			const n = p.drawn[2] + (up ? 1 : 0);
			return n ? `${n} more ${n === 1 ? 'die' : 'dice'} tonight` : 'No more dice tonight';
		}
		if (up) return TILE_TEXT[tile].better.replace(' every evening', '').replace(' overnight', '');
		return TILE_TEXT[tile].base;
	});
	/** The same on a phone's small tile: "Any → 1 Beer". */
	const brief = $derived.by(() => {
		const n = up ? { cashbox: 3, barrel: 2, brewer: 2, monk: 2 } : null;
		switch (tile) {
			case 'cashbox':
				return `Any: ${n?.cashbox ?? 1} Thaler${n ? 's' : ''}`;
			case 'barrel':
				return `Any: ${n?.barrel ?? 1} Beer`;
			case 'brewer':
				return `1 or 6: ${(n?.brewer ?? 1) + p.drawn[4]} Beer`;
			default:
				return `5: +${n?.monk ?? 1} space${n ? 's' : ''}`;
		}
	});
	const free = $derived(yours && !!marks?.tiles.has(tile));
	const ways = $derived(yours && plan.spending ? upgradesFor(plan.legal, tile) : []);
	const cost = $derived(improveCost(tile, ways.at(-1)?.returns ?? 0));
	const pressed = $derived(
		plan.staged?.from === `tile:${tile}` || plan.ways?.[0].from === `tile:${tile}`
	);
	const aimed = $derived(yours && !!space && plan.aim?.type === space.type);
</script>

<div
	class="tile"
	class:dice
	class:up
	data-tile={tile}
	data-tut={yours ? `tile:${tile}` : undefined}
>
	{#if space}
		<button
			type="button"
			class="cover"
			class:aimed
			disabled={!yours}
			aria-label="{TILE_NAME[tile]}: {text}{here.length ? `, ${here.length} dice on it` : ''}"
			onclick={() => plan.tapSpace(space)}
		></button>
	{/if}
	<span class="art"><img src={art} alt="" /></span>
	<div class="words">
		<b>{tile === 'tables' ? 'More tables' : TILE_NAME[tile]}</b>
		<small class="long">{text}</small>
		{#if space}<small class="brief">{brief}</small>{/if}
	</div>
	{#if space}
		<span class="dice-row">
			{#each here as d (d.id)}
				<Die
					value={d.value}
					seat={d.white ? null : seat}
					size={null}
					boost={liftsFor(p, space, d.value) ?? 0}
				/>
			{/each}
			{#if !here.length || many}<span class="slot">{many ? '+' : ''}</span>{/if}
		</span>
	{/if}
	{#if up}
		<span class="done" title="Improved">
			{dice ? 'Improved' : '✓'}<span class="sr-only"> Improved</span>
		</span>
	{:else if free}
		<button type="button" class="price ready" class:pressed onclick={() => plan.improve(tile)}>
			{dice ? 'Improve free' : 'Free'}
		</button>
	{:else}
		<button
			type="button"
			class="price"
			class:ready={ways.length > 0}
			class:pressed={yours && pressed}
			disabled={!yours}
			aria-disabled={!ways.length}
			data-tut={yours ? `improve:${tile}` : undefined}
			title="{TILE_TEXT[tile].better}, and a Noble joins your deck"
			aria-label="Improve the {TILE_NAME[tile]} for {cost} Thalers: {TILE_TEXT[tile].better}"
			onclick={() => plan.improve(tile)}
		>
			{dice ? 'Improve' : ''}
			<Amount of="thaler" n={cost} size={15} />
		</button>
	{/if}
	{#if (space && marks?.spaces.has(space.type)) || free}
		<ActMark radius={10} inset={3} still={marks?.still} />
	{/if}
</div>

<style>
	.tile {
		position: relative;
		display: grid;
		min-width: 0;
		grid-template-columns: auto minmax(0, 1fr) auto;
		align-items: center;
		gap: 0.1rem 0.4rem;
		border: var(--ui-w) solid var(--ui-panel-line);
		border-radius: 0.6rem;
		background: var(--surface);
		padding: 0.3rem 0.4rem;
	}
	.tile.dice {
		--die: 2.1rem;
		grid-template-columns: auto minmax(0, 1fr);
		grid-template-areas: 'art words' 'art dice' 'price price';
		padding: 0.4rem 0.45rem 0.45rem;
	}
	.tile.up {
		background: color-mix(in srgb, var(--tp-gold) 18%, var(--surface));
	}
	.cover {
		position: absolute;
		inset: 0;
		border-radius: inherit;
	}
	.cover:not(:disabled):hover {
		background: color-mix(in srgb, var(--ink) 5%, transparent);
	}
	.aimed {
		outline: 3px solid var(--accent);
		outline-offset: 1px;
	}
	/* the painted tiles keep their foot bare for a die: only what stands on them is shown */
	.art {
		width: 2.3rem;
		height: 2.3rem;
		overflow: hidden;
		border-radius: 0.35rem;
		pointer-events: none;
	}
	.art img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		scale: 1.45;
		transform-origin: 50% 8%;
	}
	.dice .art {
		grid-area: art;
		width: 4.4rem;
		height: 4.4rem;
		align-self: center;
	}
	.brief {
		display: none;
	}
	.words {
		display: grid;
		min-width: 0;
		line-height: 1.15;
		pointer-events: none;
	}
	.dice .words {
		grid-area: words;
	}
	b {
		font-size: 0.86rem;
	}
	small {
		color: var(--ink-soft);
		font-size: 0.74rem;
	}
	.dice-row {
		display: flex;
		min-height: var(--die);
		grid-area: dice;
		gap: 0.25rem;
		overflow: visible;
		pointer-events: none;
	}
	/* many dice close up on each other, so the tile keeps its size */
	.dice-row > :global(*) {
		min-width: 0;
		flex: 0 1 var(--die);
	}
	.slot {
		display: grid;
		width: var(--die);
		height: var(--die);
		place-items: center;
		border: 1.5px dashed var(--line-strong);
		border-radius: 0.4rem;
		color: var(--ink-soft);
	}
	.price,
	.done {
		position: relative;
		display: inline-flex;
		min-height: 1.75rem;
		align-items: center;
		justify-content: center;
		gap: 0.3rem;
		border-radius: 0.4rem;
		font-size: 0.74rem;
		font-weight: 700;
	}
	.price {
		border: 1px solid var(--line);
		background: var(--surface-2);
		padding: 0 0.4rem;
		color: var(--ink-soft);
	}
	.done {
		color: var(--good);
	}
	.dice > :is(.price, .done) {
		grid-area: price;
	}
	/* what you can pay for stands up from its tile, the same as a row of the shop */
	.price.ready {
		border: 2px solid var(--accent);
		background: color-mix(in srgb, var(--accent) 12%, var(--surface));
		box-shadow: 2px 2px 0 var(--shadow-ink);
		color: var(--ink);
	}
	.price.pressed {
		background: var(--accent);
		color: var(--accent-ink);
		box-shadow: none;
	}
	/* up to a small laptop: the smaller tiles are their words and price */
	@media (max-width: 1380px) {
		.tile:not(.dice) {
			grid-template-columns: minmax(0, 1fr) auto;
		}
		.tile:not(.dice) .art {
			display: none;
		}
	}
	/* a phone: what it does and its dice only; improving has its own tab */
	@media (max-width: 1023px) and (orientation: portrait),
		(max-height: 540px) and (min-aspect-ratio: 4/3) {
		.tile.dice {
			--die: 1.65rem;
			grid-template-areas: 'words' 'dice';
			grid-template-columns: minmax(0, 1fr);
			padding: 0.25rem 0.35rem 0.3rem;
			gap: 0.15rem;
		}
		.dice .art,
		.long,
		.dice > :is(.price, .done) {
			display: none;
		}
		.brief {
			display: block;
			white-space: nowrap;
		}
		b {
			font-size: 0.78rem;
		}
		small {
			font-size: 0.7rem;
		}
	}
</style>
