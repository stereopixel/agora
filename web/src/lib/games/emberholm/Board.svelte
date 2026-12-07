<!--
	The board in a cold sea: each hex with its terrain and number token, the landings round the
	coast, everyone's roads and buildings, and the robber. The base game's island has only
	land; Tidewild's maps add sea hexes (drawn as open water with a faint grid), ember veins and
	mist. Positions come from the engine (`maps/<map>.json`): a hex's corner is 1 unit from its
	centre.

	An expansion draws its own pieces in two layers, `under` the buildings and `over` them
	(Ashfleet's `AshLayer`, Tidewild's `SeaLayer`), with the board's geometry; the board itself
	names no expansion.

	Whatever the player may tap right now is called out: corners for settlements and cities, sides for
	roads, hexes for the robber. Every target is a button (keyboard and screen readers included).
-->
<script lang="ts">
	import { fitView, type KeepOut } from '../fit.js';
	import { prefs } from '#lib/prefs.svelte.js';
	import type { Snippet } from 'svelte';
	import {
		MAPS,
		RESOURCE_NAMES,
		TERRAIN_NAMES,
		YIELDS,
		pips,
		type Building,
		type Terrain
	} from '#lib/engine/emberholm.js';
	import { SHAPES } from '#lib/design/SeatMark.svelte';
	import {
		GOOD_VARS,
		ROBBER,
		RESOURCE_ICONS,
		CITY,
		SETTLEMENT,
		ROBBER_FOOT,
		ROBBER_SCALE
	} from './art.js';
	import Sprite from '../Sprite.svelte';
	import BoardDefs from './BoardDefs.svelte';
	import type { Geometry, Ghost } from './Board.types.js';
	import {
		TERRAIN_FILLS,
		boxOf,
		cornerDescription,
		endsOf,
		hexDescription,
		isLand,
		piersOf,
		polyOf,
		sideDescription,
		spotsOf
	} from './board.logic.js';
	import { ART } from './renders.svelte.js';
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
		/** Seat n's own skin (`--piece-rim`), as an inline style. */
		seatSkin?: (seat: number) => string;
		/** Expansions' pieces, under the buildings and over them. */
		under?: Snippet<[Geometry]>;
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
		seatSkin = () => '',
		under,
		over,
		cornerNote = () => '',
		hexLabel = 'Move the robber to',
		sideLabel = 'Road on',
		fresh = { corners: [], sides: [] },
		aspect = $bindable(),
		sea = null,
		class: klass = ''
	}: Props = $props();
	const land = (h: number) => isLand(terrain, h);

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

	/** The terrain whose colour stands for each resource (landing rings). */
	const RESOURCE_FILLS = GOOD_VARS.map((v) => `var(${v})`);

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
	<BoardDefs />
	<rect
		x={view.x}
		y={view.y}
		width={view.w}
		height={view.h}
		rx={sea ? 0 : 0.9}
		fill="url(#{sea ? 'eh-sea-open' : 'eh-sea'})"
		aria-hidden="true"
	/>
	<rect
		x={view.x}
		y={view.y}
		width={view.w}
		height={view.h}
		rx={sea ? 0 : 0.9}
		fill="url(#eh-waves)"
		aria-hidden="true"
	/>

	<!-- surf and shore under the land -->
	<g aria-hidden="true">
		{#each MAP.hexes as hex (hex.index)}
			{#if land(hex.index)}
				<polygon points={poly(hex.index, 1.16)} fill="var(--eh-surf)" opacity="0.3" />
			{/if}
		{/each}
		{#each MAP.hexes as hex (hex.index)}
			{#if land(hex.index)}
				<polygon points={poly(hex.index, 1.07)} fill="var(--eh-shore)" />
			{/if}
		{/each}
	</g>

	<!-- landings: two plank jetties out to a sign with the rate -->
	<g aria-hidden="true">
		{#each piers as pier, i (i)}
			{@const kind = landings[i]}
			{#each pier.jetties as j, k (k)}
				<line {...j} stroke="rgb(0 0 0 / 0.3)" stroke-width="0.15" stroke-linecap="round" />
				<line {...j} stroke="var(--eh-shore)" stroke-width="0.1" stroke-linecap="round" />
			{/each}
			<circle cx={pier.x} cy={pier.y + 0.03} r="0.34" fill="rgb(0 0 0 / 0.3)" />
			<circle
				cx={pier.x}
				cy={pier.y}
				r="0.33"
				fill="var(--eh-token)"
				stroke={kind === null || kind === undefined ? 'var(--eh-sea-2)' : RESOURCE_FILLS[kind]}
				stroke-width="0.07"
			/>
			{#if kind === null || kind === undefined}
				<text x={pier.x} y={pier.y - 0.02} class="rate">3:1</text>
				<text x={pier.x} y={pier.y + 0.17} class="rate small">any</text>
			{:else}
				<g
					transform="translate({pier.x - 0.135} {pier.y - 0.25}) scale(0.0112)"
					fill="none"
					stroke="var(--eh-token-ink)"
					stroke-width="2.4"
					stroke-linejoin="round"
					stroke-linecap="round"
				>
					<path d={RESOURCE_ICONS[kind]} />
				</g>
				<text x={pier.x} y={pier.y + 0.21} class="rate small">2:1</text>
			{/if}
		{/each}
	</g>

	<!-- the land -->
	{#each MAP.hexes as hex (hex.index)}
		{@const t = terrain[hex.index]}
		{@const tok = tokens[hex.index]}
		{@const ash = hex.index === robber}
		{@const glow = rolled !== null && tok === rolled && !ash}
		<g aria-hidden="true">
			{#if t === 'sea'}
				<polygon
					points={poly(hex.index, 1)}
					fill="none"
					stroke="var(--eh-sea-grid)"
					stroke-width="0.025"
					stroke-linejoin="round"
				/>
			{:else}
				{@const tile = t ? ART.get(`hex-${t}`) : null}
				{#if t && tile}
					<Sprite src={ART.src(`hex-${t}`)} art={tile} x={hex.x} y={hex.y} />
				{:else}
					<polygon
						points={poly(hex.index, 0.965)}
						fill={t ? TERRAIN_FILLS[t] : 'var(--eh-desert)'}
						stroke-linejoin="round"
					/>
					{#if t}
						<polygon points={poly(hex.index, 0.965)} fill="url(#eh-tex-{t})" />
					{/if}
					<polygon points={poly(hex.index, 0.965)} fill="url(#eh-sheen)" />
				{/if}
				{#if t === 'mist'}
					<text x={hex.x} y={hex.y + 0.16} class="mist">?</text>
				{/if}
				{#if ash}
					<polygon points={poly(hex.index, 0.965)} fill="var(--eh-robber)" opacity="0.22" />
				{/if}
				<polygon
					points={poly(hex.index, 0.965)}
					fill="none"
					stroke={glow ? 'var(--eh-glow)' : 'rgb(0 0 0 / 0.22)'}
					stroke-width={glow ? 0.09 : 0.03}
					stroke-linejoin="round"
				/>
				{#if glow && paying.includes(hex.index)}
					<polygon
						class="paying"
						points={poly(hex.index, 0.92)}
						fill="var(--eh-glow)"
						stroke="var(--eh-glow)"
						stroke-width="0.12"
						stroke-linejoin="round"
					/>
				{/if}
				{#if t === 'vein'}
					<!-- a glint: any resource its owner chooses (T4) -->
					<path
						d="M{hex.x} {hex.y - 0.78}l.07 .17.17 .07-.17 .07-.07 .17-.07-.17-.17-.07.17-.07z"
						fill="var(--eh-vein-glint)"
					/>
				{:else if t && YIELDS[t] !== null}
					<g
						transform="translate({hex.x - 0.16} {hex.y - 0.7}) scale(0.0135)"
						fill="none"
						stroke="white"
						stroke-width="2.2"
						stroke-linejoin="round"
						stroke-linecap="round"
						opacity="0.7"
					>
						<path d={RESOURCE_ICONS[YIELDS[t] as number]} />
					</g>
				{/if}
				{#if tok}
					{@const hot = tok === 6 || tok === 8}
					<circle cx={hex.x} cy={hex.y + 0.04} r="0.36" fill="rgb(0 0 0 / 0.28)" />
					<circle
						cx={hex.x}
						cy={hex.y}
						r="0.35"
						fill="var(--eh-token)"
						stroke={glow ? 'var(--eh-glow)' : ash ? 'var(--eh-robber)' : 'rgb(0 0 0 / 0.2)'}
						stroke-width={glow ? 0.08 : ash ? 0.07 : 0.02}
					/>
					<text x={hex.x} y={hex.y + 0.09} class="num" class:hot>{tok}</text>
					{#each Array(pips(tok)) as _, i (i)}
						<circle
							cx={hex.x + (i - (pips(tok) - 1) / 2) * 0.07}
							cy={hex.y + 0.22}
							r="0.024"
							fill={hot ? 'var(--eh-hot)' : 'var(--eh-token-ink)'}
						/>
					{/each}
				{/if}
				{#if ash}
					<!-- the robber stands on the tile, just in front of the token (in the middle of the desert) -->
					{@const figure = ART.get('robber')}
					{@const foot = hex.y + ROBBER_FOOT}
					{#if figure}
						<ellipse
							cx={hex.x}
							cy={foot}
							rx={0.21 * ROBBER_SCALE}
							ry={0.08 * ROBBER_SCALE}
							fill="rgb(0 0 0 / 0.5)"
						/>
						<Sprite src={ART.src('robber')} art={figure} x={hex.x} y={foot} scale={ROBBER_SCALE} />
					{:else}
						<g transform="translate({hex.x} {foot - 0.1}) scale(0.5)">
							<path
								d={ROBBER}
								fill="var(--eh-robber)"
								stroke="var(--eh-token)"
								stroke-width="0.05"
							/>
						</g>
					{/if}
				{/if}
			{/if}
		</g>
	{/each}

	<!-- roads -->
	<g aria-hidden="true">
		{#each roads as owner, s (s)}
			{#if owner !== null}
				{@const e = ends(s, 0.16)}
				{@const bar = ART.get('road')}
				<g style={seatSkin(owner)} class="road">
					{#if bar}
						<Sprite
							src={ART.src('road')}
							art={bar}
							x={(e.x1 + e.x2) / 2}
							y={(e.y1 + e.y2) / 2}
							rotate={(Math.atan2(e.y2 - e.y1, e.x2 - e.x1) * 180) / Math.PI}
							tint="var(--seat-{owner})"
						/>
					{:else}
						<line
							{...e}
							stroke="var(--piece-rim, rgb(0 0 0 / 0.45))"
							stroke-width="0.22"
							stroke-linecap="round"
						/>
						<line {...e} stroke="var(--seat-{owner})" stroke-width="0.15" stroke-linecap="round" />
					{/if}
				</g>
			{/if}
		{/each}
	</g>

	<!-- expansions' pieces under the buildings -->
	{@render under?.(geometry)}

	<!-- buildings -->
	<g aria-hidden="true">
		{#each buildings as b, c (c)}
			{#if b}
				{@const p = MAP.corners[c]}
				{@const id = b.city ? 'city' : 'settlement'}
				{@const piece = ART.get(id)}
				<g transform="translate({p.x} {p.y})" style={seatSkin(b.owner)} class="building">
					{#if piece}
						<!-- where it stands: a soft shadow, then the render in the seat's colour -->
						<ellipse cx="0" cy="0.06" rx="0.27" ry="0.12" fill="rgb(0 0 0 / 0.32)" />
						<Sprite
							src={ART.src(id)}
							art={piece}
							x={0}
							y={0}
							scale={b.city ? 1.15 : 1}
							tint="var(--seat-{b.owner})"
						/>
						<g
							transform="translate({b.city ? 0.08 : -0.03} -0.02) scale(0.013) translate(-6 -6)"
							fill="var(--on-seat-{b.owner})"
						>
							{#if prefs.seatShapes}{@html SHAPES[b.owner]}{/if}
						</g>
					{:else}
						<path
							d={b.city ? CITY : SETTLEMENT}
							transform="scale({b.city ? 1.15 : 1.25})"
							fill="var(--seat-{b.owner})"
							stroke="var(--piece-rim, var(--eh-token))"
							stroke-width="0.045"
							stroke-linejoin="round"
						/>
						<g
							transform="translate({b.city ? -0.14 : 0} 0.04) scale(0.015) translate(-6 -6)"
							fill="var(--on-seat-{b.owner})"
						>
							{#if prefs.seatShapes}{@html SHAPES[b.owner]}{/if}
						</g>
					{/if}
				</g>
			{/if}
		{/each}
	</g>

	<!-- expansions' pieces over the buildings (and their own staged pieces) -->
	{@render over?.(geometry)}

	<!-- a staged move, waiting for its confirm -->
	{#if ghost && !ghost.piece}
		<g class="ghost" style={seatSkin(ghost.seat)} aria-hidden="true">
			{#if ghost.side !== undefined}
				{@const e = ends(ghost.side, 0.16)}
				<line {...e} stroke="var(--eh-token)" stroke-width="0.24" stroke-linecap="round" />
				<line
					{...e}
					stroke="var(--seat-{ghost.seat})"
					stroke-width="0.15"
					stroke-linecap="round"
					stroke-dasharray="0.14 0.08"
				/>
			{/if}
			{#if ghost.corner !== undefined}
				{@const p = MAP.corners[ghost.corner]}
				<path
					d={ghost.city ? CITY : SETTLEMENT}
					transform="translate({p.x} {p.y}) scale({ghost.city ? 1.15 : 1.25})"
					fill="var(--seat-{ghost.seat})"
					stroke="var(--eh-token)"
					stroke-width="0.06"
					stroke-dasharray="0.06 0.04"
					stroke-linejoin="round"
				/>
			{/if}
			{#if ghost.hex !== undefined}
				{@const hex = MAP.hexes[ghost.hex]}
				{@const figure = ART.get('robber')}
				{@const foot = hex.y + ROBBER_FOOT}
				{#if figure}
					<ellipse
						cx={hex.x}
						cy={foot}
						rx={0.24 * ROBBER_SCALE}
						ry={0.1 * ROBBER_SCALE}
						fill="none"
						stroke="var(--eh-token)"
						stroke-width="0.04"
						stroke-dasharray="0.1 0.07"
					/>
					<Sprite
						src={ART.src('robber')}
						art={figure}
						x={hex.x}
						y={foot}
						scale={ROBBER_SCALE}
						opacity={0.6}
					/>
				{:else}
					<g transform="translate({hex.x} {hex.y - 0.52}) scale(0.46) translate(-0.2 0.16)">
						<path
							d={ROBBER}
							fill="var(--eh-robber)"
							stroke="var(--eh-token)"
							stroke-width="0.07"
							stroke-dasharray="0.1 0.07"
						/>
					</g>
				{/if}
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
		<circle cx={p.x} cy={p.y} r="0.2" class="picked" aria-hidden="true" />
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
