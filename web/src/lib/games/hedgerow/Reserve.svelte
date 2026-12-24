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
	import { HABITAT_NAME } from './text.js';

	interface Props {
		player: PlayerView;
		wide: boolean;
		theirs?: boolean;
		/** Its owner's colour, round another player's. */
		colour?: string;
		marks: Marks | null;
		/** The habitat picked for the bird in hand. */
		picked?: Habitat | null;
		/** Eggs being laid (or paid, below 0), by `spotKey`. */
		eggs?: ReadonlyMap<string, number>;
		/** Lit by the story: a bird whose power works, or those a score counts. */
		lit?: readonly string[];
		/** A score is being counted: what each lit bird adds; the others step back. */
		counting?: Counting | null;
		/** Not landed yet (the story). */
		hide?: string | null;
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
		colour,
		marks,
		picked = null,
		eggs,
		lit = [],
		counting = null,
		hide = null,
		onuse,
		onspace,
		onspot,
		onread
	}: Props = $props();
	const art = useArt('hedgerow');
	const DOES: Record<Habitat, { verb: string; gets: SignId; price: SignId | null }> = {
		copse: { verb: 'Feed', gets: 'die', price: 'card' },
		meadow: { verb: 'Lay', gets: 'egg', price: null },
		mere: { verb: 'Draw', gets: 'card', price: 'egg' }
	};
	const cols = [0, 1, 2, 3, 4];
</script>

{#snippet head(h: Habitat, n: number)}
	{@const d = DOES[h]}
	<b class="place" style:color={hue(h)}>
		{#if wide}<Sign of={h} />{HABITAT_NAME[h]}{:else}<Sign of={h} />{/if}
	</b>
	{#if wide}<span class="verb">{d.verb}</span>{/if}
	<span class="gets num">{yieldOf(h, n)}<Sign of={d.gets} size={1.15} /></span>
	{#if oneMore(n)}
		<span class="extra num">
			+1{#if wide}&nbsp;for&nbsp;{#if d.price}<Sign of={d.price} />{:else}a food{/if}{/if}
		</span>
	{/if}
{/snippet}

<div
	class="reserve"
	class:wide
	class:theirs
	data-mine={theirs ? undefined : ''}
	style:--owner={colour}
>
	{#each HABITATS as h, i (h)}
		{@const row = player.rows[i]}
		{@const can = marks?.use.has(h) ?? false}
		<section
			class="strip"
			aria-label="{HABITAT_NAME[h]}: {row.length} birds"
			style:grid-row={i + 2}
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
					aria-label="{DOES[h].verb} in {HABITAT_NAME[h]}: {yieldOf(h, row.length)}"
				>
					{@render head(h, row.length)}
					{#if can}<ActMark radius={9} inset={0} />{/if}
				</button>
			{/if}
			{#each cols as col (col)}
				{@const key = spotKey({ habitat: h, col })}
				{@const p = key === hide ? undefined : row[col]}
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
	.theirs .strip {
		border-color: var(--owner);
		border-width: 3px;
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
		background: color-mix(in srgb, var(--hg-paper) 90%, transparent);
		color: var(--hg-ink);
		line-height: 1.2;
		text-align: center;
	}
	button.use:enabled {
		background: var(--hg-paper);
		cursor: pointer;
	}
	button.use:enabled:hover,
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
		font: 800 0.95rem/1.15 var(--font-brand);
	}
	.verb {
		font: 800 1.1rem/1.15 var(--font-brand);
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
		font-size: 0.8125rem;
		font-weight: 600;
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
			flex-direction: column;
			gap: 0;
			font-size: 0.875rem;
		}
		.verb {
			font-size: 1rem;
		}
		.extra {
			font-size: 0.75rem;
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
