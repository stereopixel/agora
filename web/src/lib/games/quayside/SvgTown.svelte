<!--
	Live responsive SVG harbour town renderer for Quayside:
	- Seamlessly fills any desktop, tablet, or phone viewport with asphalt north of the quay and
	  926-style layered harbour sea south of it.
	- Enforces strict painter's layering: ground-level gardens & garden trees render BEFORE brick
	  retaining walls and raised buildable lots so no tree ever overlaps a buildable lot or shop tile.
	- Renders zero tile lines inside multi-cell gardens and zero dashed lines inside street intersections.
-->
<script lang="ts">
	import type { View } from '../fit.js';
	import type { TownLayout } from './svgTown.js';

	interface Props {
		town: TownLayout;
		view: View;
		uid: string;
	}
	let { town, view, uid }: Props = $props();

	const extX = $derived(view.x - view.w);
	const extW = $derived(view.w * 3);
	const extY = $derived(view.y - view.h);
	const extSeaH = $derived(Math.max(4, view.y + view.h * 2 - town.seaY));
</script>

<defs>
	<linearGradient id="{uid}-sea" x1="0" y1="0" x2="0" y2="1">
		<stop offset="0%" stop-color="#3c9aa8" />
		<stop offset="35%" stop-color="#277386" />
		<stop offset="100%" stop-color="#164656" />
	</linearGradient>
</defs>

<g aria-hidden="true">
	<!-- 1. Infinite asphalt north of the quay & 926 harbour sea south of it -->
	<rect
		x={extX}
		y={extY}
		width={extW}
		height={Math.max(0, town.seaY - extY)}
		fill="#3c3f44"
	/>
	<rect x={extX} y={town.seaY} width={extW} height={extSeaH} fill="url(#{uid}-sea)" />

	<!-- Extended promenade slab & seawall horizontally so the coast runs unbroken on wide screens -->
	<rect
		x={extX}
		y={town.quayY}
		width={extW}
		height={town.seaY - town.quayY}
		fill="#c8c0ae"
	/>
	<rect x={extX} y={town.quayY} width={extW} height="0.048" fill="#9c9484" />
	<rect x={extX} y={town.quayY + 0.062} width={extW} height="0.034" fill="#dfba4c" opacity="0.9" />
	<rect
		x={extX}
		y={town.seaY - 0.072}
		width={extW}
		height="0.082"
		fill="#b4aca0"
		stroke="#1c110c"
		stroke-width="0.014"
	/>
	<rect x={extX} y={town.seaY + 0.01} width={extW} height="0.08" fill="#133d4a" opacity="0.45" />

	<!-- 2. Road dashed centerlines (strictly outside intersections) & aligned zebra crosswalks -->
	{#each town.roadLines as seg, i (i)}
		<line
			x1={seg.x1}
			y1={seg.y1}
			x2={seg.x2}
			y2={seg.y2}
			stroke="#dedad0"
			stroke-width="0.025"
			stroke-dasharray="0.15 0.15"
			opacity="0.62"
		/>
	{/each}
	{#each town.crosswalks as cw, i (i)}
		<rect
			x={cw.x}
			y={cw.y}
			width={cw.w}
			height={cw.h}
			rx="0.012"
			fill="#e8e4da"
			opacity="0.86"
		/>
	{/each}

	<!-- 3. Pale stone sidewalk curbs framing every quarter block -->
	{#each town.curbs as c, i (i)}
		<rect
			x={c.x}
			y={c.y}
			width={c.w}
			height={c.h}
			rx="0.045"
			fill="#a8a49c"
			stroke="#1c110c"
			stroke-width="0.018"
		/>
	{/each}

	<!-- 4. Ground Layer: Seamless multi-cell gardens (zero internal lines) + ground-level garden trees -->
	{#each town.gardenRects as g, i (i)}
		<rect x={g.x} y={g.y} width={g.w} height={g.h} fill="#5b903c" />
	{/each}
	{#if town.park}
		<rect
			x={town.park.x}
			y={town.park.y}
			width={town.park.w}
			height={town.park.h}
			fill="#5b903c"
			stroke="#365c24"
			stroke-width="0.014"
		/>
	{/if}
	{#each town.gardenPatches as p, i (i)}
		<ellipse cx={p.cx} cy={p.cy} rx={p.rx} ry={p.ry} fill={p.fill} opacity="0.34" />
	{/each}
	{#each town.gardenFlowers as f, i (i)}
		<circle cx={f.cx} cy={f.cy} r="0.016" fill={f.fill} opacity="0.85" />
	{/each}
	<!-- Garden trees & bushes drawn BEFORE raised brick walls & buildable lots so they never overlap tiles -->
	{#each town.groundStamps as s, i (i)}
		<image href={s.href} x={s.x} y={s.y} width={s.w} height={s.h} />
	{/each}

	<!-- 5. Civic Plaza & Fountain Park hardscape -->
	{#if town.plaza}
		{@const pl = town.plaza}
		<rect
			x={pl.x}
			y={pl.y}
			width={pl.w}
			height={pl.h}
			fill="#c8bfb0"
			stroke="#7d766a"
			stroke-width="0.015"
		/>
		{#each pl.pavers as pv, i (i)}
			<rect
				x={pv.x}
				y={pv.y}
				width={pv.w}
				height={pv.h}
				fill={pv.fill}
				stroke="#9a9080"
				stroke-width="0.009"
			/>
		{/each}
		<line
			x1={pl.x + pl.w * 0.5}
			y1={pl.y + 0.08}
			x2={pl.x + pl.w * 0.5}
			y2={pl.y + pl.h - 0.08}
			stroke="#b46a4e"
			stroke-width="0.045"
			opacity="0.55"
		/>
		<line
			x1={pl.x + 0.08}
			y1={pl.y + pl.h * 0.5}
			x2={pl.x + pl.w - 0.08}
			y2={pl.y + pl.h * 0.5}
			stroke="#b46a4e"
			stroke-width="0.045"
			opacity="0.55"
		/>
		<!-- Circular brick tree island drawn cleanly OVER pavers (zero paver overlap) -->
		<circle
			cx={pl.ringCx}
			cy={pl.ringCy}
			r="0.56"
			fill="#a24e38"
			stroke="#1c110c"
			stroke-width="0.02"
		/>
		<circle
			cx={pl.ringCx}
			cy={pl.ringCy}
			r="0.47"
			fill="#5b903c"
			stroke="#3c6226"
			stroke-width="0.015"
		/>
		<circle cx={pl.ringCx} cy={pl.ringCy} r="0.37" fill="#70a444" opacity="0.45" />
	{/if}
	{#if town.park}
		{@const pk = town.park}
		<rect
			x={pk.x + pk.w * 0.5 - 0.18}
			y={pk.y}
			width="0.36"
			height={pk.h}
			fill="#cfc7b8"
			stroke="#8a8274"
			stroke-width="0.012"
		/>
		<rect
			x={pk.x}
			y={pk.y + pk.h * 0.5 - 0.18}
			width={pk.w}
			height="0.36"
			fill="#cfc7b8"
			stroke="#8a8274"
			stroke-width="0.012"
		/>
	{/if}

	<!-- 6. Raised Layer: Coursed brick retaining walls & raised travertine buildable lot slabs -->
	{#each town.brickWalls as bw, i (i)}
		<rect x={bw.x} y={bw.y + bw.h} width={bw.w} height="0.068" fill="#18120e" opacity="0.34" />
		<rect
			x={bw.x}
			y={bw.y}
			width={bw.w}
			height={bw.h}
			fill="#743120"
			stroke="#1c110c"
			stroke-width="0.015"
		/>
		{#each bw.bricks as br, j (j)}
			<rect x={br.x} y={br.y} width={br.w} height={br.h} fill={br.fill} />
		{/each}
		<rect
			x={bw.x - 0.005}
			y={bw.y - 0.026}
			width={bw.w + 0.01}
			height="0.04"
			fill="#cfc6b4"
			stroke="#1c110c"
			stroke-width="0.01"
		/>
	{/each}
	{#each town.lotSlabs as sl, i (i)}
		<rect x={sl.x} y={sl.y} width="1" height="1" fill="#9c8f78" />
		<rect
			x={sl.x + 0.02}
			y={sl.y + 0.02}
			width="0.96"
			height="0.96"
			rx="0.022"
			fill="#cbbda0"
			stroke="#7d6f58"
			stroke-width="0.013"
		/>
		<path
			d="M{sl.x + 0.036} {sl.y + 0.964}L{sl.x + 0.036} {sl.y + 0.036}L{sl.x + 0.964} {sl.y + 0.036}"
			fill="none"
			stroke="#e5dac2"
			stroke-width="0.017"
			opacity="0.82"
		/>
		<path
			d="M{sl.x + 0.964} {sl.y + 0.04}L{sl.x + 0.964} {sl.y + 0.964}L{sl.x + 0.04} {sl.y + 0.964}"
			fill="none"
			stroke="#9b8c72"
			stroke-width="0.017"
			opacity="0.82"
		/>
		{#each sl.speckles as sp, j (j)}
			<ellipse cx={sp.cx} cy={sp.cy} rx={sp.rx} ry={sp.ry} fill={sp.fill} opacity="0.34" />
		{/each}
	{/each}

	<!-- 7. Seaside Promenade flagstones, 926 Harbour Sea bands & Wooden Piers -->
	{#each town.promenadeStones as st, i (i)}
		<rect
			x={st.x}
			y={st.y}
			width={st.w}
			height={st.h}
			fill={st.fill}
			stroke="#8a8272"
			stroke-width="0.007"
		/>
	{/each}
	{#each town.seaBands as sb, i (i)}
		<path d={sb.d} fill={sb.fill} opacity={sb.opacity} />
	{/each}
	<line
		x1={extX}
		y1={town.seaY + 0.034}
		x2={extX + extW}
		y2={town.seaY + 0.034}
		stroke="#d6f4f2"
		stroke-width="0.024"
		stroke-dasharray="0.2 0.11 0.1 0.08"
		opacity="0.65"
	/>
	{#each town.seaWaves as sw, i (i)}
		<path
			d={sw.d}
			fill="none"
			stroke="#b6ecec"
			stroke-width="0.015"
			opacity={sw.opacity}
			stroke-linecap="round"
		/>
	{/each}
	{#each town.piers as pier, i (i)}
		<rect
			x={pier.x + 0.04}
			y={pier.y + 0.06}
			width={pier.w}
			height={pier.h}
			rx="0.02"
			fill="#0d2b36"
			opacity="0.45"
		/>
		<rect
			x={pier.x}
			y={pier.y}
			width={pier.w}
			height={pier.h}
			rx="0.016"
			fill="#9c6d42"
			stroke="#1c110c"
			stroke-width="0.017"
		/>
		{#each pier.planks as plk, j (j)}
			<rect x={pier.x + 0.012} y={plk.y} width={pier.w - 0.024} height="0.05" fill={plk.fill} />
		{/each}
		{#each pier.bollards as bol, j (j)}
			<circle cx={bol.x} cy={bol.y} r="0.036" fill="#3a444c" stroke="#1c110c" stroke-width="0.012" />
			<circle cx={bol.x - 0.008} cy={bol.y - 0.008} r="0.012" fill="#9aa6b0" />
		{/each}
	{/each}

	<!-- 8. Y-sorted foreground props (cars, boats, fountain, kiosk, parasols, plaza/park furniture & trees) -->
	{#each town.sceneStamps as s, i (i)}
		<image href={s.href} x={s.x} y={s.y} width={s.w} height={s.h} />
	{/each}
</g>
