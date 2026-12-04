<!--
	Ashfleet's pieces on the board, drawn in the board's layers: palisades (a ring under a city)
	`under` the buildings; metropolises (a flag in their track's colour), guards (a shield badge: chevrons for rank,
	solid and bannered when active) and the Factor `over` them.
-->
<script lang="ts" module>
	import { RANK_NAMES, TRACKS, TRACK_NAMES, type AshView } from '#lib/engine/ashfleet.js';
	import type { Building } from '#lib/engine/emberholm.js';

	/** What Ashfleet has on a corner, for screen readers (Board's `cornerNote`). */
	export function ashNote(
		ash: AshView,
		buildings: (Building | null)[],
		name: (s: number) => string,
		c: number
	): string {
		const t = ash.metropolises.findIndex((x) => x === c);
		if (buildings[c]) {
			const parts = [
				t >= 0 ? `with the ${TRACK_NAMES[TRACKS[t]]} metropolis` : '',
				ash.palisades[c] ? 'and a palisade' : ''
			];
			return parts.filter(Boolean).join(' ');
		}
		const g = ash.guards[c];
		return g
			? `${name(g.owner)}'s ${g.active ? 'active' : 'idle'} ${RANK_NAMES[g.rank].toLowerCase()}`
			: '';
	}
</script>

<script lang="ts">
	import type { Geometry } from '../Board.types.js';
	import Knight from './Knight.svelte';

	interface Props {
		geo: Geometry;
		part: 'under' | 'over';
		ash: AshView;
		buildings: (Building | null)[];
		seatSkin: (seat: number) => string;
	}
	let { geo, part, ash, buildings, seatSkin }: Props = $props();
	const MAP = $derived(geo.map);
</script>

{#if part === 'under'}
	<g aria-hidden="true">
		{#each ash.palisades as on, c (c)}
			{#if on && buildings[c]}
				{@const p = MAP.corners[c]}
				<circle
					cx={p.x}
					cy={p.y}
					r="0.4"
					fill="var(--eh-shore)"
					stroke="var(--seat-{buildings[c]?.owner})"
					stroke-width="0.06"
					stroke-dasharray="0.1 0.05"
				/>
			{/if}
		{/each}
	</g>
{:else}
	<g aria-hidden="true">
		{#each ash.metropolises as c, t (t)}
			{#if c !== null}
				{@const p = MAP.corners[c]}
				<g transform="translate({p.x + 0.12} {p.y - 0.5})">
					<line x1="0" y1="0" x2="0" y2="0.32" stroke="var(--eh-token-ink)" stroke-width="0.035" />
					<path
						d="M0 0h.3l-.07.09.07.09H0z"
						fill="var(--ash-{TRACKS[t]})"
						stroke="var(--eh-token)"
						stroke-width="0.025"
					/>
				</g>
			{/if}
		{/each}
		{#each ash.guards as g, c (c)}
			{#if g}
				{@const p = MAP.corners[c]}
				<g transform="translate({p.x} {p.y})" style={seatSkin(g.owner)}>
					<Knight owner={g.owner} rank={g.rank} active={g.active} />
				</g>
			{/if}
		{/each}
		{#if ash.factor}
			{@const hex = MAP.hexes[ash.factor[1]]}
			<g transform="translate({hex.x + 0.5} {hex.y - 0.28})">
				<path
					d="M0-.2.13.14H-.13z"
					fill="var(--seat-{ash.factor[0]})"
					stroke="var(--eh-token)"
					stroke-width="0.035"
					stroke-linejoin="round"
				/>
				<circle
					cy="-0.22"
					r="0.06"
					fill="var(--seat-{ash.factor[0]})"
					stroke="var(--eh-token)"
					stroke-width="0.03"
				/>
			</g>
		{/if}
	</g>
{/if}
