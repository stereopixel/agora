<!--
	Your hand, in its card on your side of the table: the deeds to choose from (while keeping) and
	your shop tiles, two chips to a row: the tile (its size plate and ×N on it) and its name,
	nothing more. A planned tile stays, set aside. While a trade is lit (`lights.ts`) the chips in
	it are ringed in the colour of whose they become, tagged Give/Get, and the rest step back.
-->
<script lang="ts">
	import { litStyle } from '#lib/design/table/seats.js';
	import type { Lit } from '#lib/design/table/spotlight.svelte.js';
	import { MAP, TRADES } from '#lib/engine/quayside.js';
	import type { PrivateView } from '#lib/engine/quayside.js';
	import type { TileCount } from './tiles.js';
	import ActMark from '#lib/design/ActMark.svelte';
	import TradeTile from './TradeTile.svelte';

	let {
		showDeeds,
		showTiles,
		dealt,
		isKept,
		tiles,
		tradePick,
		canBuild,
		busy,
		quarterOf,
		ontoggleDeed,
		onpickTrade,
		lit,
		dim = false,
		yours
	}: {
		showDeeds: boolean;
		showTiles: boolean;
		dealt: PrivateView['deeds'];
		isKept: (card: number) => boolean;
		tiles: TileCount[];
		tradePick: number | null;
		canBuild: boolean;
		busy: boolean;
		quarterOf: (lot: number) => string;
		ontoggleDeed: (card: number) => void;
		onpickTrade: (trade: number) => void;
		/** A pile in a trade being made or looked at (`lights.ts`). */
		lit?: (trade: number) => Lit | undefined;
		/** Something is lit: the tiles that aren't step back. */
		dim?: boolean;
		/** Your biggest business of a trade: how many shops it has (0: none). */
		yours: (trade: number) => number;
	} = $props();

	const both = $derived(showDeeds && showTiles);
	/** A soft hyphen where a compound name may break: "Smoke-house" on two lines, not "Smokehou…". */
	const breakable = (name: string) => name.replace(/(house|monger|maker|walk|yard)$/, '\u00ad$1');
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

<div class="tray" data-hand>
	{#if showDeeds}
		<div class="part">
			{#if both}<p class="sub">Deeds to choose</p>{/if}
			<ul class="deeds" aria-label="Your deeds">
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
							<span class="num text-2xl leading-none">
								{d.lot !== null ? d.lot + 1 : '?'}
							</span>
							{#if d.lot !== null}
								{@render locator(d.lot)}
							{/if}
							{#if !on && !busy}<ActMark radius={8} />{/if}
						</button>
					</li>
				{/each}
			</ul>
		</div>
	{/if}

	{#if showTiles}
		<div class="part">
			{#if both}<p class="sub">Tiles</p>{/if}
			<ul class="rows" data-tut="my-tiles" aria-label="Your tiles">
				{#each tiles as t (t.trade)}
					{@const tr = TRADES[t.trade]}
					{@const have = yours(t.trade)}
					{@const l = lit?.(t.trade)}
					<li>
						<button
							class="row well"
							class:on={tradePick === t.trade}
							class:used={t.n < 1}
							class:spot-dim={dim && !l}
							class:lit={!!l}
							style={l ? litStyle(l.seat) : undefined}
							data-tut="tile:{t.trade}"
							aria-pressed={canBuild ? tradePick === t.trade : undefined}
							aria-label="{tr.name} tile, complete at {tr.full}{t.total > 1
								? `, ${t.total} of them`
								: ''}{have ? `, yours has ${have}` : ''}{t.planned ? `, ${t.planned} planned` : ''}"
							disabled={!canBuild || busy || t.n < 1}
							onclick={() => onpickTrade(t.trade)}
						>
							{#if canBuild && !busy && t.n > 0 && tradePick === null}<ActMark />{/if}
							<TradeTile trade={t.trade} size="sm" count={t.n < 1 ? t.total : t.n} />
							<span class="what">
								<b>{breakable(tr.name)}</b>
								{#if t.planned && t.n < 1}<small>Planned</small>{/if}
							</span>
							{#if l}<span class="spot-tag tag" style={litStyle(l.seat)} aria-hidden="true">
									{l.role === 'give' ? 'Give' : 'Get'}
								</span>{/if}
						</button>
					</li>
				{:else}
					<li class="none">No tiles in hand.</li>
				{/each}
			</ul>
		</div>
	{/if}
</div>

<style>
	.tray {
		display: flex;
		flex-direction: column;
		gap: 0.6rem;
	}
	.part {
		display: flex;
		flex-direction: column;
		gap: 0.35rem;
	}
	.sub {
		font-family: var(--font-mono);
		font-size: 0.68rem;
		font-weight: 700;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		color: var(--ink-soft);
	}
	.deeds {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
		padding-top: 0.3rem;
	}
	/* every deed is the same card, whatever the shape of its block */
	.deed {
		position: relative;
		display: flex;
		width: 3.85rem;
		height: 5.5rem;
		flex-direction: column;
		align-items: center;
		gap: 0.15rem;
		border-radius: 0.5rem;
		border: 2px solid var(--qs-lot-edge);
		background: var(--qs-lot);
		padding: 0.25rem 0.35rem 0.3rem;
		color: var(--qs-ink);
		box-shadow: 2px 2px 0 var(--shadow-ink);
		transition: transform 0.15s;
	}
	.deed .locator {
		width: 28px;
		height: 32px;
	}
	.deed-head {
		align-self: stretch;
		border-bottom: 1px solid var(--qs-lot-edge);
		padding-bottom: 0.15rem;
		color: var(--qs-ink-soft);
		font-family: var(--font-mono);
		font-size: 0.58rem;
		font-weight: 700;
		letter-spacing: 0.1em;
		text-align: center;
		text-transform: uppercase;
	}
	.deed.on {
		transform: translateY(-0.3rem);
		border-color: var(--accent);
		box-shadow:
			0 0 0 2px var(--accent),
			2px 2px 0 var(--shadow-ink);
	}
	.rows {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.4rem;
	}
	.row {
		position: relative;
		display: flex;
		width: 100%;
		min-height: 3rem;
		align-items: center;
		gap: 0.4rem;
		overflow: visible;
		padding: 0.4rem 0.35rem 0.4rem 0.5rem;
		color: var(--ink);
		text-align: left;
		transition: transform 0.15s;
	}
	.row:disabled {
		cursor: default;
		opacity: 1;
	}
	.what {
		display: grid;
		min-width: 0;
		flex: 1;
		line-height: 1.15;
	}
	.what b {
		overflow: hidden;
		/* a narrow sidebar: a long name breaks onto a second line (Smoke-house), never "Smokehou…" */
		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		font-size: 0.78rem;
		font-weight: 700;
		overflow: hidden;
		hyphens: manual;
		line-height: 1.1;
	}
	.what small {
		font-size: 0.72rem;
		color: var(--ink-soft);
	}
	/* in a trade: the chip is ringed in the colour of whose the tile becomes (an outline: it moves
	   nothing), and what happens to it sits on the chip's top-right corner, over no tile mark */
	.row.lit {
		outline: 2px solid var(--lit);
		outline-offset: -1px;
	}
	.tag {
		position: absolute;
		top: -0.6rem;
		right: 0.5rem;
		z-index: 2;
		padding: 0.05rem 0.4rem;
		font-size: 0.62rem;
		line-height: 1rem;
	}
	/* every tile of the trade is in the plan: still here, set aside */
	.row.used .what,
	.row.used :global(img) {
		opacity: 0.5;
	}
	.row.on {
		border-color: var(--accent);
		box-shadow: 0 0 0 2px var(--accent);
		transform: translateX(0.2rem);
	}
	@media (hover: hover) {
		.row:not(:disabled):hover {
			border-color: var(--accent);
		}
	}
	.none {
		grid-column: 1 / -1;
		padding: 0.25rem;
		font-size: 0.85rem;
		color: var(--ink-soft);
	}
	@media (prefers-reduced-motion: reduce) {
		.deed,
		.row {
			transition: none;
		}
	}
</style>
