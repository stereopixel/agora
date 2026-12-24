<!-- One thing that earned points at the end: its picture or its marks, what it gives, and what it is. -->
<script lang="ts">
	import type { CityView } from '#lib/engine/colossi.js';
	import { useArt } from '#lib/skins/art.js';
	import type { Line } from './closing.js';
	import { board, building, DISCIPLINES } from './data.js';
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
				return `${line.points > 0 ? 'Beat' : 'Lost to'} ${who(s.foe).replace(/^You$/, 'you')}`;
			case 'coins':
				return `${s.n} coins`;
			case 'stage':
				return `Stage ${s.n + 1}`;
			case 'building':
				return building(s.id).name;
			case 'discipline':
				return s.n > 1 ? `${s.n} alike` : 'Only one';
			case 'sets':
				return s.n > 1 ? `${s.n} sets of all three` : 'One of each';
		}
	});
	/** A stage's own storey of the painting: 0% is the top. */
	const storey = $derived(
		s.type === 'stage' ? `50% ${100 - (100 * s.n) / Math.max(1, board(city).length - 1)}%` : ''
	);
	const signs = $derived(
		s.type === 'discipline'
			? Array.from({ length: s.n }, () => DISCIPLINES[s.discipline])
			: s.type === 'sets'
				? Array.from({ length: s.n }, () => DISCIPLINES).flat()
				: []
	);
</script>

<span class="source" title={name}>
	{#if s.type === 'building'}<span class="pic">
			<img src={paint.building(s.id, art())} alt="" />
		</span>
	{:else if s.type === 'stage'}<span class="pic">
			<img
				src={paint.monument(city.monument, city.side, art())}
				alt=""
				style:object-position={storey}
				style:transform-origin={storey}
				class="storey"
			/>
		</span>
	{:else if signs.length}<span class="signs">
			{#each signs as d, i (i)}<Mark of={d} size={30} label="" />{/each}
		</span>
	{:else}<Mark of={s.type === 'coins' ? 'coin' : 'victory'} size={38} label="" />{/if}
	<span class="says">
		<b class:bad={line.points < 0}>{signed(line.points)}</b>
		<span class="name" class:always={s.type === 'coins'}>{name}</span>
	</span>
</span>

<style>
	.source {
		display: flex;
		min-width: 0;
		align-items: center;
		gap: 0.4rem;
	}
	.pic {
		width: 3.4rem;
		height: 3.4rem;
		flex: none;
		overflow: hidden;
		border-radius: 0.4rem;
	}
	img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.storey {
		transform: scale(1.5);
	}
	.signs {
		display: flex;
		flex: none;
	}
	.signs > :global(* + *) {
		margin-left: -0.35rem;
	}
	.says {
		display: grid;
		min-width: 0;
	}
	b {
		font: 800 1.15rem/1.2 var(--font-brand);
	}
	.bad {
		color: var(--danger);
	}
	.name {
		display: -webkit-box;
		overflow: hidden;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		color: var(--ink-soft);
		font-size: 0.8125rem;
		line-height: 1.15;
	}
	/* many in a row, or a narrow table: the picture and its number say it */
	:global(.many) .name:not(.always) {
		display: none;
	}
	@container count (max-width: 1100px) {
		.name:not(.always) {
			display: none;
		}
		.pic {
			width: 2.9rem;
			height: 2.9rem;
		}
	}
	@container count (max-width: 640px) {
		.says:has(.always) b {
			display: none;
		}
		.source {
			flex-direction: column;
			gap: 0;
		}
		.pic {
			width: 2.3rem;
			height: 2.3rem;
		}
		.source :global(.mark img) {
			width: 1.6rem;
			height: 1.6rem;
		}
		.signs > :global(* + *) {
			margin-left: -0.45rem;
		}
		.says {
			text-align: center;
		}
		b {
			font-size: 0.95rem;
		}
	}
	/* a phone on its side: a line each */
	@media (max-height: 540px) {
		.says:has(.always) b {
			display: none;
		}
		.pic {
			width: 1.6rem;
			height: 1.6rem;
		}
		.source :global(.mark img) {
			width: 1.45rem;
			height: 1.45rem;
		}
		.says {
			display: flex;
			align-items: baseline;
			gap: 0.4rem;
			white-space: nowrap;
		}
	}
</style>
