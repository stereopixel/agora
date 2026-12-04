<!--
	The one slot of your mat's hand, the same height whether it holds the deeds to choose from or
	your tiles (a planned one stays in the tray).
-->
<script lang="ts">
	import { MAP, TRADES } from '#lib/engine/quayside.js';
	import type { PrivateView } from '#lib/engine/quayside.js';
	import type { TileCount } from './tiles.js';
	import TradeTile from './TradeTile.svelte';

	let {
		side,
		width = $bindable(0),
		showDeeds,
		showTiles,
		dealt,
		isKept,
		tiles,
		crowded,
		tradePick,
		canBuild,
		busy,
		quarterOf,
		ontoggleDeed,
		onpickTrade
	}: {
		side: boolean;
		width?: number;
		showDeeds: boolean;
		showTiles: boolean;
		dealt: PrivateView['deeds'];
		isKept: (card: number) => boolean;
		tiles: TileCount[];
		crowded: boolean;
		tradePick: number | null;
		canBuild: boolean;
		busy: boolean;
		quarterOf: (lot: number) => string;
		ontoggleDeed: (card: number) => void;
		onpickTrade: (trade: number) => void;
	} = $props();
</script>

{#snippet locator(lot: number)}
	{@const l = MAP.lots[lot]}
	{@const q = MAP.quarters[l.quarter]}
	<svg
		class="locator"
		viewBox="-0.15 -0.15 {q.w + 0.3} {q.h + 0.3}"
		width="36"
		height="42"
		aria-hidden="true"
	>
		<rect
			x="-0.15"
			y="-0.15"
			width={q.w + 0.3}
			height={q.h + 0.3}
			rx="0.3"
			fill="var(--qs-pavement)"
		/>
		{#each MAP.lots.filter((x) => x.quarter === l.quarter) as c (c.index)}
			<rect
				x={c.x - q.x + 0.08}
				y={c.y - q.y + 0.08}
				width="0.84"
				height="0.84"
				rx="0.12"
				fill={c.index === lot ? 'var(--qs-ink)' : 'var(--qs-lot)'}
			/>
		{/each}
	</svg>
{/snippet}

<!-- one slot, the same height whether it holds deeds or tiles -->
<div class="tray flex w-full items-center gap-2 px-1" class:side bind:clientWidth={width}>
	{#if showDeeds}
		<ul
			class="swipe flex min-w-0 flex-1 gap-1.5 px-1 pt-2 pb-1 sm:justify-center sm:gap-2"
			aria-label="Your deeds"
		>
			{#each dealt as d (d.card)}
				{@const on = isKept(d.card)}
				<li>
					<button
						class="deed"
						class:on
						aria-pressed={on}
						aria-label="Lot {d.lot !== null ? d.lot + 1 : '?'}{d.lot !== null
							? `, ${quarterOf(d.lot)}`
							: ''}"
						disabled={busy}
						onclick={() => ontoggleDeed(d.card)}
					>
						<span class="deed-head">Deed</span>
						<span class="text-2xl leading-none font-semibold tabular-nums">
							{d.lot !== null ? d.lot + 1 : '?'}
						</span>
						{#if d.lot !== null}
							{@render locator(d.lot)}
						{/if}
					</button>
				</li>
			{/each}
		</ul>
	{:else if showTiles}
		<ul
			class="tiles swipe flex min-w-0 flex-1 gap-1.5 px-1 pt-2 pb-1 sm:justify-center sm:gap-2"
			class:compact={!side && crowded}
			aria-label="Your tiles"
		>
			{#each tiles as t (t.trade)}
				<li>
					<button
						class="tile"
						class:on={tradePick === t.trade}
						class:used={t.n < 1}
						aria-pressed={canBuild ? tradePick === t.trade : undefined}
						aria-label="{TRADES[t.trade].name} tile, complete at {TRADES[t.trade].full}{t.total > 1
							? `, ${t.total} of them`
							: ''}{t.planned ? `, ${t.planned} planned` : ''}"
						title={TRADES[t.trade].name}
						disabled={!canBuild || busy || t.n < 1}
						onclick={() => onpickTrade(t.trade)}
					>
						<TradeTile trade={t.trade} size="md" count={t.n < 1 ? t.total : t.n} />
						<span class="name">{t.planned && t.n < 1 ? 'Planned' : TRADES[t.trade].name}</span>
					</button>
				</li>
			{:else}
				<li class="col-span-full py-2 text-sm text-ink-soft">No tiles in hand.</li>
			{/each}
		</ul>
	{/if}
</div>

<style>
	/* every deed is the same card, whatever the shape of its block */
	.deed {
		display: flex;
		width: 4.6rem;
		height: 7rem;
		flex-direction: column;
		align-items: center;
		gap: 0.3rem;
		border-radius: 0.75rem;
		border: 1px solid var(--qs-lot-edge);
		background: var(--qs-lot);
		padding: 0.4rem 0.6rem 0.5rem;
		color: var(--qs-ink);
		box-shadow: var(--shadow-card);
		transition: transform 0.15s;
	}
	.deed-head {
		align-self: stretch;
		border-bottom: 1px solid var(--qs-lot-edge);
		padding-bottom: 0.2rem;
		color: var(--qs-ink-soft);
		font-size: 0.62rem;
		font-weight: 700;
		letter-spacing: 0.12em;
		text-transform: uppercase;
	}
	.deed.on {
		transform: translateY(-0.35rem);
		box-shadow:
			0 0 0 2.5px var(--accent),
			var(--shadow-card);
	}
	/* A tile in hand is the tile and its name, with no card round it. */
	.tile {
		display: flex;
		/* one width whatever the name, so the tiles line up */
		width: 5.5rem;
		flex-direction: column;
		align-items: center;
		gap: 0.35rem;
		border-radius: 0.75rem;
		border: 1.5px solid transparent;
		padding: 0.5rem 0 0.35rem;
		color: var(--ink);
		white-space: nowrap;
		transition: transform 0.15s;
	}
	.tile .name {
		max-width: 100%;
		overflow: hidden;
		text-overflow: ellipsis;
		font-size: 0.75rem;
		font-weight: 650;
		line-height: 1.1;
	}
	.tile:disabled {
		cursor: default;
		opacity: 1;
	}
	/* Every tile of the trade is in the plan: still in the tray, just set aside. */
	.tile.used :global(svg),
	.tile.used .name {
		opacity: 0.55;
	}
	.tile.on {
		transform: translateY(-0.35rem);
		border-color: var(--accent);
		background: var(--surface);
		box-shadow:
			0 0 0 1.5px var(--accent),
			var(--shadow-card);
	}
	@media (hover: hover) and (prefers-reduced-motion: no-preference) {
		.tile:not(:disabled):hover {
			border-color: var(--accent);
		}
	}
	/* Phones swipe a row that doesn't fit; wider screens wrap it, so no scroll bar. */
	/* Deeds are the tallest thing the tray holds: it keeps their height, so nothing moves. */
	.tray {
		min-height: 7.25rem;
	}
	/* More tiles than fit: the tile alone (its name is in the label), so they stay on one row. */
	.compact .tile {
		width: 3.6rem;
	}
	.compact .name {
		display: none;
	}
	/* In the column beside the board: cards wrap, the Offer button goes full width below. */
	.tray.side {
		flex-direction: column;
		align-items: stretch;
	}
	.tray.side ul {
		flex-wrap: wrap;
		justify-content: flex-start;
	}
	/* tiles keep to three columns there */
	.tray.side ul.tiles {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		align-content: start;
	}
	.tray.side li .tile {
		width: 100%;
	}
	.swipe {
		overflow-x: auto;
		overflow-y: hidden;
		scrollbar-width: none;
	}
	.swipe::-webkit-scrollbar {
		display: none;
	}
	@media (prefers-reduced-motion: reduce) {
		.deed,
		.tile {
			transition: none;
		}
	}
</style>
