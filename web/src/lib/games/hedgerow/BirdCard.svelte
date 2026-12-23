<!--
	A bird, the same card in a hand, on the path and in a reserve: its painting, its habitats, name and
	cost, what it is worth, its nest and wingspan, and all its power does. In a reserve (`perch`) the
	cost gives way to what lies on it: eggs, stored food, tucked cards.
-->
<script lang="ts">
	import type { Perch } from '#lib/engine/hedgerow.js';
	import { FOODS } from '#lib/engine/hedgerow.js';
	import GameCard from '#lib/design/GameCard.svelte';
	import { useArt } from '#lib/skins/art.js';
	import Cost from './Cost.svelte';
	import { bird } from './data.js';
	import { fitWords } from './fit-words.js';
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
	/** Its longest word, which a phone's tiny card must fit. */
	const longest = $derived(Math.max(...b.name.split(/[\s-]/).map((w) => w.length)));
	const kind = $derived(b.power.type);
</script>

{#snippet homes()}
	{#each b.homes as h (h)}<Sign of={h} named />{/each}
{/snippet}
{#snippet cost()}<Cost of={b} />{/snippet}
{#snippet worth()}<span class="pts" title="Points">{b.points}<Sign of="point" /></span>{/snippet}

{#snippet facts()}
	<span class="facts num" class:perched={!!perch}>
		{#if !perch}{@render worth()}{/if}
		{#if nest}
			<span
				class="eggs"
				class:some={eggs > 0}
				class:more={more !== 0}
				title="{NEST_NAME[b.nest]}, room for {b.room}"
				data-eggs={perch ? '' : undefined}
			>
				<Sign of={nest} size={1.6} />
				{#if perch}<b>{eggs}</b>/{b.room}{:else}{b.room}{/if}<span class="egg">
					<Sign of="egg" size={1.1} />
				</span>
			</span>
		{/if}
		{#if perch}
			{#each stored as [f, n] (f)}
				<span class="on-it" title="Stored: a point each">{n}<Sign of={f} /></span>
			{/each}
			{#if perch.tucked}
				<span class="on-it" title="Tucked: a point each">{perch.tucked}<Sign of="tuck" /></span>
			{/if}
		{:else}
			<span class="span" title="Wingspan">{b.span} cm</span>
		{/if}
	</span>
{/snippet}

{#snippet rules()}
	{@render facts()}
	{#if does}
		<span class="says">
			<b class="when {kind}">{does.when}</b>
			<Says says={does.says} />
		</span>
	{/if}
{/snippet}

{#snippet onIt()}
	{#if tiny}<span class="tiny num">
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
	{@attach fitWords(whole || tiny ? null : `${id}:${JSON.stringify(perch ?? 0)}`)}
>
	<GameCard
		art={paint.bird(id, art())}
		pos="50% 24%"
		name={b.name}
		lead={perch || tiny ? undefined : homes}
		cost={perch ? worth : cost}
		rules={tiny ? undefined : rules}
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
		--card-window: 0px;
		--card-rim: 2px;
	}
	/* `fitWords`: a small card's words are set smaller, down to a size still read */
	.bird-card :global(.box) {
		font-size: calc(clamp(0.74rem, 6.6cqw, 1.1rem) * var(--fit, 1));
	}
	.bird-card:not(.tiny-card) :global(.top .name) {
		font-size: calc(clamp(0.75rem, 8.4cqw, 1.45rem) * var(--fit, 1));
	}
	.facts {
		display: flex;
		align-items: center;
		gap: 0.15rem 0.5rem;
		font-weight: 700;
		white-space: nowrap;
	}
	.facts > span,
	.pts {
		display: inline-flex;
		align-items: center;
		gap: 0.12em;
	}
	.span {
		margin-left: auto;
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
		.facts {
			gap: 0.25rem;
		}
		.facts:not(.perched) .egg {
			display: none;
		}
	}
	.tiny-card :global(.top .name) {
		font-size: clamp(0.5rem, calc(150cqw / var(--longest)), 0.75rem);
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
