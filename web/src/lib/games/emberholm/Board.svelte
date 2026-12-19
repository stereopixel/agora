<!--
	The board: the painted island (`PaintedIsland`: terrain, number tokens, harbours, roads,
	buildings, the robber, and Ashfleet's and Tidewild's pieces), with everything you can tap over
	it. Tidewild's maps add sea hexes, ember veins and mist. Positions come from the engine
	(`maps/<map>.json`): a hex's corner is 1 unit from its centre.

	`over` draws on top with the board's geometry: what an expansion stages (Tidewild's `SeaLayer`)
	and the table's yields and burning cities.

	Whatever the player may tap right now is called out: corners for settlements and cities, sides for
	roads, hexes for the robber. Every target is a button (keyboard and screen readers included).
-->
<script lang="ts">
	import { fitView, type KeepOut } from '../fit.js';
	import type { Snippet } from 'svelte';
	import type { AshView } from '#lib/engine/ashfleet.js';
	import type { TideView } from '#lib/engine/tidewild.js';
	import { MAPS, RESOURCE_NAMES, type Building, type Terrain } from '#lib/engine/emberholm.js';
	import { useArt } from '#lib/skins/art.js';
	import { ROAD_SPAN, paint, placed } from './paint.js';
	import type { Geometry, Ghost } from './Board.types.js';
	import {
		boxOf,
		cornerDescription,
		endsOf,
		hexDescription,
		piersOf,
		polyOf,
		sideDescription,
		spotsOf
	} from './board.logic.js';
	import PaintedIsland from './PaintedIsland.svelte';
	import {
		alongSegment,
		atPoint,
		inDisc,
		nearest,
		SNAP_PX,
		unitsPerPixel,
		type Target
	} from '../board-hit.js';

	interface Props {
		/** Which board to draw (`MAPS`); it never changes during a game. */
		map?: string;
		terrain: Terrain[];
		tokens: (number | null)[];
		landings: (number | null)[];
		robber: number;
		buildings: (Building | null)[];
		roads: (number | null)[];
		/** Corners, sides and hexes the player may tap now. */
		corners?: number[];
		sides?: number[];
		hexes?: number[];
		/** A corner already chosen (opening: the settlement before its road). */
		picked?: number | null;
		/** A move staged but not sent: its piece drawn see-through where it would go. */
		ghost?: Ghost | null;
		/** The number just rolled: its hexes glow. */
		rolled?: number | null;
		/** Hexes paying out right now: their glow pulses. */
		paying?: number[];
		oncorner?: (c: number) => void;
		onside?: (s: number) => void;
		onhex?: (h: number) => void;
		/** Seat names for screen readers. */
		name: (seat: number) => string;
		/** Ashfleet's pieces: the painted island draws them itself (palisades round their cities). */
		ash?: AshView | null;
		/** Tidewild's ships, corsair and spots: the painted island draws them too. */
		tide?: TideView | null;
		/** Drawn over the island: staged expansion moves, yields. */
		over?: Snippet<[Geometry]>;
		/** What an expansion has on a corner, for screen readers ("and a palisade"). */
		cornerNote?: (c: number) => string;
		/** What tapping a highlighted hex or side does, for screen readers. */
		hexLabel?: string;
		sideLabel?: string;
		/** Pieces others just placed: they glow for a moment in their owner's colour. */
		fresh?: { corners: number[]; sides: number[] };
		/** Out: the drawing's width over its height (the table sizes the board's box from it). */
		aspect?: number;
		/**
		 * The measured box of a board whose sea fills it (CSS pixels), and what sits in that sea:
		 * the island is drawn as large as it can be clear of `keep`. Null: the sea ends at the
		 * drawing's own edge (previews).
		 */
		sea?: { w: number; h: number; keep: KeepOut[] } | null;
		class?: string;
	}
	let {
		map = 'standard',
		terrain,
		tokens,
		landings,
		robber,
		buildings,
		roads,
		corners = [],
		sides = [],
		hexes = [],
		picked = null,
		ghost = null,
		rolled = null,
		paying = [],
		oncorner,
		onside,
		onhex,
		name,
		ash = null,
		tide = null,
		over,
		cornerNote = () => '',
		hexLabel = 'Move the robber to',
		sideLabel = 'Road on',
		fresh = { corners: [], sides: [] },
		aspect = $bindable(),
		sea = null,
		class: klass = ''
	}: Props = $props();
	const art = useArt('emberholm');
	const root = $derived(art());

	const MAP = $derived(MAPS[map] ?? MAPS.standard);
	const piers = $derived(piersOf(MAP, terrain));

	const box = $derived(boxOf(MAP, piers));
	$effect(() => {
		aspect = box.w / box.h;
	});
	const spots = $derived(spotsOf(MAP, piers));
	/** What the `svg` shows: the whole sea when it fills a box. */
	const view = $derived(sea ? fitView(spots, sea, sea.keep) : box);

	const poly = (h: number, scale: number) => polyOf(MAP, h, scale);

	const ends = (s: number, trim: number) => endsOf(MAP, s, trim);

	const geometry: Geometry = {
		get map() {
			return MAP;
		},
		poly,
		ends
	};

	const hexText = (h: number) => hexDescription(terrain, tokens, robber, h);
	const cornerText = (c: number) =>
		cornerDescription(MAP, c, buildings[c], cornerNote(c), name, hexText);
	const sideText = (s: number) => sideDescription(MAP, s, hexText);

	function key(e: KeyboardEvent, f: () => void) {
		if (e.key === 'Enter' || e.key === ' ') {
			e.preventDefault();
			f();
		}
	}

	/**
	 * A tap that misses every target by a little goes to the nearest one within `SNAP_PX` screen
	 * pixels, so how small the board is drawn never makes a spot hard to hit. The targets stay
	 * buttons of their own for keyboards and screen readers; this only helps fingers.
	 */
	let svgEl = $state<SVGSVGElement>();
	function snap(e: MouseEvent) {
		if ((e.target as Element | null)?.closest('.target') || !svgEl) return;
		const ctm = svgEl.getScreenCTM();
		if (!ctm) return;
		const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
		const targets: Target[] = [
			...corners.map((c) => ({ distance: atPoint(MAP.corners[c]), hit: () => oncorner?.(c) })),
			...sides.map((s) => {
				const { x1, y1, x2, y2 } = ends(s, 0.12);
				return {
					distance: alongSegment({ x: x1, y: y1 }, { x: x2, y: y2 }),
					hit: () => onside?.(s)
				};
			}),
			// a hex is hit anywhere inside it already; just outside its outline still counts
			...hexes.map((h) => ({ distance: inDisc(MAP.hexes[h], 0.8), hit: () => onhex?.(h) }))
		];
		nearest(p, SNAP_PX * unitsPerPixel(ctm), targets)?.hit();
	}

	const cornerSet = $derived(new Set(corners));
	const sideSet = $derived(new Set(sides));
	const hexSet = $derived(new Set(hexes));
</script>

<!-- Every target is its own button; the click here only catches near misses. -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<svg
	bind:this={svgEl}
	onclick={snap}
	viewBox="{view.x} {view.y} {view.w} {view.h}"
	class={klass}
	preserveAspectRatio="xMidYMid meet"
	role="group"
	aria-label="The island: {MAP.hexes.length} hexes"
>
	<PaintedIsland
		map={MAP}
		mapId={map}
		{terrain}
		{tokens}
		{landings}
		{robber}
		{buildings}
		{roads}
		{piers}
		{view}
		{rolled}
		{paying}
		{poly}
		{ash}
		{tide}
	/>

	<!-- expansions' pieces over the buildings (and their own staged pieces) -->
	{@render over?.(geometry)}

	<!-- a staged move, waiting for its confirm: its painted piece, see-through -->
	{#if ghost && !ghost.piece}
		<g class="ghost" aria-hidden="true">
			{#if ghost.side !== undefined}
				{@const e = ends(ghost.side, 0)}
				{@const deg = (Math.atan2(e.y2 - e.y1, e.x2 - e.x1) * 180) / Math.PI}
				<image
					href={paint.piece(root, 'road', ghost.seat)}
					transform="translate({(e.x1 + e.x2) / 2} {(e.y1 + e.y2) / 2}) rotate({deg})"
					{...placed('road', 0, 0, ROAD_SPAN)}
					preserveAspectRatio="none"
				/>
			{/if}
			{#if ghost.corner !== undefined}
				{@const p = MAP.corners[ghost.corner]}
				{@const id = ghost.city ? 'city' : 'settlement'}
				<image href={paint.piece(root, id, ghost.seat)} {...placed(id, p.x, p.y + 0.14)} />
			{/if}
			{#if ghost.hex !== undefined}
				{@const hex = MAP.hexes[ghost.hex]}
				{@const x = tokens[ghost.hex] ? hex.x + 0.45 : hex.x}
				<image href={paint.part(root, 'robber')} {...placed('robber', x, hex.y + 0.37)} />
			{/if}
		</g>
	{/if}

	<!-- what others just placed -->
	<g aria-hidden="true">
		{#each fresh.sides as s (s)}
			{@const owner = roads[s]}
			{#if owner !== null && owner !== undefined}
				<line {...ends(s, 0.1)} class="fresh" stroke="var(--seat-{owner})" stroke-width="0.3" />
			{/if}
		{/each}
		{#each fresh.corners as c (c)}
			{@const b = buildings[c]}
			{#if b}
				{@const q = MAP.corners[c]}
				<circle cx={q.x} cy={q.y} r="0.4" class="fresh ring" stroke="var(--seat-{b.owner})" />
			{/if}
		{/each}
	</g>

	<!-- what can be tapped -->
	{#each [...hexSet] as h (h)}
		{@const hex = MAP.hexes[h]}
		<polygon
			class="target hex"
			data-tut="hex:{h}"
			points={poly(h, 0.9)}
			role="button"
			tabindex="0"
			aria-label="{hexLabel} {hexText(h)}"
			onclick={() => onhex?.(h)}
			onkeydown={(e) => key(e, () => onhex?.(h))}
		/>
	{/each}
	{#each [...sideSet] as s (s)}
		{@const e = ends(s, 0.18)}
		<g
			class="target side"
			data-tut="side:{s}"
			role="button"
			tabindex="0"
			aria-label="{sideLabel} {sideText(s)}"
			onclick={() => onside?.(s)}
			onkeydown={(ev) => key(ev, () => onside?.(s))}
		>
			<line {...e} class="hit" stroke-width="0.42" />
			<line {...e} class="mark" stroke-width="0.11" stroke-dasharray="0.12 0.1" />
		</g>
	{/each}
	{#each [...cornerSet] as c (c)}
		{@const p = MAP.corners[c]}
		<g
			class="target corner"
			class:on={picked === c}
			data-tut="corner:{c}"
			role="button"
			tabindex="0"
			aria-label={cornerText(c)}
			aria-pressed={picked === c}
			onclick={() => oncorner?.(c)}
			onkeydown={(ev) => key(ev, () => oncorner?.(c))}
		>
			<circle cx={p.x} cy={p.y} r="0.34" class="hit" />
			<circle cx={p.x} cy={p.y} r="0.17" class="mark" />
		</g>
	{/each}
	{#if picked !== null && !cornerSet.has(picked)}
		{@const p = MAP.corners[picked]}
		{#if buildings[picked] || ash?.guards[picked]}
			<circle cx={p.x} cy={p.y} r="0.38" class="picked-ring" aria-hidden="true" />
		{:else}
			<circle cx={p.x} cy={p.y} r="0.2" class="picked" aria-hidden="true" />
		{/if}
	{/if}

	<!-- landings, for screen readers -->
	<g class="sr-only">
		{#each MAP.landings as l, i (i)}
			<text x={l.x} y={l.y}>
				{landings[i] === null
					? 'Open landing, 3 for 1'
					: `${RESOURCE_NAMES[landings[i] as number]} landing, 2 for 1`}
			</text>
		{/each}
	</g>
</svg>

<style>
	/* a road is edged dark and a building light, so where a player's own road meets their
	   settlement or city you can see where one stops and the other starts */
	.road {
		filter: drop-shadow(0 0 0.025px rgb(20 14 8 / 0.95)) drop-shadow(0 0 0.025px rgb(20 14 8 / 0.8));
	}
	.building {
		filter: drop-shadow(0 0 0.02px rgb(247 240 222 / 0.7))
			drop-shadow(0 0.03px 0.04px rgb(0 0 0 / 0.35));
	}

	.paying {
		fill-opacity: 0.18;
		stroke-opacity: 0.9;
		pointer-events: none;
	}
	@media (prefers-reduced-motion: no-preference) {
		.paying {
			animation: paying 1.1s ease-in-out infinite alternate;
		}
	}
	@keyframes paying {
		from {
			fill-opacity: 0.08;
			stroke-opacity: 0.5;
		}
		to {
			fill-opacity: 0.3;
			stroke-opacity: 1;
		}
	}
	svg {
		overflow: visible;
	}
	.num {
		fill: var(--eh-token-ink);
		font-size: 0.3px;
		font-weight: 700;
		text-anchor: middle;
		font-variant-numeric: tabular-nums;
	}
	.num.hot {
		fill: var(--eh-hot);
		font-weight: 800;
	}
	.rate {
		fill: var(--eh-token-ink);
		font-size: 0.2px;
		font-weight: 800;
		text-anchor: middle;
	}
	.mist {
		fill: var(--eh-mist-2);
		font-size: 0.5px;
		font-weight: 800;
		text-anchor: middle;
	}
	.rate.small {
		font-size: 0.13px;
		font-weight: 700;
	}
	.target {
		cursor: pointer;
		outline: none;
	}
	.target.hex {
		fill: transparent;
		stroke: var(--accent);
		stroke-width: 0.06;
		stroke-dasharray: 0.16 0.1;
	}
	.target.hex:hover,
	.target.hex:focus-visible {
		fill: color-mix(in srgb, var(--accent) 22%, transparent);
	}
	.target .hit {
		stroke: transparent;
		fill: transparent;
	}
	.target.side .mark {
		stroke: var(--accent);
		stroke-linecap: round;
	}
	.target.side:hover .mark,
	.target.side:focus-visible .mark {
		stroke-dasharray: none;
		stroke-width: 0.16;
	}
	.target.corner .mark {
		fill: var(--eh-token);
		stroke: var(--accent);
		stroke-width: 0.07;
	}
	.target.corner:hover .mark,
	.target.corner:focus-visible .mark,
	.target.corner.on .mark {
		fill: var(--accent);
	}
	.ghost {
		opacity: 0.6;
		pointer-events: none;
	}
	.fresh {
		fill: none;
		stroke-linecap: round;
		opacity: 0.55;
		pointer-events: none;
	}
	.fresh.ring {
		stroke-width: 0.09;
		opacity: 0.9;
	}
	@media (prefers-reduced-motion: no-preference) {
		.fresh {
			animation: fresh 3.2s ease-out forwards;
			transform-box: fill-box;
			transform-origin: center;
		}
	}
	@keyframes fresh {
		0% {
			opacity: 0;
			transform: scale(1.8);
		}
		15% {
			opacity: 0.95;
			transform: scale(1);
		}
		70% {
			opacity: 0.8;
		}
		100% {
			opacity: 0;
		}
	}
	.picked {
		fill: var(--accent);
		stroke: var(--eh-token);
		stroke-width: 0.05;
	}
	.picked-ring {
		fill: none;
		stroke: var(--accent);
		stroke-width: 0.08;
		pointer-events: none;
		filter: drop-shadow(0 0 0.03px var(--eh-token));
	}
	@media (prefers-reduced-motion: no-preference) {
		.target.corner .mark {
			animation: breathe 1.6s ease-in-out infinite;
			transform-box: fill-box;
			transform-origin: center;
		}
	}
	@keyframes breathe {
		50% {
			transform: scale(1.18);
		}
	}
</style>
