<!-- One thing that earned points at the end: its picture or its marks, what it is, and what it gives. -->
<script lang="ts">
	import type { CityView } from '#lib/engine/colossi.js';
	import { useArt } from '#lib/skins/art.js';
	import type { Line } from './closing.js';
	import { AGES, building, DISCIPLINES } from './data.js';
	import Mark from './Mark.svelte';
	import { paint } from './paint.js';
	import { signed } from './story.js';

	interface Props {
		line: Line;
		city: CityView;
		who: (seat: number) => string;
	}
	let { line, city, who }: Props = $props();
	const art = useArt('colossi');
	const s = $derived(line.source);
	const name = $derived.by(() => {
		switch (s.type) {
			case 'conflict':
				return `${AGES[s.age - 1]}, ${line.points > 0 ? 'beat' : 'lost to'} ${who(s.foe)}`;
			case 'coins':
				return `${s.n} coins, 3 a point`;
			case 'stage':
				return `Stage ${s.n + 1}`;
			case 'building':
				return building(s.id).name;
			case 'discipline':
				return `${s.n} alike: ${s.n} × ${s.n}`;
			case 'sets':
				return s.n > 1 ? `${s.n} sets of all three` : 'One of each';
		}
	});
</script>

<span class="source">
	<span class="pic">
		{#if s.type === 'building'}<img src={paint.building(s.id, art())} alt="" />
		{:else if s.type === 'stage'}<img
				src={paint.monument(city.monument, city.side, art())}
				alt=""
			/>
		{:else if s.type === 'discipline'}<Mark of={DISCIPLINES[s.discipline]} size={34} label="" />
		{:else if s.type === 'sets'}{#each DISCIPLINES as d (d)}<Mark
					of={d}
					size={19}
					label=""
				/>{/each}
		{:else}<Mark of={s.type === 'coins' ? 'coin' : 'victory'} size={34} label="" />{/if}
	</span>
	<span class="name">{name}</span>
	<b class:bad={line.points < 0}>{signed(line.points)}</b>
</span>

<style>
	.source {
		display: grid;
		width: 6rem;
		grid-template-rows: 3.6rem 2.1rem auto;
		justify-items: center;
		gap: 0.2rem;
		text-align: center;
	}
	.pic {
		display: flex;
		width: 100%;
		align-items: center;
		justify-content: center;
	}
	img {
		width: 3.4rem;
		height: 3.6rem;
		border-radius: 0.4rem;
		object-fit: cover;
	}
	.name {
		overflow: hidden;
		font-size: 0.8125rem;
		line-height: 1.2;
	}
	b {
		border-radius: 0.45rem;
		background: var(--surface-2);
		padding: 0.05rem 0.5rem;
		font: 800 1.05rem/1.3 var(--font-brand);
	}
	@media (max-width: 640px) {
		.source {
			width: 5.5rem;
			grid-template-rows: 2.7rem 2rem auto;
			gap: 0.1rem;
		}
		img {
			width: 2.5rem;
			height: 2.7rem;
		}
		.name {
			font-size: 0.75rem;
		}
	}
	.source .bad {
		background: var(--surface);
		color: var(--danger);
	}
</style>
