<!--
	Quayside's guide-painted Dutch canal & harbour city (`town@2x.webp`), plus seamless harbour
	water below the southern edge and delicate architectural lot seams over the 85 open sandstone
	courtyard plots. Decoration only: `Board.svelte` draws lot numbers, flags, shop tiles and
	business outlines over it.
-->
<script lang="ts">
	import { artVersion, useArt } from '#lib/skins/art.js';
	import type { View } from '../fit.js';
	import type { TownLayout } from './town.js';

	interface Props {
		town: TownLayout;
		view: View;
		uid: string;
	}
	let { town, view, uid }: Props = $props();

	const art = useArt('quayside');
	const root = $derived(art());
	const ver = $derived(artVersion(root));

	const townHref = $derived(`${root}/${town.asset}@2x.webp${ver}`);
	const waterHref = $derived(`${root}/water.webp${ver}`);

	/** Extend backdrop well past the viewport so extreme aspect ratios never find an edge. */
	const extX = $derived(Math.min(-2, view.x - view.w * 0.5));
	const extW = $derived(Math.max(town.width + 4, view.w * 2));
	const extY = $derived(Math.min(-2, view.y - view.h * 0.5));
	const waterH = $derived(Math.max(6, view.y + view.h * 1.5 - town.waterY));

	/** Inset of each engraved lot seam inside its 1×1 cell. */
	const INSET = 0.025;
</script>

<defs>
	<pattern id="{uid}-water" patternUnits="userSpaceOnUse" width="3.6" height="3.6">
		<image href={waterHref} width="3.6" height="3.6" />
	</pattern>
	<!-- Soft seam blend from the painted harbour bottom into the tiled water extension -->
	<linearGradient id="{uid}-water-seam" x1="0" y1="0" x2="0" y2="1">
		<stop offset="0" stop-color="var(--qs-canal-shade)" stop-opacity="0" />
		<stop offset="0.55" stop-color="var(--qs-canal-shade)" stop-opacity="0.35" />
		<stop offset="1" stop-color="var(--qs-canal-shade)" stop-opacity="0" />
	</linearGradient>
	<!-- Soft top edge shade for narrow phone viewports where the year pill reaches slightly north -->
	<linearGradient id="{uid}-north-edge" x1="0" y1="0" x2="0" y2="1">
		<stop offset="0" stop-color="var(--qs-shade)" stop-opacity="0.72" />
		<stop offset="1" stop-color="var(--qs-shade)" stop-opacity="0" />
	</linearGradient>
	<!-- Soft side edge feathers when zoomed all the way out (`Fit`) on portrait viewports -->
	<linearGradient id="{uid}-west-edge" x1="0" y1="0" x2="1" y2="0">
		<stop offset="0" stop-color="var(--qs-wall-shade)" stop-opacity="0.92" />
		<stop offset="1" stop-color="var(--qs-wall-shade)" stop-opacity="0" />
	</linearGradient>
	<linearGradient id="{uid}-east-edge" x1="1" y1="0" x2="0" y2="0">
		<stop offset="0" stop-color="var(--qs-wall-shade)" stop-opacity="0.92" />
		<stop offset="1" stop-color="var(--qs-wall-shade)" stop-opacity="0" />
	</linearGradient>
	<radialGradient id="{uid}-vignette" cx="0.5" cy="0.46" r="0.78">
		<stop offset="0.65" stop-color="var(--qs-shade)" stop-opacity="0" />
		<stop offset="1" stop-color="var(--qs-shade)" stop-opacity="0.26" />
	</radialGradient>
</defs>

<g aria-hidden="true">
	<!-- Backdrop beyond the 16:9 canvas: warm town dusk above water, matched harbour water below -->
	<rect
		x={extX}
		y={extY}
		width={extW}
		height={Math.max(0, town.waterY - extY + 0.5)}
		fill="var(--qs-ground-shade)"
	/>
	<rect x={extX} y={town.waterY} width={extW} height={waterH} fill="url(#{uid}-water)" />

	<!-- The whole guide-painted Dutch canal & harbour city -->
	<image
		href={townHref}
		x="0"
		y="0"
		width={town.width}
		height={town.height}
		preserveAspectRatio="none"
	/>

	<!-- Gentle edge feathers if a viewport shows past the painted canvas edges -->
	{#if view.y < 0.02}
		<rect x={extX} y="-0.02" width={extW} height="0.38" fill="url(#{uid}-north-edge)" />
	{/if}
	{#if view.x < -0.02}
		<rect x="0" y="0" width="0.45" height={town.waterY} fill="url(#{uid}-west-edge)" />
	{/if}
	{#if view.x + view.w > town.width + 0.02}
		<rect
			x={town.width - 0.45}
			y="0"
			width="0.45"
			height={town.waterY}
			fill="url(#{uid}-east-edge)"
		/>
	{/if}
	{#if view.y + view.h > town.height - 0.05}
		<rect x={extX} y={town.height - 0.3} width={extW} height="0.55" fill="url(#{uid}-water-seam)" />
	{/if}

	<!-- Subtle architectural engraved lot seams across the 85 sandstone courtyard plots -->
	<g fill="none">
		{#each town.lotAt as o, i (i)}
			{@const x0 = o.x + INSET}
			{@const y0 = o.y + INSET}
			{@const s = 1 - INSET * 2}
			<rect
				x={x0}
				y={y0}
				width={s}
				height={s}
				rx="0.03"
				stroke="var(--qs-shade)"
				stroke-width="0.018"
				stroke-opacity="0.28"
			/>
			<path
				d="M{x0 + 0.02} {y0 + s - 0.02}V{y0 + 0.015}H{x0 + s - 0.02}"
				stroke="var(--qs-glint)"
				stroke-width="0.014"
				stroke-opacity="0.42"
			/>
		{/each}
	</g>

	<rect x={view.x} y={view.y} width={view.w} height={view.h} fill="url(#{uid}-vignette)" />
</g>
