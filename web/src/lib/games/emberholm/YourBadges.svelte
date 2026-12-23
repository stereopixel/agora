<!-- Your picture on each of your buildings, so your colour never has to be remembered. -->
<script lang="ts">
	import Avatar from '#lib/design/Avatar.svelte';
	import { seatVar } from '#lib/design/table/seats.js';
	import type { PublicView } from '#lib/engine/emberholm.js';
	import type { Geometry } from './Board.types.js';

	interface Props {
		geo: Geometry;
		buildings: PublicView['buildings'];
		me: number;
		avatar: string | null;
	}
	let { geo, buildings, me, avatar }: Props = $props();
</script>

<g class="badges" aria-hidden="true">
	{#each buildings as b, c (c)}
		{#if b?.owner === me}
			{@const p = geo.map.corners[c]}
			<g data-mine transform="translate({p.x + 0.17} {p.y + 0.12})">
				<circle r="0.15" fill="var(--surface)" stroke={seatVar(me)} stroke-width="0.04" />
				<g transform="translate(-0.12 -0.12)"><Avatar code={avatar} name="You" size={0.24} /></g>
			</g>
		{/if}
	{/each}
</g>

<style>
	.badges {
		pointer-events: none;
	}
</style>
