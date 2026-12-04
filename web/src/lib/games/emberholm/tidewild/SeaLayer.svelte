<!--
	Tidewild's pieces on the board, in the board's layers: ships (a small boat in the owner's
	colour on its side) `under` the buildings, so a settlement on the shore still reads; the goal's
	spots (T14–T17: a loom with its cloth, kin adrift, the works, a keep with its walls) and the
	corsair (a dark boat with a jagged sail) `over` them, with a staged ship, corsair or raid
	see-through where it would go.
-->
<script lang="ts">
	import type { TideView } from '#lib/engine/tidewild.js';
	import type { Geometry, Ghost } from '../Board.types.js';
	import { BOAT_HULL, BOAT_SAIL, CORSAIR_SAIL, GOAL_ICONS } from '../art.js';

	interface Props {
		geo: Geometry;
		part: 'under' | 'over';
		tide: TideView;
		ghost?: Ghost | null;
		seatSkin: (seat: number) => string;
	}
	let { geo, part, tide, ghost = null, seatSkin }: Props = $props();
	const MAP = $derived(geo.map);
	const mid = (s: number) => {
		const e = geo.ends(s, 0);
		return { x: (e.x1 + e.x2) / 2, y: (e.y1 + e.y2) / 2 };
	};
</script>

{#snippet boat(x: number, y: number, seat: number, fresh: boolean)}
	<g transform="translate({x} {y + 0.1})" style={seatSkin(seat)}>
		<path d={BOAT_HULL} fill="rgb(0 0 0 / 0.3)" transform="translate(0 .03)" />
		<path
			d={BOAT_HULL}
			fill="var(--seat-{seat})"
			stroke="var(--piece-rim, var(--eh-token))"
			stroke-width="0.035"
			stroke-linejoin="round"
		/>
		<path
			d={BOAT_SAIL}
			fill={fresh ? 'var(--eh-token)' : `var(--seat-${seat})`}
			stroke="var(--piece-rim, var(--eh-token))"
			stroke-width="0.03"
			stroke-linejoin="round"
		/>
	</g>
{/snippet}

{#snippet spot(i: number)}
	{@const g = tide.goal!}
	{@const h = MAP.hexes[g.spots[i]]}
	{@const left = g.left[i]}
	<!-- A land spot sits above its number token; a sea one in the middle. -->
	{@const y = h.y + (g.goal === 'weavers' || g.goal === 'works' ? -0.48 : -0.15)}
	{@const gone = g.goal !== 'works' && left === 0}
	{#if !(g.goal === 'kin' && gone)}
		<g transform="translate({h.x} {y})" class:gone>
			<circle r="0.3" class="spot" />
			<path d={GOAL_ICONS[g.goal]} class="spot-icon" transform="scale(1.3)" />
			{#if g.goal === 'weavers' || g.goal === 'keeps'}
				<circle cx="0.27" cy="-0.21" r="0.14" class="spot-pip" />
				<text x="0.27" y="-0.16" class="spot-count">{left}</text>
			{/if}
		</g>
	{/if}
{/snippet}

{#snippet corsair(x: number, y: number)}
	<g transform="translate({x} {y + 0.2}) scale(1.35)">
		<path d={BOAT_HULL} fill="rgb(0 0 0 / 0.35)" transform="translate(0 .03)" />
		<path d={BOAT_HULL} fill="var(--eh-robber)" stroke="var(--eh-hot)" stroke-width="0.035" />
		<path d={CORSAIR_SAIL} fill="var(--eh-robber)" stroke="var(--eh-hot)" stroke-width="0.03" />
	</g>
{/snippet}

{#if part === 'under'}
	<g aria-hidden="true">
		{#each tide.ships as owner, s (s)}
			{#if owner !== null}
				{@const p = mid(s)}
				{@render boat(p.x, p.y, owner, false)}
			{/if}
		{/each}
	</g>
{:else}
	<g aria-hidden="true">
		{#if tide.goal}
			{#each tide.goal.spots as _, i (i)}{@render spot(i)}{/each}
		{/if}
		{@render corsair(MAP.hexes[tide.corsair].x, MAP.hexes[tide.corsair].y)}
		{#if ghost?.piece === 'ship' && ghost.side !== undefined}
			{@const p = mid(ghost.side)}
			<g class="ghost">{@render boat(p.x, p.y, ghost.seat, true)}</g>
		{:else if ghost?.piece === 'raid' && ghost.hex !== undefined}
			<circle cx={MAP.hexes[ghost.hex].x} cy={MAP.hexes[ghost.hex].y - 0.1} r="0.34" class="raid" />
		{:else if ghost?.piece === 'corsair' && ghost.hex !== undefined}
			<g class="ghost">{@render corsair(MAP.hexes[ghost.hex].x, MAP.hexes[ghost.hex].y)}</g>
		{/if}
	</g>
{/if}

<style>
	.spot {
		fill: var(--eh-token);
		stroke: var(--eh-token-ink);
		stroke-width: 0.03;
	}
	.spot-icon {
		fill: none;
		stroke: var(--eh-token-ink);
		stroke-width: 0.035;
		stroke-linejoin: round;
	}
	.spot-pip {
		fill: var(--eh-token-ink);
	}
	.spot-count {
		fill: var(--eh-token);
		font-size: 0.17px;
		font-weight: 700;
		text-anchor: middle;
	}
	.gone {
		opacity: 0.4;
	}
	.raid {
		fill: none;
		stroke: var(--eh-hot);
		stroke-width: 0.06;
		stroke-dasharray: 0.1 0.06;
		pointer-events: none;
	}
	.ghost {
		opacity: 0.55;
		pointer-events: none;
	}
</style>
