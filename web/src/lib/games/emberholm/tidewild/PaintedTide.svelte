<!--
	Tidewild's pieces on the painted island (`../PaintedIsland.svelte`), in its layers: `ships` sit
	between the roads and the buildings (a settlement on the shore stands in front of its ship);
	`over` draws the goal's spots (T14-T17) and the corsair after the robber.

	A ship is its owner's colour all over, like every seat piece. A spot shows what it still holds:
	a loom's cloth and a keep's walls as a count, kin until they're taken home, a keep fallen once
	its last wall is down, and the works at the highest stage anyone has built (its foundation
	before anyone builds), with that stage as its count.
-->
<script lang="ts">
	import type { IslandMap } from '#lib/engine/emberholm.js';
	import type { TideView } from '#lib/engine/tidewild.js';
	import { useArt } from '#lib/skins/art.js';
	import { paint, placed, type PieceId, type PlainPart } from '../paint.js';

	type Part = PlainPart & PieceId;

	interface Props {
		map: IslandMap;
		tide: TideView;
		part: 'ships' | 'over';
	}
	let { map, tide, part }: Props = $props();

	const art = useArt('emberholm');
	const root = $derived(art());
	const mid = (s: number) => {
		const side = map.sides[s];
		const a = map.corners[side.a];
		const b = map.corners[side.b];
		return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
	};
	/** What stands on each spot, where its foot is, and the count beside it (if it keeps one). */
	const spots = $derived.by(() => {
		const g = tide.goal;
		if (!g) return [];
		const stage = Math.max(0, ...g.tally);
		return g.spots.flatMap((h, i) => {
			const hex = map.hexes[h];
			const left = g.left[i];
			if (!hex) return [];
			switch (g.goal) {
				case 'weavers':
					return [
						{ id: 'loom' as Part, hex: h, x: hex.x, y: hex.y - 0.3, count: left, gone: left === 0 }
					];
				case 'kin':
					return left > 0
						? [{ id: 'kin' as Part, hex: h, x: hex.x, y: hex.y + 0.15, count: null, gone: false }]
						: [];
				case 'works':
					return [
						{
							id: `works-${Math.min(Math.max(stage, 1), 5)}` as Part,
							hex: h,
							x: hex.x,
							y: hex.y - 0.3,
							count: stage > 0 ? stage : null,
							gone: false
						}
					];
				case 'keeps':
					return [
						{
							id: (left > 0 ? 'keep' : 'keep-taken') as Part,
							hex: h,
							x: hex.x,
							y: hex.y + 0.25,
							count: left > 0 ? left : null,
							gone: false
						}
					];
			}
			return [];
		});
	});
</script>

{#if part === 'ships'}
	{#each tide.ships as owner, s (s)}
		{#if owner !== null}
			{@const p = mid(s)}
			<ellipse cx={p.x} cy={p.y + 0.1} rx="0.2" ry="0.05" class="shadow" />
			<image
				data-fx-side={s}
				data-fx-art="24"
				href={paint.piece(root, 'ship', owner)}
				{...placed('ship', p.x, p.y + 0.11)}
			/>
		{/if}
	{/each}
{:else}
	{#each spots as sp, i (i)}
		<g class:gone={sp.gone}>
			<ellipse cx={sp.x} cy={sp.y - 0.01} rx="0.32" ry="0.08" class="shadow" />
			<image data-fx-hex={sp.hex} href={paint.part(root, sp.id)} {...placed(sp.id, sp.x, sp.y)} />
			{#if sp.count !== null}
				<circle cx={sp.x + 0.38} cy={sp.y - 0.12} r="0.17" class="pip" />
				<text x={sp.x + 0.38} y={sp.y - 0.05} class="count">{sp.count}</text>
			{/if}
		</g>
	{/each}
	{#if map.hexes[tide.corsair]}
		{@const hex = map.hexes[tide.corsair]}
		<ellipse cx={hex.x} cy={hex.y + 0.3} rx="0.3" ry="0.07" class="shadow" />
		<image
			data-fx-hex={tide.corsair}
			href={paint.part(root, 'corsair')}
			{...placed('corsair', hex.x, hex.y + 0.32)}
		/>
	{/if}
{/if}

<style>
	.shadow {
		fill: rgb(0 0 0 / 0.35);
	}
	.pip {
		fill: var(--eh-token-ink);
		stroke: var(--eh-token);
		stroke-width: 0.025;
	}
	.count {
		fill: var(--eh-token);
		font-size: 0.21px;
		font-weight: 800;
		text-anchor: middle;
	}
	.gone {
		opacity: 0.45;
	}
</style>
