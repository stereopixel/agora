<!--
	A tile drawn flat from the same shapes the renders are modelled on (`shapes.json`): what shows
	before the art has loaded.
-->
<script lang="ts">
	import { LAYOUTS } from '#lib/engine/marchwall.js';
	import { points, shapeOf, turnAttr } from './geometry.js';

	interface Props {
		layout: number;
		rot?: number;
	}
	let { layout, rot = 0 }: Props = $props();
	const tile = $derived(LAYOUTS[layout]);
	const s = $derived(shapeOf(layout));
</script>

<g transform={turnAttr(rot)}>
	<rect width="100" height="100" fill="var(--mw-meadow)" />
	{#each s.roads as line, i (i)}
		<polyline points={points(line)} fill="none" stroke="var(--mw-road-edge)" stroke-width="14" />
		<polyline points={points(line)} fill="none" stroke="var(--mw-road)" stroke-width="12" />
	{/each}
	{#each s.towns as town, i (i)}
		<polygon points={points(town)} fill="var(--mw-town)" />
	{/each}
	{#each s.walls as wall, i (i)}
		<polyline points={points(wall)} fill="none" stroke="var(--mw-wall)" stroke-width="4.5" />
	{/each}
	{#if s.village}
		<circle cx="50" cy="50" r="10" fill="var(--mw-town-2)" />
		<rect x="43" y="44" width="14" height="11" fill="var(--mw-roof)" />
	{/if}
	{#if tile.priory}
		<circle cx="50" cy="49" r="17" fill="var(--mw-road)" />
		<rect x="38" y="33" width="26" height="15" fill="var(--mw-priory)" />
		<rect x="48" y="36" width="4" height="9" fill="var(--mw-priory-ink)" />
		<rect x="45" y="38" width="10" height="3" fill="var(--mw-priory-ink)" />
	{/if}
	{#if s.banner}
		<path
			d="M{s.banner[0] - 6} {s.banner[1] - 7}h12v8l-6 7-6-7z"
			fill="var(--mw-banner)"
			stroke="var(--mw-priory)"
			stroke-width="1.5"
		/>
	{/if}
</g>
