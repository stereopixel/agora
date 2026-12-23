<!-- A seat's figures: coins, strength, what its conflicts brought, and its points as they stand. -->
<script lang="ts">
	import type { CityView } from '#lib/engine/colossi.js';
	import { board } from './data.js';
	import Mark from './Mark.svelte';
	import { coinsText } from './words.js';

	let {
		city,
		stages = false,
		points = true,
		score = city.points,
		size = 20
	}: {
		city: CityView;
		score?: number;
		size?: number;
		stages?: boolean;
		points?: boolean;
	} = $props();
	const wars = $derived(city.conflicts.reduce((n, c) => n + c.points, 0));
</script>

<span class="figures">
	{#if stages && city.side !== null}
		<span>
			<Mark of="stage" {size} n="{city.stages}/{board(city).length}" label="Stages raised" />
		</span>
	{/if}
	<span data-stat="coins">
		<Mark of="coin" {size} n={city.coins} label={coinsText(city.coins)} />
	</span>
	<span data-stat="strength">
		<Mark of="strength" {size} n={city.arms} label="Strength {city.arms}" />
	</span>
	{#if city.conflicts.length}
		<span data-stat="victory">
			<Mark
				of="victory"
				{size}
				n={wars > 0 ? `+${wars}` : wars < 0 ? `−${-wars}` : 0}
				label="Conflicts so far: {wars} points"
			/>
		</span>
	{/if}
	{#if points}
		<span data-stat="score" class="score">
			<Mark of="point" {size} n={score} label="{score} points as things stand" />
		</span>
	{/if}
</span>

<style>
	.figures {
		display: inline-flex;
		align-items: center;
		gap: 0.55rem;
		font-size: 1rem;
	}
	.figures > span {
		display: inline-flex;
	}
	.score {
		font-size: 1.15em;
	}
</style>
