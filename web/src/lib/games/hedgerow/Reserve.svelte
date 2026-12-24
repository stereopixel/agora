<!--
	A reserve: three habitats, each a painted strip with its action at the head and five places for
	birds. The head is the one place a habitat is used from. Yours takes your taps; another player's
	(`theirs`) is only to look at.
-->
<script lang="ts">
	import type { Habitat, Perch, PlayerView, Spot } from '#lib/engine/hedgerow.js';
	import { HABITATS } from '#lib/engine/hedgerow.js';
	import ActMark from '#lib/design/ActMark.svelte';
	import { cssUrl, useArt } from '#lib/skins/art.js';
	import BirdCard from './BirdCard.svelte';
	import Counted, { type Counting } from './Counted.svelte';
	import { bird, oneMore, RULES, spotKey, yieldOf } from './data.js';
	import type { Marks } from './marks.js';
	import { paint } from './paint.js';
	import Sign from './Sign.svelte';
	import { hue, type Sign as SignId } from './symbols.js';
	import { DOES as VERB, HABITAT_NAME } from './text.js';
	import { callers } from './turn.js';

	interface Props {
		player: PlayerView;
		wide: boolean;
		theirs?: boolean;
		marks: Marks | null;
		/** The habitat picked for the bird in hand. */
		picked?: Habitat | null;
		/** Eggs being laid (or paid, below 0), by `spotKey`. */
		eggs?: ReadonlyMap<string, number>;
		/** Lit by the story: a bird whose power works, or those a score counts. */
		lit?: readonly string[];
		/** A score is being counted: what each lit bird adds; the others step back. */
		counting?: Counting | null;
		/** The habitat in use: on another player's the rest step back. */
		row?: Habitat | null;
		/** The bird its turn has come to (`spotKey`). */
		at?: string | null;
		/** The habitat pointed at in the bar: which birds would call, and in what order. */
		pointed?: Habitat | null;
		onuse?: (h: Habitat) => void;
		onspace?: (h: Habitat) => void;
		onspot?: (s: Spot) => void;
		/** To read a bird (a phone's are too small for words). */
		onread?: (p: Perch) => void;
	}
	let {
		player,
		wide,
		theirs = false,
		marks,
		picked = null,
		eggs,
		lit = [],
		counting = null,
		row: using = null,
		at = null,
		pointed = null,
		onuse,
		onspace,
		onspot,
		onread
	}: Props = $props();
	const art = useArt('hedgerow');
	const DOES: Record<Habitat, { gets: SignId; price: SignId | null }> = {
		copse: { gets: 'die', price: 'card' },
		meadow: { gets: 'egg', price: null },
		mere: { gets: 'card', price: 'egg' }
	};
	const cols = [0, 1, 2, 3, 4];
	/** Where the turn is along a row in use: at a bird, or past the last one before any has called. */
	const along = (h: Habitat, n: number) =>
		at?.startsWith(`${h}:`) ? Number(at.split(':')[1]) : Math.min(n, 4);
</script>

{#snippet head(h: Habitat, n: number)}
	{@const d = DOES[h]}
	{#if wide}
		<b class="verb">{VERB[h]}</b>
		<span class="place"><Sign of={h} size={1.2} />{HABITAT_NAME[h]}</span>
	{:else}<b class="place"><Sign of={h} /></b>{/if}
	<span class="gets num">{yieldOf(h, n)}<Sign of={d.gets} size={1.15} /></span>
	{#if oneMore(n)}
		<span class="extra num">
			+1{#if wide}&nbsp;for{#if d.price}&nbsp;<Sign of={d.price} />{:else}{' '}a&nbsp;food{/if}{/if}
		</span>
	{/if}
{/snippet}

<div class="reserve" class:wide class:theirs data-mine={theirs ? undefined : ''}>
	{#each HABITATS as h, i (h)}
		{@const row = player.rows[i]}
		{@const order = pointed === h ? callers(player, h) : []}
		{@const can = marks?.use.has(h) ?? false}
		<section
			class="strip"
			class:using={using === h}
			class:pointed={pointed === h}
			class:back={theirs && using !== null && using !== h}
			aria-label="{HABITAT_NAME[h]}: {row.length} birds"
			style:grid-row={i + 1}
			style:--band={cssUrl(paint.reserve(h, art()))}
			style:--ink-h={hue(h)}
			style:--ground-h={hue(h, 'ground')}
		>
			{#if theirs}
				<div class="use" data-use={h}>{@render head(h, row.length)}</div>
			{:else}
				<button
					class="use"
					disabled={!can}
					onclick={() => onuse?.(h)}
					data-tut="use:{h}"
					data-use={h}
					aria-label="{VERB[h]} in {HABITAT_NAME[h]}: {yieldOf(h, row.length)}"
				>
					{@render head(h, row.length)}
					{#if can}<ActMark radius={9} inset={0} />{/if}
				</button>
			{/if}
			{#each cols as col (col)}
				{@const key = spotKey({ habitat: h, col })}
				{@const p = row[col]}
				<div class="spot" data-spot={key} data-tut={theirs ? undefined : `spot:${key}`}>
					{#if p}
						{@const tap = marks?.spots.has(key) || (picked && eggs && p.eggs > 0)}
						<BirdCard
							id={p.bird}
							perch={p}
							more={eggs?.get(key) ?? 0}
							tiny={!wide}
							lit={marks?.spots.has(key)}
							on={lit.includes(key)}
							dim={!!counting && !lit.includes(key)}
							onclick={tap
								? () => onspot?.({ habitat: h, col })
								: !wide
									? () => onread?.(p)
									: undefined}
							label={tap ? `${bird(p.bird).name}, ${p.eggs} eggs` : undefined}
						/>
						{#if order.includes(col)}
							<b class="order num" title="Calls">{order.indexOf(col) + 1}</b>
						{/if}
						{#if counting}<Counted {counting} at={key} tiny={!wide} />{/if}
					{:else}
						{@const next = col === row.length}
						{@const open = next && !!marks?.spaces.has(h)}
						<button
							class="space"
							class:open
							class:chosen={next && picked === h}
							disabled={!open}
							onclick={() => onspace?.(h)}
							aria-label="{HABITAT_NAME[h]}, space {col + 1}, {RULES.eggCost[col]} eggs"
						>
							{#if RULES.eggCost[col]}
								<span class="num price">{RULES.eggCost[col]}<Sign of="egg" /></span>
							{/if}
							{#if open}<ActMark radius={9} inset={0} />{/if}
						</button>
					{/if}
				</div>
			{/each}
			{#if using === h && row.length}
				<span class="walk" aria-hidden="true">
					<i style:--at={along(h, row.length)}><b></b></i>
				</span>
			{/if}
		</section>
	{/each}
</div>

<style>
	.reserve {
		display: contents;
	}
	.strip {
		position: relative;
		display: grid;
		min-height: 0;
		grid-template-columns: subgrid;
		grid-template-rows: minmax(0, 1fr);
		grid-column: 1 / -1;
		border: 2px solid var(--ink-h);
		border-radius: 0.7rem;
		background: var(--ground-h) var(--band) center / cover;
		padding: 0.25rem;
	}
	/* the row in use, or the one pointed at, stands out; on another player's turn the rest step back */
	.strip {
		transition: filter 200ms;
	}
	.using,
	.pointed {
		outline: 3px solid var(--hg-now);
		outline-offset: 0;
	}
	.back {
		filter: saturate(0.45) brightness(0.82);
	}
	.order {
		position: absolute;
		z-index: 2;
		top: 42%;
		left: 50%;
		display: grid;
		width: 2rem;
		height: 2rem;
		place-items: center;
		translate: -50% -50%;
		border: 2px solid var(--hg-ink);
		border-radius: 99px;
		background: var(--hg-now);
		color: var(--hg-ink);
		font: 800 1.1rem/1 var(--font-brand);
	}
	/* the marker walks the row, from the right to the left, past each bird */
	.walk {
		pointer-events: none;
		position: absolute;
		z-index: 2;
		inset: 0.05rem 0.05rem 0.05rem auto;
		display: block;
		width: var(--run, 88.8%);
		--gap: 0.35rem;
	}
	.walk i {
		position: absolute;
		inset-block: 0;
		width: calc((100% - 4 * var(--gap)) / 5);
		transform: translateX(calc(var(--at) * (100% + var(--gap))));
		border: 4px solid var(--hg-now);
		border-radius: 0.8rem;
		box-shadow: 0 0 0 2px var(--hg-ink);
		transition: transform 420ms cubic-bezier(0.4, 0, 0.2, 1);
	}
	/* which way it goes */
	.walk b {
		position: absolute;
		top: 50%;
		left: -0.8rem;
		width: 0.9rem;
		height: 1.3rem;
		translate: 0 -50%;
		background: var(--hg-ink);
		clip-path: polygon(100% 0, 100% 100%, 0 50%);
	}
	.reserve:not(.wide) .walk {
		--run: 86.3%;
		--gap: 0.2rem;
	}
	.reserve:not(.wide) .walk i {
		border-width: 3px;
		border-radius: 0.6rem;
	}
	.reserve:not(.wide) .walk b {
		display: none;
	}
	@media (prefers-reduced-motion: reduce) {
		.walk i,
		.strip {
			transition: none;
		}
	}
	.use {
		position: relative;
		display: flex;
		min-width: 0;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.1rem;
		border-radius: 0.5rem;
		background: var(--ink-h);
		color: var(--hg-paper);
		line-height: 1.2;
		text-align: center;
		--sign-plate: var(--hg-paper);
	}
	button.use:enabled {
		box-shadow: inset 0 0 0 4px var(--hg-paper);
		cursor: pointer;
	}
	button.use:enabled:hover {
		filter: brightness(1.15);
	}
	.space.open:hover {
		background: color-mix(in srgb, var(--accent) 14%, var(--hg-paper));
	}
	.use {
		container-type: inline-size;
	}
	.place {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		font: 650 0.875rem/1.15 var(--font-sans);
	}
	.verb {
		font: 800 1.25rem/1.15 var(--font-brand);
	}
	.gets {
		display: inline-flex;
		align-items: center;
		gap: 0.15rem;
		font-size: 1.15rem;
		font-weight: 800;
	}
	.extra {
		display: inline-flex;
		align-items: center;
		font-size: 0.75rem;
		font-weight: 600;
		letter-spacing: -0.01em;
		white-space: nowrap;
	}
	.spot {
		position: relative;
		min-width: 0;
		min-height: 0;
	}
	.space {
		position: relative;
		display: grid;
		width: 100%;
		height: 100%;
		place-items: center;
		border: 1.5px dashed color-mix(in srgb, var(--ink-h) 55%, transparent);
		border-radius: 0.6rem;
		background: color-mix(in srgb, var(--hg-paper) 45%, transparent);
		color: var(--hg-ink);
		font-size: 0.95rem;
		font-weight: 750;
	}
	.price {
		border-radius: 0.45rem;
		background: color-mix(in srgb, var(--hg-paper) 88%, transparent);
		padding: 0.1rem 0.35rem;
	}
	.space.open {
		border-color: transparent;
		background: var(--hg-paper);
		cursor: pointer;
	}
	.space.chosen {
		border: 2.5px solid var(--accent);
	}
	/* a narrow column: the sign over the name */
	@container (max-width: 6.4rem) {
		.place {
			font-size: 0.8125rem;
		}
		.place :global(.sign) {
			display: none;
		}
		.verb {
			font-size: 1.05rem;
		}
		.extra {
			font-size: 0.8125rem;
		}
	}
	.reserve:not(.wide) .strip {
		border-width: 1.5px;
		padding: 0.12rem;
	}
	.reserve:not(.wide) .place {
		font-size: 1.15rem;
	}
	.reserve:not(.wide) .gets {
		font-size: 0.95rem;
	}
</style>
