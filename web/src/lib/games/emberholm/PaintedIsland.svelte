<!--
	The island in painted parts (`paint.ts`, built by `art/kit/compose_emberholm.py`), drawn inside
	the board's SVG in map units: the open sea, the map's painted ground with its shoreline, a
	painted hex per land tile, the harbours, number tokens, the robber, roads and buildings. The
	board keeps everything you can tap; this only draws.

	Each piece is its owner's colour all over, with a dark outline, so whose it is reads at a glance;
	a road covers the middle of its side so it never runs into a building on a corner.

	With Ashfleet (`ash`): a city with a palisade stands inside it (the ring's back behind the city,
	its front stakes before it), a metropolis replaces its city's picture, guards stand on their
	corners (standing when active, seated when idle) and the Factor stands beside its hex's number.
-->
<script lang="ts">
	import Token from './Token.svelte';
	import { type Building, type IslandMap, type Terrain } from '#lib/engine/emberholm.js';
	import { TRACKS, type AshView } from '#lib/engine/ashfleet.js';
	import type { TideView } from '#lib/engine/tidewild.js';
	import PaintedTide from './tidewild/PaintedTide.svelte';
	import { useArt } from '#lib/skins/art.js';
	import { isLand } from './board.logic.js';
	import {
		GROUNDS,
		HALO,
		PALISADE_SPLIT,
		ROAD_SPAN,
		guardPiece,
		paint,
		placed,
		type PieceId,
		type SeatPiece
	} from './paint.js';

	interface Props {
		map: IslandMap;
		mapId: string;
		terrain: Terrain[];
		tokens: (number | null)[];
		landings: (number | null)[];
		robber: number;
		buildings: (Building | null)[];
		roads: (number | null)[];
		piers: { x: number; y: number }[];
		/** What the SVG shows, so the open sea covers all of it. */
		view: { x: number; y: number; w: number; h: number };
		rolled: number | null;
		paying: number[];
		poly: (h: number, scale: number) => string;
		/** Ashfleet's pieces, when it's on. */
		ash?: AshView | null;
		/** Tidewild's ships, corsair and spots, when it's on. */
		tide?: TideView | null;
	}
	let {
		map,
		mapId,
		terrain,
		tokens,
		landings,
		robber,
		buildings,
		roads,
		piers,
		view,
		rolled,
		paying,
		poly,
		ash = null,
		tide = null
	}: Props = $props();

	const art = useArt('emberholm');
	const root = $derived(art());
	const SQ3 = Math.sqrt(3);
	/** The open sea's tile, in units, as the ground was painted with (`SEA_TILE`). */
	const SEA = 5;
	const ground = $derived.by(() => {
		const pad = GROUNDS[mapId]?.pad ?? 2.6;
		const xs = map.corners.map((c) => c.x);
		const ys = map.corners.map((c) => c.y);
		const x = Math.min(...xs) - pad;
		const y = Math.min(...ys) - pad;
		return { x, y, w: Math.max(...xs) + pad - x, h: Math.max(...ys) + pad - y };
	});
	const sideOf = (s: number) => {
		const side = map.sides[s];
		const a = map.corners[side.a];
		const b = map.corners[side.b];
		return {
			a,
			b,
			mx: (a.x + b.x) / 2,
			my: (a.y + b.y) / 2,
			deg: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI
		};
	};
	/** A road's picture: centred on its side and turned along it. */
	const ROAD = placed('road', 0, 0, ROAD_SPAN);
	/** Which track's metropolis stands on each corner (Ashfleet). */
	const metroAt = $derived(
		new Map((ash?.metropolises ?? []).flatMap((c, t) => (c === null ? [] : [[c, TRACKS[t]]])))
	);
	/** A building's picture: its track's metropolis, else a city or a settlement. */
	const buildingPiece = (b: Building, c: number): SeatPiece & PieceId => {
		const t = metroAt.get(c);
		return t ? `metro-${t}` : b.city ? 'city' : 'settlement';
	};
	/** A palisade's box, and the share of its height drawn behind the city. */
	const ring = (x: number, y: number) => placed('palisade', x, y + 0.06);
	const RING_BACK = PALISADE_SPLIT / 106;
	const roadBox = { x: -ROAD_SPAN / 2, y: -ROAD.height / 2, width: ROAD_SPAN, height: ROAD.height };
	/** Each harbour's two piers, from the corners it serves to its badge. */
	const harbours = $derived(
		map.landings.map((l, i) => {
			const { a, b } = sideOf(l.side);
			const p = piers[i];
			const pier = (c: { x: number; y: number }) => {
				const len = Math.hypot(p.x - c.x, p.y - c.y) - 0.22;
				const deg = (Math.atan2(p.y - c.y, p.x - c.x) * 180) / Math.PI;
				return { x: c.x, y: c.y, len, deg };
			};
			return { x: p.x, y: p.y, kind: landings[i], piers: [pier(a), pier(b)] };
		})
	);
</script>

<defs>
	<pattern
		id="eh-open-sea"
		patternUnits="userSpaceOnUse"
		x={ground.x}
		y={ground.y}
		width={SEA}
		height={SEA}
	>
		<image href={paint.sea(root)} width={SEA} height={SEA} preserveAspectRatio="none" />
	</pattern>
</defs>

<g aria-hidden="true">
	<rect x={view.x} y={view.y} width={view.w} height={view.h} fill="url(#eh-open-sea)" />
	{#if GROUNDS[mapId]}
		<image
			href={paint.ground(root, mapId)}
			x={ground.x}
			y={ground.y}
			width={ground.w}
			height={ground.h}
			preserveAspectRatio="none"
		/>
	{:else}
		<!-- a map whose land is only known in play: a shoreline under every land hex -->
		{#each map.hexes as hex (hex.index)}
			{#if terrain[hex.index] && isLand(terrain, hex.index)}
				<image
					href={paint.halo(root)}
					x={hex.x - HALO}
					y={hex.y - HALO}
					width={HALO * 2}
					height={HALO * 2}
				/>
			{/if}
		{/each}
	{/if}

	<!-- harbours: two piers of the same length out to a badge -->
	{#each harbours as h, i (i)}
		{#each h.piers as p, k (k)}
			<image
				href={paint.part(root, 'pier')}
				transform="translate({p.x} {p.y}) rotate({p.deg})"
				x="0.04"
				y="-0.07"
				width={p.len}
				height="0.14"
				preserveAspectRatio="none"
			/>
		{/each}
		{#if h.kind === null || h.kind === undefined}
			<image href={paint.part(root, 'badge')} {...placed('badge', h.x, h.y)} />
			<text x={h.x} y={h.y + 0.08} class="rate">3:1</text>
		{:else}
			<image
				href={paint.res(root, h.kind)}
				x={h.x - 0.29}
				y={h.y - 0.29}
				width="0.58"
				height="0.58"
			/>
			<rect x={h.x - 0.17} y={h.y + 0.24} width="0.34" height="0.17" rx="0.085" class="pill" />
			<text x={h.x} y={h.y + 0.37} class="rate pill-text">2:1</text>
		{/if}
	{/each}

	<!-- the land (and the mist): one painted hex each, a thin line between them -->
	{#each map.hexes as hex (hex.index)}
		{@const t = terrain[hex.index]}
		{#if t && t !== 'sea'}
			<image
				data-fx-hex={hex.index}
				href={paint.land(root, t, hex.index)}
				x={hex.x - SQ3 / 2}
				y={hex.y - 1}
				width={SQ3}
				height="2"
				preserveAspectRatio="none"
			/>
		{/if}
	{/each}
	{#each map.hexes as hex (hex.index)}
		{#if terrain[hex.index] === 'sea'}
			<polygon points={poly(hex.index, 1)} class="sea-seam" />
		{:else if terrain[hex.index] === 'mist'}
			<polygon points={poly(hex.index, 1)} class="seam" />
		{:else if isLand(terrain, hex.index)}
			{@const tok = tokens[hex.index]}
			{@const glow = rolled !== null && tok === rolled && hex.index !== robber}
			<polygon points={poly(hex.index, 1)} class="seam" class:glow />
			{#if glow && paying.includes(hex.index)}
				<polygon points={poly(hex.index, 0.93)} class="paying" />
			{/if}
		{/if}
	{/each}

	<!-- number tokens: the painted disc, the number set on it -->
	{#each map.hexes as hex (hex.index)}
		{@const tok = tokens[hex.index]}
		{#if tok}<Token x={hex.x} y={hex.y} n={tok} />
		{/if}
	{/each}

	<!-- roads, then buildings over the corners they meet -->
	{#each roads as owner, s (s)}
		{#if owner !== null}
			{@const e = sideOf(s)}
			<image
				data-fx-side={s}
				data-fx-art="24"
				href={paint.piece(root, 'road', owner)}
				transform="translate({e.mx} {e.my}) rotate({e.deg})"
				{...roadBox}
				preserveAspectRatio="none"
			/>
		{/if}
	{/each}
	{#if tide}<PaintedTide {map} {tide} part="ships" />{/if}
	{#each buildings as b, c (c)}
		{#if b}
			{@const p = map.corners[c]}
			{@const id = buildingPiece(b, c)}
			{@const walled = !!ash?.palisades[c] && b.city}
			{@const r = ring(p.x, p.y + 0.14)}
			{#if walled}
				<!-- the palisade's back stakes, behind the city -->
				<svg x={r.x} y={r.y} width={r.width} height={r.height * RING_BACK} overflow="hidden">
					<image href={paint.part(root, 'palisade')} width={r.width} height={r.height} />
				</svg>
			{:else}
				<ellipse cx={p.x} cy={p.y + 0.13} rx={b.city ? 0.24 : 0.19} ry="0.06" class="shadow" />
			{/if}
			<image
				data-fx-corner={c}
				data-fx-art="24"
				href={paint.piece(root, id, b.owner)}
				{...placed(id, p.x, p.y + 0.14)}
			/>
			{#if walled}
				<!-- and its front stakes, before it -->
				<svg
					x={r.x}
					y={r.y + r.height * RING_BACK}
					width={r.width}
					height={r.height * (1 - RING_BACK)}
					overflow="hidden"
				>
					<image
						href={paint.part(root, 'palisade')}
						y={-r.height * RING_BACK}
						width={r.width}
						height={r.height}
					/>
				</svg>
			{/if}
		{/if}
	{/each}

	{#if ash}
		<!-- guards on their corners: standing with a bright base ring when active, seated when idle -->
		{#each ash.guards as g, c (c)}
			{#if g}
				{@const p = map.corners[c]}
				{@const id = guardPiece(g.rank, g.active)}
				{#if g.active}
					<ellipse cx={p.x} cy={p.y + 0.12} rx="0.21" ry="0.095" class="guard-active" />
				{/if}
				<ellipse cx={p.x} cy={p.y + 0.12} rx="0.13" ry="0.045" class="shadow" />
				<image
					data-fx-corner={c}
					data-fx-art="24"
					href={paint.piece(root, id, g.owner)}
					{...placed(id, p.x, p.y + 0.13)}
				/>
			{/if}
		{/each}
		<!-- the Factor beside its hex's number, on the side the robber doesn't use -->
		{#if ash.factor && map.hexes[ash.factor[1]]}
			{@const hex = map.hexes[ash.factor[1]]}
			<ellipse cx={hex.x - 0.45} cy={hex.y + 0.3} rx="0.14" ry="0.045" class="shadow" />
			<image href={paint.part(root, 'factor')} {...placed('factor', hex.x - 0.45, hex.y + 0.31)} />
		{/if}
	{/if}

	<!-- the robber stands beside the token of the hex it holds -->
	{#if map.hexes[robber]}
		{@const hex = map.hexes[robber]}
		{@const x = tokens[robber] ? hex.x + 0.45 : hex.x}
		<ellipse cx={x} cy={hex.y + 0.36} rx="0.16" ry="0.05" class="shadow" />
		<image href={paint.part(root, 'robber')} {...placed('robber', x, hex.y + 0.37)} />
	{/if}
	{#if tide}<PaintedTide {map} {tide} part="over" />{/if}
</g>

<style>
	.seam {
		fill: none;
		stroke: rgb(30 22 14 / 0.45);
		stroke-width: 0.022;
		stroke-linejoin: round;
	}
	.sea-seam {
		fill: none;
		stroke: rgb(255 255 255 / 0.12);
		stroke-width: 0.02;
		stroke-linejoin: round;
	}
	.seam.glow {
		stroke: var(--eh-glow);
		stroke-width: 0.08;
	}
	.paying {
		fill: var(--eh-glow);
		fill-opacity: 0.18;
		stroke: none;
	}
	@media (prefers-reduced-motion: no-preference) {
		.paying {
			animation: paying 1.1s ease-in-out infinite alternate;
		}
	}
	@keyframes paying {
		from {
			fill-opacity: 0.06;
		}
		to {
			fill-opacity: 0.28;
		}
	}
	.shadow {
		fill: rgb(0 0 0 / 0.35);
	}
	.guard-active {
		fill: var(--eh-vein-glint);
		fill-opacity: 0.35;
		stroke: var(--eh-vein-glint);
		stroke-width: 0.045;
		filter: drop-shadow(0 0 0.03px var(--eh-token-ink));
	}
	.rate {
		fill: var(--eh-token-ink);
		font-size: 0.2px;
		font-weight: 800;
		text-anchor: middle;
	}
	.pill {
		fill: var(--eh-token);
		stroke: rgb(30 22 14 / 0.6);
		stroke-width: 0.015;
	}
	.pill-text {
		font-size: 0.12px;
	}
</style>
