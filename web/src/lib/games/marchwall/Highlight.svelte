<!-- A whole feature picked out across its tiles: the town, road, priory or field itself. -->
<script lang="ts">
	import { LAYOUTS, pieceKey, type Member, type Placed } from '#lib/engine/marchwall.js';
	import { points, ringsPath, shapeOf, turnAttr } from './geometry.js';

	interface Props {
		board: Placed[];
		members: Member[];
		colour?: string;
	}
	let { board, members, colour = 'var(--mw-legal)' }: Props = $props();
</script>

<g class="mw-glow" aria-hidden="true" pointer-events="none">
	{#each members as m (`${m.tile}:${pieceKey(m.piece)}`)}
		{@const p = board[m.tile]}
		{@const s = shapeOf(p.tile)}
		<g transform="translate({p.x * 100} {p.y * 100}) {turnAttr(p.rot)}">
			{#if m.piece === 'priory'}
				{#if LAYOUTS[p.tile].priory}
					<circle cx="50" cy="49" r="22" fill={colour} opacity="0.5" />
				{/if}
			{:else if 'town' in m.piece}
				<polygon
					points={points(s.towns[m.piece.town])}
					fill={colour}
					fill-opacity="0.45"
					stroke={colour}
					stroke-width="2"
				/>
			{:else if 'road' in m.piece}
				<polyline
					points={points(s.roads[m.piece.road])}
					fill="none"
					stroke={colour}
					stroke-width="12"
					stroke-opacity="0.65"
				/>
			{:else}
				<path
					d={ringsPath(s.fields[m.piece.meadow])}
					fill={colour}
					fill-opacity="0.4"
					fill-rule="evenodd"
				/>
			{/if}
		</g>
	{/each}
</g>
