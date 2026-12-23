<!-- A monument going up: its painting shows from the ground to the last stage raised, and what isn't
     raised yet is only drawn. Each stage's band says what it takes and gives. -->
<script lang="ts">
	import type { CityView } from '#lib/engine/colossi.js';
	import { useArt } from '#lib/skins/art.js';
	import { board, monument } from './data.js';
	import Goods from './Goods.svelte';
	import { paint } from './paint.js';
	import Says from './Says.svelte';
	import { costText, effectsText } from './words.js';

	interface Props {
		city: CityView;
		seat: number;
		/** The picture alone, with a pip for each stage. */
		small?: boolean;
		size?: number;
		/** Large, to read before choosing it. */
		big?: boolean;
		/** What the stages take and give stands beside the painting, each at its height. */
		beside?: boolean;
		/** Painted to the top, whatever stands: what it would be. */
		whole?: boolean;
	}
	let {
		city,
		seat,
		small = false,
		size = 18,
		big = false,
		beside = false,
		whole = false
	}: Props = $props();
	const art = useArt('colossi');
	let w = $state(0);
	let h = $state(0);
	const m = $derived(monument(city));
	const stages = $derived(board(city));
	/** Room for sentences in a stage's band. */
	const roomy = $derived(w >= 185 && h / Math.max(stages.length, 1) >= 84);
	const up = $derived(whole ? 1 : stages.length ? city.stages / stages.length : 0);
</script>

<div
	class="monument"
	class:small
	class:big
	class:beside
	bind:clientWidth={w}
	bind:clientHeight={h}
	role="group"
	aria-label="{m.name}: {city.stages} of {stages.length} stages raised"
	data-monument={seat}
>
	<div class="painting">
		<img class="sketch" src={paint.sketch(city.monument, art())} alt="" draggable="false" />
		<img
			class="raised"
			src={paint.monument(city.monument, city.side, art())}
			alt=""
			draggable="false"
			style:clip-path="inset({(1 - up) * 100}% 0 0 0)"
		/>
	</div>
	<ol>
		{#each stages as s, i (i)}
			<li
				class:done={i < city.stages}
				class:next={i === city.stages}
				data-stage="{seat}:{i}"
				aria-label="Stage {i + 1}{i < city.stages ? ', raised' : ''}: {effectsText(
					s.effects
				)} Costs {costText(s.cost)}."
			>
				{#if !small}
					<span class="says">
						{#if i >= city.stages}<span class="cost">
								<Goods cost={s.cost} size={size - 2} />
							</span>{/if}
						<Says effects={s.effects} {size} brief={!roomy && !beside} />
					</span>
				{/if}
			</li>
		{/each}
	</ol>
</div>

<style>
	.painting {
		position: absolute;
		inset: 0;
	}
	.monument {
		position: relative;
		overflow: hidden;
		min-height: 0;
		border-radius: 0.6rem;
		background: var(--co-stone);
	}
	img.sketch,
	img.raised {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.raised {
		transition: clip-path 0.9s cubic-bezier(0.3, 0.8, 0.4, 1);
	}
	ol {
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column-reverse;
	}
	li {
		display: flex;
		min-height: 0;
		flex: 1;
		align-items: flex-end;
		border-top: 1.5px dashed color-mix(in srgb, var(--co-on) 70%, transparent);
		padding: 0.3rem;
	}
	li:last-child {
		border-top: 0;
	}
	.says {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.15rem 0.5rem;
		border-radius: 0.4rem;
		background: color-mix(in srgb, var(--card-ground) 82%, transparent);
		padding: 0.2rem 0.4rem;
		color: var(--card-ink);
		font-size: 0.8125rem;
	}
	.cost {
		border-right: 1.5px solid color-mix(in srgb, var(--card-ink) 45%, transparent);
		padding-right: 0.4rem;
	}
	.big .says {
		padding: 0.4rem 0.65rem;
		font-size: 1.05rem;
	}
	.done .says {
		background: var(--good);
		color: var(--good-soft);
	}
	.monument:not(.roomy, .big) .says {
		font-size: 0.75rem;
	}
	/* beside: the painting stays clear, and each stage reads across from its storey */
	.beside {
		display: grid;
		overflow: visible;
		grid-template-columns: var(--mon) minmax(0, 1fr);
		background: none;
	}
	.beside .painting {
		position: relative;
		overflow: hidden;
		border-radius: 0.6rem;
	}
	.beside ol {
		position: static;
	}
	.beside li {
		align-items: center;
		border-color: var(--line-strong);
		padding: 0.15rem 0 0.15rem 0.6rem;
	}
	.beside .says {
		gap: 0.1rem 0.45rem;
		background: none;
		padding: 0;
		color: var(--ink);
	}
	.beside .done .says {
		border-left: 0.25rem solid var(--good);
		border-radius: 0;
		background: none;
		padding-left: 0.45rem;
		color: var(--ink);
	}
	.beside .cost {
		width: 100%;
		border: 0;
		padding: 0;
	}
	/* small: a pip for each stage up the side */
	.small li {
		justify-content: flex-end;
		align-items: center;
		border: 0;
		padding: 0 0.2rem;
	}
	.small li::after {
		width: 0.55rem;
		height: 0.55rem;
		border: 1.5px solid var(--card-ink);
		border-radius: 2px;
		background: var(--card-ground);
		content: '';
	}
	.small li.done::after {
		background: var(--good);
	}
	@media (prefers-reduced-motion: reduce) {
		.raised {
			transition: none;
		}
	}
</style>
