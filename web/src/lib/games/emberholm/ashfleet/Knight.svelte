<!--
	An Ashfleet guard (a knight), drawn in board units with its foot on (0, 0): a standing wooden
	knight on a round base, rendered in Blender (`art/emberholm/knights.py`, `knight-<rank>`), or the
	SVG shield badge below until the render has loaded. Rank changes the figure (open helm and spear;
	plumed helm and sword; crown, cape and great sword), and is counted by the shield's chevrons and
	the pips under the foot. State is the fill and the base, never the size: idle is bare pale wood
	outlined in the seat colour; active is the same figure in the seat colour, on an orange glow.
-->
<script lang="ts">
	import { prefs } from '#lib/prefs.svelte.js';
	import { SHAPES } from '#lib/design/SeatMark.svelte';
	import Sprite from '../../Sprite.svelte';
	import { ART } from '../renders.svelte.js';

	interface Props {
		owner: number;
		rank: number;
		active: boolean;
		scale?: number;
	}
	let { owner, rank, active, scale = 1 }: Props = $props();
	const id = $props.id();
	const art = $derived(ART.get(`knight-${rank}`));
	const SHIELD = 'M-.21-.52h.42v.28q0 .2-.21 .26q-.21-.06-.21-.26z';
</script>

<g transform="scale({scale})">
	{#if active}
		<ellipse cx="0" cy="0.01" rx="0.34" ry="0.13" fill="var(--eh-glow)" opacity="0.55" />
	{/if}
	<ellipse cx="0" cy="0.02" rx="0.2" ry="0.075" fill="rgb(0 0 0 / 0.4)" />
	{#if art}
		{#if !active}
			<!-- idle: bare wood outlined in the owner's colour (the tinted figure, grown a little, behind) -->
			<defs>
				<filter id="knight-{id}" x="-30%" y="-30%" width="160%" height="160%">
					<feMorphology operator="dilate" radius="0.035" />
				</filter>
			</defs>
			<g filter="url(#knight-{id})">
				<Sprite src={ART.src(`knight-${rank}`)} {art} x={0} y={0} tint="var(--seat-{owner})" />
			</g>
		{/if}
		<Sprite
			src={ART.src(`knight-${rank}`)}
			{art}
			x={0}
			y={0}
			tint={active ? `var(--seat-${owner})` : null}
		/>
		{#each Array(rank) as _, i (i)}
			<circle
				cx={(i - (rank - 1) / 2) * 0.1}
				cy="0.14"
				r="0.04"
				fill={active ? 'var(--eh-token)' : `var(--seat-${owner})`}
				stroke="var(--eh-token-ink)"
				stroke-width="0.025"
			/>
		{/each}
		{#if prefs.seatShapes}
			<!-- on the front of the base, clear of the shield's chevrons -->
			<g
				transform="translate(0 0.045) scale(0.009) translate(-6 -6)"
				fill={active ? `var(--on-seat-${owner})` : `var(--seat-${owner})`}
			>
				{@html SHAPES[owner]}
			</g>
		{/if}
	{:else}
		<path
			d={SHIELD}
			fill="var(--eh-token-ink)"
			stroke="var(--eh-token-ink)"
			stroke-width="0.12"
			stroke-linejoin="round"
		/>
		<path
			d={SHIELD}
			fill={active ? `var(--seat-${owner})` : 'var(--eh-token)'}
			stroke={active ? 'var(--eh-token)' : `var(--seat-${owner})`}
			stroke-width="0.04"
			stroke-linejoin="round"
		/>
		{#each Array(rank) as _, i (i)}
			<path
				d="M-.13 {-0.4 + i * 0.1 + 0.075}L0 {-0.4 + i * 0.1}L.13 {-0.4 + i * 0.1 + 0.075}"
				fill="none"
				stroke={active ? `var(--on-seat-${owner})` : `var(--seat-${owner})`}
				stroke-width="0.05"
				stroke-linecap="round"
				stroke-linejoin="round"
			/>
		{/each}
		{#if prefs.seatShapes}
			<g
				transform="translate(0 -0.07) scale(0.011) translate(-6 -6)"
				fill={active ? `var(--on-seat-${owner})` : `var(--seat-${owner})`}
			>
				{@html SHAPES[owner]}
			</g>
		{/if}
	{/if}
</g>
