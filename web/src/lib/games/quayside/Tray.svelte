<!--
	Your mat's inventory tray: deeds to choose from (during keeping) AND your shop tiles in hand
	(always visible whenever you hold any, including during deed selection so you can plan around
	your inventory). A planned tile stays in the tray, dimmed.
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

	/** On narrow bottom-mat screens (`!side`), switch between deeds and tiles in place so the mat
	 * never grows mid-game and shrinks the board. In `side` mode both show at once. */
	let peekTiles = $state(false);
	$effect(() => {
		if (!showDeeds) peekTiles = false;
	});
	const tileCount = $derived(tiles.reduce((n, t) => n + t.total, 0));
	const showDeedsNow = $derived(showDeeds && (side || !peekTiles));
	const showTilesNow = $derived(
		showTiles && (side ? !showDeeds || tiles.length > 0 : !showDeeds || peekTiles)
	);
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

<div class="tray flex w-full flex-col gap-2 px-1" class:side bind:clientWidth={width}>
	{#if !side && showDeeds && showTiles && tiles.length > 0}
		<div class="peek-bar" role="tablist" aria-label="Inventory view">
			<button
				class="peek-tab"
				class:on={!peekTiles}
				role="tab"
				aria-selected={!peekTiles}
				onclick={() => (peekTiles = false)}
			>
				Deeds ({dealt.length})
			</button>
			<button
				class="peek-tab"
				class:on={peekTiles}
				role="tab"
				aria-selected={peekTiles}
				onclick={() => (peekTiles = true)}
			>
				Your tiles ({tileCount})
			</button>
		</div>
	{/if}

	{#if showDeedsNow}
		<div class="section">
			{#if side}<p class="sec-head">Deeds to choose</p>{/if}
			<ul
				class="swipe flex min-w-0 flex-1 gap-1.5 px-1 pt-1.5 pb-1 sm:justify-center sm:gap-2"
				aria-label="Your deeds"
			>
				{#each dealt as d (d.card)}
					{@const on = isKept(d.card)}
					<li>
						<button
							class="deed"
							class:on
							data-tut={d.lot !== null ? `deed:${d.lot}` : undefined}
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
		</div>
	{/if}

	{#if showTilesNow}
		<div class="section" class:sub={side && showDeeds}>
			{#if side}
				<p class="sec-head">Your tiles ({tileCount})</p>
			{/if}
			<ul
				class="tiles swipe flex min-w-0 flex-1 gap-1.5 px-1 pt-1 pb-1 sm:justify-center sm:gap-2"
				class:compact={!side && crowded}
				data-tut="my-tiles"
				aria-label="Your tiles"
			>
				{#each tiles as t (t.trade)}
					<li>
						<button
							class="tile"
							class:on={tradePick === t.trade}
							class:used={t.n < 1}
							data-tut="tile:{t.trade}"
							aria-pressed={canBuild ? tradePick === t.trade : undefined}
							aria-label="{TRADES[t.trade].name} tile, complete at {TRADES[t.trade].full}{t.total >
							1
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
		</div>
	{/if}
</div>

<style>
	.tray {
		position: relative;
		min-height: 5.9rem;
	}
	@media (min-width: 640px) {
		.tray {
			min-height: 7.25rem;
		}
	}
	.peek-bar {
		position: absolute;
		top: -0.15rem;
		right: 0.25rem;
		z-index: 2;
		display: inline-flex;
		gap: 0.15rem;
		border-radius: 999px;
		border: 1px solid var(--line-strong);
		background: var(--surface-2);
		padding: 0.1rem;
	}
	.peek-tab {
		border-radius: 999px;
		padding: 0.12rem 0.45rem;
		font-size: 0.68rem;
		font-weight: 650;
		color: var(--ink-soft);
	}
	.peek-tab.on {
		background: var(--surface);
		color: var(--ink);
		box-shadow: var(--shadow-card);
	}
	.section {
		display: flex;
		width: 100%;
		flex-direction: column;
		gap: 0.25rem;
	}
	.section.sub {
		border-top: 1px solid var(--line);
		padding-top: 0.45rem;
	}
	.sec-head {
		padding-inline: 0.25rem;
		font-family: var(--font-display);
		font-size: 0.78rem;
		font-weight: 700;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--ink-soft);
	}
	/* every deed is the same card, whatever the shape of its block */
	.deed {
		display: flex;
		width: 3.85rem;
		height: 5.5rem;
		flex-direction: column;
		align-items: center;
		gap: 0.15rem;
		border-radius: 0.6rem;
		border: 1.5px solid var(--qs-lot-edge);
		background: var(--qs-lot);
		padding: 0.25rem 0.35rem 0.3rem;
		color: var(--qs-ink);
		box-shadow: var(--shadow-card);
		transition: transform 0.15s;
	}
	.deed .locator {
		width: 28px;
		height: 32px;
	}
	@media (min-width: 640px) {
		.deed {
			width: 4.5rem;
			height: 6.75rem;
			gap: 0.25rem;
			border-radius: 0.65rem;
			padding: 0.35rem 0.55rem 0.45rem;
		}
		.deed .locator {
			width: 36px;
			height: 42px;
		}
	}
	.deed-head {
		align-self: stretch;
		border-bottom: 1px solid var(--qs-lot-edge);
		padding-bottom: 0.15rem;
		color: var(--qs-ink-soft);
		font-size: 0.6rem;
		font-weight: 700;
		letter-spacing: 0.12em;
		text-transform: uppercase;
	}
	.deed.on {
		transform: translateY(-0.3rem);
		box-shadow:
			0 0 0 2.5px var(--accent),
			var(--shadow-card);
	}
	/* A tile in hand is the tile and its name, with no card round it. */
	.tile {
		display: flex;
		width: 5.25rem;
		flex-direction: column;
		align-items: center;
		gap: 0.3rem;
		border-radius: 0.65rem;
		border: 1.5px solid transparent;
		padding: 0.4rem 0 0.3rem;
		color: var(--ink);
		white-space: nowrap;
		transition: transform 0.15s;
	}
	.tile .name {
		max-width: 100%;
		overflow: hidden;
		text-overflow: ellipsis;
		font-size: 0.72rem;
		font-weight: 650;
		line-height: 1.1;
	}
	.tile:disabled {
		cursor: default;
		opacity: 1;
	}
	/* Every tile of the trade is in the plan: still in the tray, just set aside. */
	.tile.used :global(svg),
	.tile.used :global(img),
	.tile.used .name {
		opacity: 0.5;
	}
	.tile.on {
		transform: translateY(-0.3rem);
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
	/* More tiles than fit: the tile alone (its name is in the label), so they stay on one row. */
	.compact .tile {
		width: 3.1rem;
		padding: 0.2rem 0;
	}
	.compact .name {
		display: none;
	}
	/* In the column beside the board: cards wrap, tiles keep to three columns. */
	.tray.side {
		align-items: stretch;
	}
	.tray.side ul {
		flex-wrap: wrap;
		justify-content: flex-start;
	}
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
