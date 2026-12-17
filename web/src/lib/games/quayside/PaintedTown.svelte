<!--
	Quayside's painted canal town, placed at runtime from `town.ts` because the quarters re-lay
	themselves to the screen. Back to front: cobbled lanes; the brick quay, its stone wall and the
	harbour; each block's shadow, brick face and kerbed top with its sandstone lot pavers and
	gardens; the town square and the park; then every prop on a soft contact shadow, so all of it
	sits in one light (from the top left). Decoration only: the board draws lots' shops over it.
-->
<script lang="ts">
	import { artVersion, useArt } from '#lib/skins/art.js';
	import type { View } from '../fit.js';
	import { lawnOf, paver, placed, side, TEXTURES, type Tex } from './paint.js';
	import type { TownLayout } from './town.js';

	interface Props {
		town: TownLayout;
		view: View;
		uid: string;
	}
	let { town, view, uid }: Props = $props();

	const art = useArt('quayside');
	const root = $derived(art());

	const tile = (t: Tex) => `${root}/${t}.webp${artVersion(root)}`;
	const fill = (t: Tex) => `url(#${uid}-${t})`;

	/** The ground runs on a stage's width past every edge, so panning never finds its end. */
	const extX = $derived(view.x - view.w);
	const extW = $derived(view.w * 3);
	const extY = $derived(view.y - view.h);
	const waterH = $derived(Math.max(4, view.y + view.h * 2 - town.waterY));

	const stamps = $derived(town.stamps.map(placed).filter((p) => p !== null));
</script>

<defs>
	{#each TEXTURES as t (t)}
		<pattern id="{uid}-{t}" patternUnits="userSpaceOnUse" width={side(t)} height={side(t)}>
			<image href={tile(t)} width={side(t)} height={side(t)} />
		</pattern>
	{/each}
	<!-- each block's paving lines up with its lots: one repeat per lot -->
	{#each town.plinths as { top: t }, i (i)}
		<pattern id="{uid}-pave-{i}" patternUnits="userSpaceOnUse" x={t.x} y={t.y} width="1" height="1">
			<image href={tile('lot')} width="1" height="1" />
		</pattern>
	{/each}
	<radialGradient id="{uid}-shadow">
		<stop offset="0" stop-color="var(--qs-shade)" stop-opacity="0.5" />
		<stop offset="0.6" stop-color="var(--qs-shade)" stop-opacity="0.26" />
		<stop offset="1" stop-color="var(--qs-shade)" stop-opacity="0" />
	</radialGradient>
	<linearGradient id="{uid}-wallshade" x1="0" y1="0" x2="0" y2="1">
		<stop offset="0" stop-color="var(--qs-shade)" stop-opacity="0.45" />
		<stop offset="1" stop-color="var(--qs-shade)" stop-opacity="0" />
	</linearGradient>
	<radialGradient id="{uid}-vignette" cx="0.5" cy="0.45" r="0.75">
		<stop offset="0.6" stop-color="var(--qs-shade)" stop-opacity="0" />
		<stop offset="1" stop-color="var(--qs-shade)" stop-opacity="0.32" />
	</radialGradient>
	<filter id="{uid}-soft" x="-10%" y="-10%" width="120%" height="120%">
		<feGaussianBlur stdDeviation="0.07" />
	</filter>
</defs>

<g aria-hidden="true">
	<!-- the ground: lanes, then the quay, its wall and the harbour, running on past every edge -->
	<rect
		x={extX}
		y={extY}
		width={extW}
		height={Math.max(0, town.quayY - extY)}
		fill={fill('cobble')}
	/>
	<rect x={extX} y={town.quayY} width={extW} height={town.seaY - town.quayY} fill={fill('quay')} />
	<rect x={extX} y={town.quayY - 0.02} width={extW} height="0.07" fill="var(--qs-kerb-lit)" />
	<rect
		x={extX}
		y={town.quayY + 0.05}
		width={extW}
		height="0.03"
		fill="var(--qs-shade)"
		opacity="0.3"
	/>
	<rect
		x={extX}
		y={town.seaY}
		width={extW}
		height={town.waterY - town.seaY}
		fill={fill('quaywall')}
	/>
	<rect x={extX} y={town.seaY - 0.03} width={extW} height="0.07" fill="var(--qs-kerb-lit)" />
	<rect x={extX} y={town.waterY} width={extW} height={waterH} fill={fill('canal')} />
	<rect x={extX} y={town.waterY} width={extW} height="0.34" fill="url(#{uid}-wallshade)" />
	<rect
		x={extX}
		y={town.waterY + 0.015}
		width={extW}
		height="0.02"
		fill="var(--qs-glint)"
		opacity="0.4"
	/>

	<!-- each block's shadow on the lane, light from the top left -->
	<g filter="url(#{uid}-soft)" opacity="0.55">
		{#each town.plinths as p, i (i)}
			<rect
				x={p.top.x + 0.1}
				y={p.top.y + 0.14}
				width={p.top.w + 0.04}
				height={p.top.h + town.raise}
				fill="var(--qs-shade)"
			/>
		{/each}
	</g>

	<!-- each block: a brick face, then its top behind a stone kerb -->
	{#each town.plinths as { kind, top: t }, i (i)}
		<rect x={t.x} y={t.y + t.h} width={t.w} height={town.raise} fill={fill('brickwall')} />
		<rect x={t.x} y={t.y + t.h} width={t.w} height="0.05" fill="var(--qs-shade)" opacity="0.35" />
		<rect
			x={t.x}
			y={t.y + t.h + town.raise - 0.025}
			width={t.w}
			height="0.025"
			fill="var(--qs-shade)"
			opacity="0.5"
		/>
		<rect
			{...{ x: t.x, y: t.y, width: t.w, height: t.h }}
			fill={kind === 'park' ? fill('lawn') : fill('quay')}
		/>
		<rect
			x={t.x + 0.02}
			y={t.y + 0.02}
			width={t.w - 0.04}
			height={t.h - 0.04}
			fill="none"
			stroke="var(--qs-kerb-lit)"
			stroke-width="0.04"
		/>
		<rect
			x={t.x}
			y={t.y}
			width={t.w}
			height={t.h}
			fill="none"
			stroke="var(--qs-shade)"
			stroke-width="0.012"
			opacity="0.6"
		/>
	{/each}

	<!-- gardens, then the lots' sandstone pavers with a lit top-left edge and a shaded bottom-right -->
	{#each town.gardens as g, i (i)}
		<rect {...lawnOf(g)} fill={fill('lawn')} />
	{/each}
	{#each town.lotAt as o, i (i)}
		{@const { x0, y0, x1, y1 } = paver(o)}
		<rect
			x={x0}
			y={y0}
			width={x1 - x0}
			height={y1 - y0}
			fill="url(#{uid}-pave-{town.lotPlinth[i]})"
		/>
		<path
			d="M{x0} {y1}V{y0}H{x1}"
			fill="none"
			stroke="var(--qs-glint)"
			stroke-width="0.022"
			opacity="0.6"
		/>
		<path
			d="M{x1} {y0}V{y1}H{x0}"
			fill="none"
			stroke="var(--qs-shade)"
			stroke-width="0.022"
			opacity="0.32"
		/>
	{/each}

	<!-- the town square's round of sandstone, and the park's brick paths -->
	{#if town.plaza}
		{@const p = town.plaza}
		<ellipse
			cx={p.x + p.w / 2}
			cy={p.y + 2.7}
			rx={p.w / 2 - 0.42}
			ry="1.05"
			fill={fill('cobble')}
		/>
		<ellipse
			cx={p.x + p.w / 2}
			cy={p.y + 2.7}
			rx={p.w / 2 - 0.42}
			ry="1.05"
			fill="none"
			stroke="var(--qs-kerb-lit)"
			stroke-width="0.05"
		/>
	{/if}
	{#if town.park}
		{@const p = town.park}
		{@const cx = p.x + p.w / 2}
		<g fill={fill('quay')} stroke="var(--qs-shade)" stroke-width="0.015" stroke-opacity="0.35">
			<rect x={cx - 0.19} y={p.y + 0.04} width="0.38" height={p.h - 0.08} />
			<rect x={p.x + 0.04} y={p.y + 2.31} width={p.w - 0.08} height="0.38" />
			<ellipse {cx} cy={p.y + 2.5} rx="0.78" ry="0.56" />
		</g>
	{/if}

	<!-- props, back to front, each on its own shadow -->
	{#each stamps as s, i (i)}
		<ellipse {...s.shadow} fill="url(#{uid}-shadow)" />
	{/each}
	{#each stamps as s, i (i)}
		<image href={s.href} x={s.x} y={s.y} width={s.w} height={s.h} />
	{/each}
	<rect x={view.x} y={view.y} width={view.w} height={view.h} fill="url(#{uid}-vignette)" />
</g>
