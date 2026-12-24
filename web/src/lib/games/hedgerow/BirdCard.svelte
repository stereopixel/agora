<!--
	A bird, the same card in a hand, in the bird tray and in a reserve: its painting, its habitats, name and
	cost, what it is worth, its nest and wingspan, and all its power does. In a reserve (`perch`) the
	cost gives way to what lies on it: eggs, stored food, tucked cards.
-->
<script lang="ts">
	import type { Perch } from '#lib/engine/hedgerow.js';
	import { FOODS } from '#lib/engine/hedgerow.js';
	import GameCard from '#lib/design/GameCard.svelte';
	import { cssUrl, useArt } from '#lib/skins/art.js';
	import Cost from './Cost.svelte';
	import { bird, slug } from './data.js';
	import { fitCard, placeOf } from './fit-card.js';
	import { paint } from './paint.js';
	import Says from './Says.svelte';
	import Sign from './Sign.svelte';
	import { hue, type Sign as SignId } from './symbols.js';
	import { NEST_NAME, power } from './text.js';

	interface Props {
		id: number;
		perch?: Perch;
		/** Eggs being laid on it now, not yet there; or leaving it (below 0). */
		more?: number;
		/** So small that it only shows its picture and what lies on it (a phone's board). */
		tiny?: boolean;
		/** 5 : 7, for a card on its own. */
		whole?: boolean;
		on?: boolean;
		lit?: boolean;
		dim?: boolean;
		label?: string;
		onclick?: () => void;
	}
	let {
		id,
		perch,
		more = 0,
		tiny = false,
		whole = false,
		on = false,
		lit = false,
		dim = false,
		label,
		onclick
	}: Props = $props();
	const art = useArt('hedgerow');
	const b = $derived(bird(id));
	const does = $derived(power(b));
	const nest = $derived(b.nest === 'none' ? null : (`nest-${b.nest}` as SignId));
	const stored = $derived(
		FOODS.flatMap((f, i) => (perch?.stored[i] ? [[f, perch.stored[i]] as const] : []))
	);
	const eggs = $derived((perch?.eggs ?? 0) + more);
	/** Its longest line, which a phone's tiny card must fit: a word, or half of a long name. */
	const longest = $derived(
		Math.max(Math.ceil(b.name.length * 0.62), ...b.name.split(/[\s-]/).map((w) => w.length))
	);
	const kind = $derived(b.power.type);
</script>

{#snippet homes()}
	{#each b.homes as h (h)}<Sign of={h} named />{/each}
{/snippet}
{#snippet cost()}<Cost of={b} />{/snippet}
{#snippet worth()}<span class="pts" title="Points">{b.points}<Sign of="point" /></span>{/snippet}

{#snippet facts()}
	<span class="facts num">
		<span class="pill">
			{#if !perch}{@render worth()}{/if}
			{#if nest}
				<span class="eggs" class:more={more !== 0} title="{NEST_NAME[b.nest]}, room for {b.room}">
					<Sign of={nest} size={1.5} />{#if perch}<b>{eggs}</b>/{/if}{b.room}<span class="egg">
						<Sign of="egg" size={1.05} />
					</span>
				</span>
			{/if}
		</span>
		{#if !perch}
			<span class="pill" title="Wingspan"><span>{b.span}<small>cm</small></span></span>
		{:else if stored.length || perch.tucked}
			<span class="pill">
				{#each stored as [f, n] (f)}
					<span title="Stored: a point each">{n}<Sign of={f} /></span>
				{/each}
				{#if perch.tucked}
					<span title="Tucked: a point each">{perch.tucked}<Sign of="tuck" /></span>
				{/if}
			</span>
		{/if}
	</span>
{/snippet}

{#snippet rules()}
	{#if does}
		<span class="says">
			<b class="when {kind}">{does.when}</b>
			<Says says={does.says} />
		</span>
	{/if}
{/snippet}

{#snippet onIt()}
	{#if !tiny}{@render facts()}{:else}<span class="tiny num">
			{@render worth()}
			{#if perch}
				{#if b.room}<span class:some={eggs > 0} class:more={more !== 0}>
						{eggs}<Sign of="egg" size={1.1} />
					</span>{/if}
				{#each stored as [f, n] (f)}<span>{n}<Sign of={f} size={1.1} /></span>{/each}
				{#if perch.tucked}<span>{perch.tucked}<Sign of="tuck" size={1.1} /></span>{/if}
			{/if}
		</span>{/if}
{/snippet}

<span
	class="bird-card {kind}"
	class:tiny-card={tiny}
	style:--longest={longest}
	data-bird={id}
	style:--picture={cssUrl(paint.bird(id, art()))}
	{@attach fitCard(`${id}:${JSON.stringify(perch ?? 0)}`, placeOf(slug(b.name), art()))}
>
	<GameCard
		art={paint.bird(id, art())}
		pos="50% 0"
		name={b.name}
		lead={perch || tiny ? undefined : homes}
		cost={perch ? worth : cost}
		rules={tiny || !does ? undefined : rules}
		tone={hue(b.homes[0])}
		fill={!whole}
		alone={tiny}
		keep
		{on}
		{lit}
		{dim}
		label={label ?? `${b.name}, ${b.points} points`}
		{onclick}
	>
		{@render onIt()}
	</GameCard>
</span>

<style>
	.bird-card {
		display: grid;
		width: 100%;
		height: 100%;
		min-width: 0;
		min-height: 0;
		--card-window: 1.2rem;
		--card-rim: 2px;
		/* paintings go muddy on the dark boxes */
		--sign-plate: var(--hg-paper);
	}
	/* `fitCard`: small cards set their words smaller, and move the bird out from under its name */
	.bird-card :global(.box) {
		font-size: calc(clamp(0.74rem, 6.6cqw, 1.1rem) * var(--fit, 1));
	}
	.bird-card:not(.tiny-card) :global(.top .name) {
		font-size: max(0.66rem, clamp(0.75rem, 8.4cqw, 1.45rem) * var(--name-fit, 1));
	}
	/* the painting whole, its quiet edge drawn out to the card's sides behind it */
	.bird-card :global(.face) {
		background: var(--card-ground) var(--picture) 0 var(--art-top, 0) / 2000% var(--art-side, 100%);
	}
	.bird-card :global(.art) {
		inset: var(--art-top, 0) auto auto 50%;
		width: var(--art-side, 100%);
		height: var(--art-side, 100%);
		translate: -50% 0;
		mask: linear-gradient(90deg, transparent, black 12% 88%, transparent);
	}
	/* on the picture's foot, over the words' box: what it is worth, its nest, its wingspan */
	.facts {
		position: absolute;
		inset: auto clamp(0.15rem, 2.5cqw, 0.45rem) 0.1rem;
		display: flex;
		align-items: end;
		justify-content: space-between;
		font-size: calc(clamp(0.74rem, 6.6cqw, 1.1rem) * var(--fit, 1));
		font-weight: 750;
		line-height: 1.3;
		white-space: nowrap;
	}
	.pill,
	.pill > span,
	.pts {
		display: inline-flex;
		align-items: center;
		gap: 0.12em;
	}
	.pill {
		flex-direction: var(--facts, column);
		align-items: start;
		gap: 0 0.3em;
		border-radius: 0.4rem;
		background: color-mix(in srgb, var(--card-ground) 82%, transparent);
		padding: 0 0.35em;
	}
	small {
		font-size: 0.85em;
		font-weight: 600;
	}
	.eggs b {
		font-weight: 800;
	}
	.more {
		border-radius: 0.3rem;
		background: var(--accent);
		padding-inline: 0.2rem;
		color: var(--accent-ink);
	}
	.says {
		display: block;
		text-wrap: pretty;
	}
	@container card (max-width: 8.25rem) {
		.pill {
			padding-inline: 0.2em;
		}
		.egg {
			display: none;
		}
	}
	.tiny-card :global(.top .name) {
		font-size: clamp(0.46rem, calc(132cqw / var(--longest)), 0.72rem);
	}
	.when {
		border-radius: 0.25rem;
		background: var(--hg-calls);
		padding: 0 0.28em 0.05em;
		color: var(--hg-paper);
		font-weight: 750;
	}
	.when.arrives {
		background: var(--hg-arrives);
	}
	.when.watches {
		background: var(--hg-watches);
	}
	.tiny {
		position: absolute;
		inset: auto 0 0;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0 0.25rem;
		background: color-mix(in srgb, var(--card-ground) 82%, transparent);
		font-size: 0.75rem;
		font-weight: 750;
		line-height: 1.35;
	}
	.tiny > span {
		display: inline-flex;
		align-items: center;
		gap: 0.05em;
	}
</style>
