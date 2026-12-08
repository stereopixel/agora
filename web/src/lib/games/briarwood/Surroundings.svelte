<!--
	The woods beyond the board, inside its SVG: ground to every edge of the view, more trees and
	the river flowing on (`scenery.ts`). Decoration only, toned down so the glades stand out.
-->
<script lang="ts">
	import { RENDERS } from './art.js';
	import Piece from './board/Piece.svelte';
	import { riverTails, trees } from './scenery.js';

	const id = $props.id();
	const pine = $derived(!!RENDERS.get('pine'));

	interface Props {
		view: { x: number; y: number; w: number; h: number };
		glades: readonly { x: number; y: number }[];
		rivers: readonly [number, number][];
		/** The Mountain: every third tree is a crag. */
		rocky?: boolean;
	}
	let { view, glades, rivers, rocky = false }: Props = $props();
</script>

<g aria-hidden="true" pointer-events="none">
	<rect x={view.x} y={view.y} width={view.w} height={view.h} fill="var(--bw-ground)" />
	{#each riverTails(glades, rivers) as t, i (i)}
		<line
			x1={t.from.x}
			y1={t.from.y}
			x2={t.to.x}
			y2={t.to.y}
			stroke="var(--bw-river)"
			stroke-width="18"
			stroke-linecap="round"
		/>
	{/each}
	{#if pine}
		<!-- one tinted pine, used for every tree round the board -->
		<defs>
			<g id="pine-{id}"><Piece id="pine" x={0} y={24} tint="var(--bw-ground-2)" /></g>
		</defs>
		{#each trees(view, glades) as t (`${t.x},${t.y}`)}
			{#if rocky && Math.round(t.x + t.y) % 3 === 0 && RENDERS.get('crag')}
				<Piece id="crag" x={t.x} y={t.y + 24} tint="var(--bw-ruin)" scale={t.s * 1.1}><g /></Piece>
			{:else}
				<use href="#pine-{id}" transform="translate({t.x} {t.y}) scale({t.s * 1.1})" />
			{/if}
		{/each}
	{:else}
		<g opacity="0.8">
			{#each trees(view, glades) as t (`${t.x},${t.y}`)}
				<g transform="translate({t.x} {t.y}) scale({t.s})">
					<ellipse cx="0" cy="26" rx="34" ry="9" fill="var(--bw-forest)" opacity="0.5" />
					<path d="M0-52 26-8H12L32 24h-64L-12-8h-14Z" fill="var(--bw-forest)" />
					<path d="M0-52 26-8H12L32 24H0Z" fill="var(--bw-forest-2)" />
				</g>
			{/each}
		</g>
	{/if}
</g>
