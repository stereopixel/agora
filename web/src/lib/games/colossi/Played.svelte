<!-- What a player just did, shown at their city while everyone's cards are up: the building in full, or
     the back of the card they buried or sold. `shape`: how much room their place has. -->
<script lang="ts">
	import { paced } from '#lib/design/motion/paced.svelte.js';
	import { seatVar } from '#lib/design/table/seats.js';
	import type { Play } from '#lib/engine/colossi.js';
	import { useArt } from '#lib/skins/art.js';
	import BuildingCard from './BuildingCard.svelte';
	import { building } from './data.js';
	import Mark from './Mark.svelte';
	import { paint } from './paint.js';

	interface Props {
		play: Play;
		age: number;
		shape: 'strip' | 'cell' | 'card';
	}
	let { play, age, shape }: Props = $props();
	const art = useArt('colossi');
	const d = $derived(play.deed);
	const what = $derived(
		d.type === 'built'
			? building(d.building).name
			: d.type === 'raised'
				? `Stage ${d.stage + 1}`
				: 'Sold a card'
	);
	const how = $derived(
		d.type !== 'built' ? '' : d.means === 'chained' ? 'Free' : d.means === 'gift' ? 'Free' : ''
	);
</script>

<div
	class="played {shape}"
	style:--seat={seatVar(play.seat)}
	style:--on-seat={seatVar(play.seat, 'on')}
	data-played={play.seat}
	{@attach paced}
>
	{#if shape === 'card'}
		<div class="face">
			{#if d.type === 'built'}<BuildingCard id={d.building} />
			{:else}<img class="back" src={paint.back(age, art())} alt="" />{/if}
		</div>
	{:else}
		<img
			class="thumb"
			src={d.type === 'built' ? paint.building(d.building, art()) : paint.back(age, art())}
			alt=""
		/>
	{/if}
	{#if shape !== 'card' || d.type !== 'built' || how}
		<span class="pop-tag what">
			<Mark
				of={d.type === 'built'
					? how
						? 'chain'
						: building(d.building).family
					: d.type === 'raised'
						? 'stage'
						: 'coin'}
				size={18}
				label=""
			/>
			<b>{shape === 'card' && how ? how : what}</b>
		</span>
	{/if}
</div>

<style>
	.played {
		position: absolute;
		z-index: 4;
		inset: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.35rem;
		overflow: hidden;
		border-radius: inherit;
		background: color-mix(in srgb, var(--surface) 88%, transparent);
		padding: 0.25rem;
		animation: in 200ms ease-out backwards;
	}
	.card {
		flex-direction: column;
		padding: 0.5rem;
	}
	.face {
		display: grid;
		width: min(11rem, 92%);
		min-height: 0;
		flex: 0 1 15.5rem;
		animation: turn 340ms cubic-bezier(0.3, 0.7, 0.3, 1.2) backwards;
	}
	.back {
		width: 100%;
		height: 100%;
		min-height: 0;
		border: 3px solid var(--card-ground);
		border-radius: 0.8rem;
		object-fit: cover;
	}
	.thumb {
		width: 2.1rem;
		height: 2.5rem;
		flex: none;
		border-radius: 0.35rem;
		object-fit: cover;
		animation: turn 340ms cubic-bezier(0.3, 0.7, 0.3, 1.2) backwards;
	}
	.cell .thumb {
		width: 3.2rem;
		height: 4.2rem;
	}
	.what {
		display: inline-flex;
		min-width: 0;
		align-items: center;
		gap: 0.25rem;
		font-size: 0.875rem;
		line-height: 1.1;
	}
	.strip .what {
		font-size: 0.8125rem;
	}
	b {
		min-width: 0;
		overflow-wrap: anywhere;
	}
	@keyframes in {
		from {
			opacity: 0;
		}
	}
	@keyframes turn {
		from {
			transform: perspective(40rem) rotateY(-90deg);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.played,
		.face,
		.thumb {
			animation: none;
		}
	}
</style>
