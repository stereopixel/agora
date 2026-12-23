<!-- A field study, a secret goal: what it counts, what it pays, and how you stand. -->
<script lang="ts">
	import type { StudyView } from '#lib/engine/hedgerow.js';
	import GameCard from '#lib/design/GameCard.svelte';
	import { useArt } from '#lib/skins/art.js';
	import { study } from './data.js';
	import { paint } from './paint.js';
	import Says from './Says.svelte';
	import Sign from './Sign.svelte';
	import { asks, pays } from './text.js';

	interface Props {
		of: StudyView;
		whole?: boolean;
		/** Leave out how you stand (nothing counted yet). */
		fresh?: boolean;
		on?: boolean;
		lit?: boolean;
		onclick?: () => void;
	}
	let { of, whole = false, fresh = false, on = false, lit = false, onclick }: Props = $props();
	const art = useArt('hedgerow');
	const s = $derived(study(of.study));
</script>

{#snippet rules()}
	<span class="asks"><Says says={asks(s.ask)} /></span>
	<span class="pays num">{pays(s)}</span>
	{#if !fresh}
		<span class="now num">
			You have {of.count}: <b>{of.points}<Sign of="point" /></b>
		</span>
	{/if}
{/snippet}
{#snippet lead()}<Sign of="study" />{/snippet}

<span class="study-card" data-study={of.study}>
	<GameCard
		art={paint.study(of.study, art())}
		name={s.name}
		{lead}
		{rules}
		keep
		fill={!whole}
		tone="var(--hg-study)"
		{on}
		{lit}
		label="{s.name}, a field study"
		{onclick}
	/>
</span>

<style>
	.study-card {
		display: grid;
		width: 100%;
		height: 100%;
		min-width: 0;
		--card-window: 0px;
		--card-rim: 2px;
	}
	.asks {
		font-weight: 700;
	}
	.pays,
	.now {
		display: block;
	}
	.now b {
		display: inline-flex;
		align-items: center;
	}
</style>
