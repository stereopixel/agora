<!-- What a building or a stage gives, in marks: "1 coin and 1 point for each ...". The words are in
     `words.ts` (`effectText`), beside the marks wherever there is room. -->
<script lang="ts">
	import type { Effect } from '#lib/engine/colossi.js';
	import { DISCIPLINES } from './data.js';
	import Goods from './Goods.svelte';
	import Mark from './Mark.svelte';
	import type { CoSymbol } from './symbols.js';
	import { effectText, POWERS } from './words.js';

	let { effects, size = 20 }: { effects: readonly Effect[]; size?: number } = $props();
	const counted = (e: Extract<Effect, { type: 'per' }>): CoSymbol =>
		e.count.of === 'family'
			? e.count.family
			: ({ stages: 'stage', victories: 'victory', chained: 'chain' } as const)[e.count.of];
	const WHO = { you: '', neighbours: '◂ ▸', three: '◂ you ▸' } as const;
	const SIDE = { left: '◂', right: '▸', both: '◂ ▸' } as const;
</script>

<span class="effects">
	{#each effects as e, i (i)}
		<span class="one" role="img" aria-label={effectText(e)} title={effectText(e)}>
			{#if e.type === 'goods'}
				<Goods sets={e.units} {size} />
			{:else if e.type === 'points'}
				<Mark of="point" {size} n={e.n} label="" />
			{:else if e.type === 'coins'}
				<Mark of="coin" {size} n="+{e.n}" label="" />
			{:else if e.type === 'arms'}
				{#each { length: e.n }, k (k)}<Mark of="strength" {size} label="" />{/each}
			{:else if e.type === 'study'}
				<Mark of={e.discipline} {size} label="" />
			{:else if e.type === 'studyAny'}
				{#each DISCIPLINES as d, k (d)}{#if k}<i>/</i>{/if}<Mark
						of={d}
						size={size * 0.8}
						label=""
					/>{/each}
			{:else if e.type === 'per'}
				{#if e.coins}<Mark of="coin" {size} n="+{e.coins}" label="" />{/if}
				{#if e.points}<Mark of="point" {size} n={e.points} label="" />{/if}
				<i>per</i><Mark of={counted(e)} {size} label="" />
				{#if WHO[e.who]}<i>{WHO[e.who]}</i>{/if}
			{:else if e.type === 'discount'}
				<Goods sets={[e.goods]} size={size * 0.8} /><i>{SIDE[e.side]}</i>
				<Mark of="coin" {size} n={1} label="" />
			{:else}
				<b class="power">{POWERS[e.power].name}</b>
			{/if}
		</span>
	{/each}
</span>

<style>
	.effects,
	.one {
		display: inline-flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.15rem 0.45rem;
		line-height: 1.1;
	}
	.one {
		gap: 0.1rem 0.2rem;
	}
	i {
		font-style: normal;
		font-weight: 700;
	}
	.power {
		font-weight: 800;
	}
</style>
