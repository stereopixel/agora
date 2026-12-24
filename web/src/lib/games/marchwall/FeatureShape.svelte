<!--
	A feature's own shape across its tiles, in one flat fill with only its real edge drawn (a town's
	walls, not the seams between its tiles): what the final count tints, outlines and keeps lit.
-->
<script lang="ts">
	import { pieceKey, type Member, type Placed } from '#lib/engine/marchwall.js';
	import { points, ringsPath, shapeOf, turnAttr } from './geometry.js';

	interface Props {
		board: readonly Placed[];
		members: readonly Member[];
		colour: string;
		/** How much of the fill shows. */
		fill?: number;
		/** The width of the edge; 0 for none. */
		edge?: number;
	}
	let { board, members, colour, fill = 1, edge = 0 }: Props = $props();
</script>

<g pointer-events="none" style:--c={colour} style:--e="{edge}px">
	{#each members as m (`${m.tile}:${pieceKey(m.piece)}`)}
		{@const p = board[m.tile]}
		{@const s = shapeOf(p.tile)}
		<g transform="translate({p.x * 100} {p.y * 100}) {turnAttr(p.rot)}">
			{#if m.piece === 'priory'}
				<circle class="edge" cx="50" cy="49" r="30" fill-opacity={fill} />
			{:else if 'town' in m.piece}
				{@const own = s.towns[m.piece.town]}
				<polygon points={points(own)} fill-opacity={fill} />
				{#if edge}
					{#each s.walls.filter( (w) => own.some(([x, y]) => x === w[1][0] && y === w[1][1]) ) as w, i (i)}
						<polyline class="edge line" points={points(w)} />
					{/each}
				{/if}
			{:else if 'road' in m.piece}
				<polyline class="road" points={points(s.roads[m.piece.road])} stroke-opacity={fill} />
			{:else}
				<path d={ringsPath(s.fields[m.piece.meadow])} fill-opacity={fill} fill-rule="evenodd" />
			{/if}
		</g>
	{/each}
</g>

<style>
	circle,
	polygon,
	path {
		fill: var(--c);
	}
	.edge {
		stroke: var(--c);
		stroke-width: var(--e);
		stroke-linejoin: round;
		stroke-linecap: round;
	}
	.line {
		fill: none;
	}
	.road {
		fill: none;
		stroke: var(--c);
		stroke-width: 17;
	}
</style>
