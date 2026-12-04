<!--
	The town as a printed board: six blocks of numbered lots on a regular street grid, the harbour
	along the bottom. Lots in a block touch, like plots on a town plan. An owned lot carries its
	owner's marker (seat colour and shape); a built lot is filled by its shop tile; each business
	of two or more shops is outlined, and a complete one is sealed.

	Everything sits where `map.rs` puts it (its rows of blocks, each row centred, a street apart);
	where a row is narrower than the town, the space beside it is a paved square. On narrow screens the town is transposed (mirrored on its diagonal), so lot 1
	stays top-left, every lot stays a comfortable tap, and the harbour is left out.
-->
<script lang="ts" module>
	import { MAP as M } from '#lib/engine/quayside.js';

	/** Pavement around a block's lots. */
	const PAD = 0.16;
	/** The street between two slabs (the map puts blocks `STREET` = 1 apart, kerb to kerb). */
	const street = 1 - 2 * PAD;
	/** The margins round the blocks and the harbour strip, in lot widths. */
	const margins = (portrait: boolean) => ({
		mx: portrait ? 0.3 : 0.42,
		my: portrait ? 0.14 : 0.3,
		harbour: portrait ? 0 : 1.05
	});

	/**
	 * The board's size in lot widths, as drawn: landscape, or upright (transposed, no harbour).
	 * A table compares the two in its box to draw the lots as big as they go.
	 */
	export function boardSize(portrait: boolean): { width: number; height: number } {
		const { mx, my, harbour } = margins(portrait);
		const long = 2 * mx + 2 * PAD + M.width;
		const blocksBottom = my + 2 * PAD + M.height;
		const short = harbour ? blocksBottom + street * 0.7 + harbour : blocksBottom + my;
		return portrait ? { width: short, height: long } : { width: long, height: short };
	}
</script>

<script lang="ts">
	import { prefs } from '#lib/prefs.svelte.js';
	import { MAP, TRADES, type Business, type LotState } from '#lib/engine/quayside.js';
	import { SHAPES } from '#lib/design/SeatMark.svelte';
	import { LANDMARKS, TRADE_ICONS } from './art.js';
	import Piece from './Piece.svelte';
	import PlazaScene from './PlazaScene.svelte';
	import { BOATS, GARDEN_SCALE, gardenMap, openBelow } from './scenery.js';
	import { nearest, SNAP_PX, unitsPerPixel, type Target } from '../board-hit.js';
	import { fitView, type KeepOut } from '../fit.js';
	import { rimOf, towardQuay, type Interval } from './scenery.js';
	import Surroundings from './Surroundings.svelte';

	interface Props {
		lots: LotState[];
		businesses?: Business[];
		/** Lots to call out (deeds to choose, lots you can build on). */
		marked?: number[];
		/** Lots picked (an accent ring). */
		picked?: number[];
		/** Shops planned but not sent (lot → trade): drawn as see-through ghosts. */
		planned?: Map<number, number>;
		/** Lots that just changed (a brief pulse). */
		fresh?: number[];
		/** Which lots respond to taps; none if omitted. */
		tappable?: (lot: number) => boolean;
		onlot?: (lot: number) => void;
		/** Screen-reader text for a lot. */
		describe: (lot: number) => string;
		/** Turned upright (narrow screens). */
		portrait?: boolean;
		/** Fill a box of this size, the town running on around the blocks, clear of what floats. */
		sea?: { w: number; h: number; keep: KeepOut[] } | null;
		/** Seat n's own skin (`--piece-rim`), as an inline style. */
		seatSkin?: (seat: number) => string;
		class?: string;
	}
	let {
		lots,
		businesses = [],
		marked = [],
		picked = [],
		planned = new Map(),
		fresh = [],
		tappable = () => false,
		onlot,
		describe,
		portrait = false,
		sea = null,
		seatSkin = () => '',
		class: klass = ''
	}: Props = $props();

	/** What each garden cell of each block holds: a fixed choice per cell (`scenery.ts`). */
	const gardenAt = gardenMap(MAP.quarters);

	/** Each row of blocks, in map units: its band, its blocks left to right, and the open squares
	 * beside it when it is narrower than the town. */
	const rowsInMap = MAP.rows.map((row) => {
		const qs = row.map((i) => MAP.quarters[i]);
		const top = Math.min(...qs.map((q) => q.y));
		const bottom = Math.max(...qs.map((q) => q.y + q.h));
		const left = Math.min(...qs.map((q) => q.x));
		const right = Math.max(...qs.map((q) => q.x + q.w));
		const gap = 2 * PAD + street;
		const squares = [
			{ x: 0, w: left - gap },
			{ x: right + gap, w: MAP.width - right - gap }
		].filter((s) => s.w >= 1);
		return { top, bottom, left, right, row, squares };
	});

	const geo = $derived.by(() => {
		const { mx, my, harbour } = margins(portrait);
		/** Map units → board units. */
		const X = (x: number) => mx + PAD + x;
		const Y = (y: number) => my + PAD + y;
		const slabs = MAP.quarters.map((q) => ({
			x: X(q.x) - PAD,
			y: Y(q.y) - PAD,
			w: q.w + 2 * PAD,
			h: q.h + 2 * PAD
		}));
		const squares = rowsInMap.flatMap((r) =>
			r.squares.map((s) => ({
				x: X(s.x) - PAD,
				y: Y(r.top) - PAD,
				w: s.w + 2 * PAD,
				h: r.bottom - r.top + 2 * PAD
			}))
		);
		const width = 2 * mx + 2 * PAD + MAP.width;
		const blocksBottom = Y(MAP.height) + PAD;
		const quay = blocksBottom + street * 0.7;
		const height = harbour ? quay + harbour : blocksBottom + my;
		/** Map cell (x, y) → its top-left in board units. */
		const at = (_q: number, x: number, y: number) => ({ x: X(x), y: Y(y) });
		return { mx, my, harbour, slabs, squares, width, height, quay, at, X, Y };
	});

	/** A rectangle in board units → the drawing (transposed when upright). */
	function box(x: number, y: number, w: number, h: number) {
		return portrait ? { x: y, y: x, w: h, h: w } : { x, y, w, h };
	}
	function pt(x: number, y: number) {
		return portrait ? { x: y, y: x } : { x, y };
	}

	const frame = $derived(box(0, 0, geo.width, geo.height));

	/** Square corners where the town runs on past its frame. */
	const round = $derived(sea ? 0 : 0.3);
	/** The town's blocks along each axis, for the street grid to run on from. */
	const town = $derived({
		cols: MAP.rows[0].map((i): Interval => {
			const q = geo.slabs[i];
			return [q.x, q.x + q.w];
		}),
		rows: rowsInMap.map((r): Interval => [geo.Y(r.top) - PAD, geo.Y(r.bottom) + PAD])
	});

	/** What of the box is on show: the town alone, or fitted into its water. */
	const view = $derived.by(() => {
		if (!sea) return { x: 0, y: 0, w: frame.w, h: frame.h };
		const fitted = fitView(rimOf(frame.w, frame.h), sea, sea.keep);
		return geo.harbour ? towardQuay(fitted, frame.h, sea.h, sea.keep) : fitted;
	});

	/** Each lot's top-left in board units. */
	const lotAt = $derived(MAP.lots.map((l) => geo.at(l.quarter, l.x, l.y)));

	/** How high the lots stand above the pavement, in lot widths (less than the block's `PAD`). */
	const RAISE = 0.14;
	/** Lots with nothing beyond them toward the bottom of the screen: only they show a side, so
	 * neighbours read as one platform. */
	const sideOpen = $derived(openBelow(MAP.lots, portrait));

	/** Lot index by quarter and map cell, for outlining businesses. */
	const cellIndex = new Map(MAP.lots.map((l) => [`${l.quarter}:${l.x}:${l.y}`, l.index]));

	/** One outline per business of two or more shops: every side not shared within it. */
	const outlines = $derived(
		businesses
			.filter((b) => b.lots.length > 1)
			.map((b) => {
				const inside = new Set(b.lots);
				const segs: string[] = [];
				for (const i of b.lots) {
					const l = MAP.lots[i];
					const o = lotAt[i];
					const sides: [number, number, number, number, number, number][] = [
						[0, -1, 0, 0, 1, 0],
						[1, 0, 1, 0, 1, 1],
						[0, 1, 0, 1, 1, 1],
						[-1, 0, 0, 0, 0, 1]
					];
					for (const [dx, dy, x1, y1, x2, y2] of sides) {
						const n = cellIndex.get(`${l.quarter}:${l.x + dx}:${l.y + dy}`);
						if (n !== undefined && inside.has(n)) continue;
						const a = pt(o.x + x1, o.y + y1);
						const z = pt(o.x + x2, o.y + y2);
						segs.push(`M${a.x} ${a.y}L${z.x} ${z.y}`);
					}
				}
				return { key: b.lots[0], d: segs.join(''), trade: b.trade };
			})
	);
	const complete = $derived(
		businesses.filter((b) => b.lots.length >= TRADES[b.trade].full).map((b) => Math.min(...b.lots))
	);

	const markedSet = $derived(new Set(marked));
	const pickedSet = $derived(new Set(picked));
	const freshSet = $derived(new Set(fresh));
	/** `fresh` is in landing order: each lot's wait before it pulses, so a build opens one by one. */
	const FRESH_STEP = 70;
	const FRESH_MAX = 560;
	const freshDelay = (lot: number) =>
		`${Math.min(FRESH_MAX, Math.max(0, fresh.indexOf(lot)) * FRESH_STEP)}ms`;

	/**
	 * A tap that misses every live lot by a little (a street, a gap between blocks) goes to the
	 * nearest one within `SNAP_PX` screen pixels, so a small board never makes a lot hard to hit.
	 * Lots stay buttons of their own for keyboards and screen readers; this only helps fingers.
	 */
	let svgEl = $state<SVGSVGElement>();
	function snap(e: MouseEvent) {
		if ((e.target as Element | null)?.closest('.lot.live') || !svgEl || !onlot) return;
		const ctm = svgEl.getScreenCTM();
		if (!ctm) return;
		const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
		const targets: Target[] = MAP.lots.flatMap((lot) => {
			if (!tappable(lot.index)) return [];
			const o = lotAt[lot.index];
			const r = box(o.x, o.y, 1, 1);
			return [
				{
					// 0 inside the lot's square, else the gap to its edge
					distance: (q) =>
						Math.hypot(
							Math.max(r.x - q.x, 0, q.x - (r.x + r.w)),
							Math.max(r.y - q.y, 0, q.y - (r.y + r.h))
						),
					hit: () => onlot(lot.index)
				}
			];
		});
		nearest(p, SNAP_PX * unitsPerPixel(ctm), targets)?.hit();
	}

	function key(e: KeyboardEvent, lot: number) {
		if (e.key === 'Enter' || e.key === ' ') {
			e.preventDefault();
			onlot?.(lot);
		}
	}

	/** A seat's marker: a disc in its colour with its shape on top. */
	const SHAPE_SCALE = 1.2;
</script>

{#snippet marker(seat: number, cx: number, cy: number, r: number, rim: string)}
	{@const s = r * SHAPE_SCALE}
	<g style={seatSkin(seat)}>
		<circle
			{cx}
			{cy}
			{r}
			fill="var(--seat-{seat % 8})"
			stroke="var(--piece-rim, {rim})"
			stroke-width={r * 0.22}
		/>
		<g
			transform="translate({cx - s / 2} {cy - s / 2}) scale({s / 12})"
			fill="var(--on-seat-{seat % 8})"
		>
			{#if prefs.seatShapes}{@html SHAPES[seat % 8]}{/if}
		</g>
	</g>
{/snippet}

{#snippet face(index: number, s: LotState, ghost = false)}
	{@const o = lotAt[index]}
	{@const r = box(o.x, o.y, 1, 1)}
	{@const c = { x: r.x + 0.5, y: r.y + 0.5 }}
	{@const fill = s.shop !== null ? `var(--trade-${s.shop})` : 'var(--qs-lot)'}
	<!-- a block's lots stand together on one raised platform: a side only where no lot is beyond
	     (below, as drawn), the shadow is one layer under all lots -->
	{#if sideOpen[index]}
		<rect x={r.x} y={r.y + 1} width="1" height={RAISE} {fill} fill-opacity={ghost ? 0.55 : 1} />
		<rect x={r.x} y={r.y + 1} width="1" height={RAISE} fill="rgb(0 0 0 / 0.36)" />
	{/if}
	<rect
		class="face"
		x={r.x}
		y={r.y}
		width="1"
		height="1"
		{fill}
		fill-opacity={ghost ? 0.55 : 1}
		stroke="var(--qs-lot-edge)"
		stroke-width="0.03"
	/>
	{#if ghost}
		<rect
			x={r.x + 0.05}
			y={r.y + 0.05}
			width="0.9"
			height="0.9"
			rx="0.06"
			fill="none"
			stroke="var(--qs-ink)"
			stroke-width="0.05"
			stroke-dasharray="0.12 0.08"
		/>
	{/if}
	{#if s.shop !== null}
		<g
			transform="translate({c.x - 0.3} {c.y - 0.3}) scale({0.6 / 24})"
			fill="none"
			stroke="white"
			stroke-width="1.9"
			stroke-linecap="round"
			stroke-linejoin="round"
		>
			<path d={TRADE_ICONS[s.shop]} />
		</g>
		<text class="lot-num" x={r.x + 0.07} y={r.y + 0.22} font-size="0.19" fill="white">
			{index + 1}
		</text>
		{#if s.owner !== null}
			{@render marker(s.owner, r.x + 0.8, r.y + 0.8, 0.14, 'white')}
		{/if}
	{:else if s.owner !== null}
		<text class="lot-num" x={r.x + 0.07} y={r.y + 0.22} font-size="0.19" fill="var(--qs-ink-soft)">
			{index + 1}
		</text>
		{@render marker(s.owner, c.x + 0.04, c.y + 0.06, 0.27, 'var(--qs-lot)')}
	{:else}
		<text
			class="lot-num"
			x={c.x}
			y={c.y + 0.13}
			font-size="0.36"
			text-anchor="middle"
			fill="var(--qs-ink-soft)"
		>
			{index + 1}
		</text>
	{/if}
	{#if markedSet.has(index) && !pickedSet.has(index)}
		<rect
			x={r.x + 0.08}
			y={r.y + 0.08}
			width="0.84"
			height="0.84"
			rx="0.08"
			fill="none"
			stroke="var(--accent)"
			stroke-width="0.06"
			stroke-dasharray="0.13 0.08"
		/>
	{/if}
	{#if pickedSet.has(index)}
		<rect
			x={r.x + 0.06}
			y={r.y + 0.06}
			width="0.88"
			height="0.88"
			rx="0.08"
			fill="var(--accent)"
			fill-opacity="0.14"
			stroke="var(--accent)"
			stroke-width="0.1"
		/>
	{/if}
	<rect
		class="focus"
		x={r.x + 0.05}
		y={r.y + 0.05}
		width="0.9"
		height="0.9"
		rx="0.08"
		fill="none"
		stroke="var(--accent)"
		stroke-width="0.08"
	/>
{/snippet}

<!-- Every lot is its own button; the click here only catches near misses. -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<svg
	bind:this={svgEl}
	onclick={snap}
	viewBox="{view.x} {view.y} {view.w} {view.h}"
	preserveAspectRatio={portrait || sea ? 'xMidYMid meet' : 'xMinYMid meet'}
	class="board block {klass}"
	role="group"
	aria-label="The town: {MAP.lots.length} lots in {MAP.quarters.length} blocks"
>
	<defs>
		<clipPath id="qs-frame">
			<rect x={frame.x} y={frame.y} width={frame.w} height={frame.h} rx={round} />
		</clipPath>
	</defs>

	{#if sea}
		<Surroundings
			{town}
			{view}
			{frame}
			quay={geo.harbour ? geo.quay : null}
			gap={street}
			{portrait}
		/>
	{/if}

	<!-- streets (fitted, `Surroundings` has already paved the whole view) -->
	{#if !sea}
		<rect
			x={frame.x}
			y={frame.y}
			width={frame.w}
			height={frame.h}
			rx={round}
			fill="var(--qs-street)"
		/>
	{/if}
	<!-- the harbour -->
	{#if geo.harbour}
		{@const w = box(0, geo.quay, geo.width, geo.height - geo.quay)}
		<g clip-path="url(#qs-frame)">
			<!-- fitted, `Surroundings` has already laid the water right across -->
			{#if !sea}
				<rect x={w.x} y={w.y} width={w.w} height={w.h} fill="var(--qs-water)" />
				<rect x={w.x} y={w.y} width={w.w} height="0.09" fill="var(--qs-kerb)" />
			{/if}
			{#each [0.07, 0.24, 0.45, 0.66, 0.9].map((f) => f * geo.width) as x, i (x)}
				<path
					d="M{x} {geo.quay + 0.45 + (i % 2) * 0.28}q.25 -.14 .5 0t.5 0"
					fill="none"
					stroke="var(--qs-water-2)"
					stroke-width="0.04"
					stroke-linecap="round"
				/>
			{/each}
			{#each BOATS as { f, k, flip } (f)}
				<Piece kind="boat" x={f * geo.width} y={geo.quay + 0.66} scale={k} {flip} />
			{/each}
		</g>
	{/if}

	<!-- open squares beside a short row -->
	{#each geo.squares as sq, i (i)}
		{@const b = box(sq.x, sq.y, sq.w, sq.h)}
		<rect
			x={b.x}
			y={b.y}
			width={b.w}
			height={b.h}
			rx="0.1"
			fill="var(--qs-plaza)"
			stroke="var(--qs-kerb)"
			stroke-width="0.05"
		/>
		<PlazaScene index={i} x={b.x} y={b.y} w={b.w} h={b.h} />
	{/each}

	<!-- blocks -->
	{#each geo.slabs as q, qi (qi)}
		{@const b = box(q.x, q.y, q.w, q.h)}
		<rect
			x={b.x}
			y={b.y}
			width={b.w}
			height={b.h}
			rx="0.1"
			fill="var(--qs-pavement)"
			stroke="var(--qs-kerb)"
			stroke-width="0.05"
		/>
		{#each MAP.quarters[qi].features as [fx, fy, kind] (`${fx},${fy}`)}
			{@const o = geo.at(qi, fx, fy)}
			{@const r = box(o.x + 0.06, o.y + 0.06, 0.88, 0.88)}
			{@const c = { x: r.x + 0.44, y: r.y + 0.44 }}
			{#if kind && LANDMARKS[kind]}
				<rect
					x={r.x}
					y={r.y}
					width={r.w}
					height={r.h}
					rx="0.12"
					fill="var(--qs-plaza)"
					stroke="var(--qs-kerb)"
					stroke-width="0.02"
				/>
				<g
					transform="translate({c.x - 0.32} {c.y - 0.32}) scale({0.64 / 24})"
					fill="none"
					stroke="var(--qs-ink-soft)"
					stroke-width="1.6"
					stroke-linecap="round"
					stroke-linejoin="round"
				>
					<path d={LANDMARKS[kind]} />
				</g>
			{:else}
				<rect x={r.x} y={r.y} width={r.w} height={r.h} rx="0.12" fill="var(--qs-garden)" />
				{@const gk = gardenAt.get(`${qi},${fx},${fy}`) ?? 'tree'}
				<Piece kind={gk} x={c.x} y={c.y + 0.18} scale={GARDEN_SCALE[gk]} />
			{/if}
		{/each}
	{/each}

	<!-- the platform's shadow, one layer so it doesn't double where lots touch -->
	<g opacity="0.26" aria-hidden="true">
		{#each MAP.lots as lot (lot.index)}
			{@const r = box(lotAt[lot.index].x, lotAt[lot.index].y, 1, 1)}
			<rect x={r.x + 0.07} y={r.y + 0.04 + RAISE} width="1" height="1" rx="0.03" fill="black" />
		{/each}
	</g>

	<!-- lots -->
	{#each MAP.lots as lot (lot.index)}
		{@const built = lots[lot.index] ?? { owner: null, shop: null }}
		{@const ghost = built.shop === null && planned.has(lot.index)}
		{@const s = ghost ? { ...built, shop: planned.get(lot.index) ?? null } : built}
		{#if tappable(lot.index)}
			<g
				class="lot live"
				class:fresh={freshSet.has(lot.index)}
				style:--fd={freshDelay(lot.index)}
				data-lot={lot.index}
				role="button"
				tabindex="0"
				aria-label={describe(lot.index)}
				aria-pressed={pickedSet.has(lot.index)}
				data-marked={markedSet.has(lot.index) || undefined}
				onclick={() => onlot?.(lot.index)}
				onkeydown={(e) => key(e, lot.index)}
			>
				{@render face(lot.index, s, ghost)}
			</g>
		{:else}
			<g
				class="lot"
				class:fresh={freshSet.has(lot.index)}
				style:--fd={freshDelay(lot.index)}
				data-lot={lot.index}
				role="img"
				aria-label={describe(lot.index)}
			>
				{@render face(lot.index, s, ghost)}
			</g>
		{/if}
	{/each}

	<!-- businesses -->
	<g class="pointer-events-none" aria-hidden="true">
		{#each outlines as o (o.key)}
			<path d={o.d} fill="none" stroke="var(--qs-ink)" stroke-width="0.07" stroke-linecap="round" />
		{/each}
		{#each complete as first (first)}
			{@const o = lotAt[first]}
			{@const r = box(o.x, o.y, 1, 1)}
			<circle
				cx={r.x + 0.82}
				cy={r.y + 0.18}
				r="0.13"
				fill="var(--qs-lot)"
				stroke="var(--qs-ink)"
				stroke-width="0.03"
			/>
			<path
				d="M{r.x + 0.76} {r.y + 0.18}l.045 .05l.09 -.1"
				fill="none"
				stroke="var(--qs-ink)"
				stroke-width="0.035"
				stroke-linecap="round"
				stroke-linejoin="round"
			/>
		{/each}
	</g>
</svg>

<style>
	.board {
		font-family: inherit;
		user-select: none;
	}
	.lot-num {
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}
	.lot {
		outline: none;
	}
	.lot.live {
		cursor: pointer;
	}
	.lot .focus {
		opacity: 0;
	}
	.lot.live:focus-visible .focus {
		opacity: 1;
	}
	@media (hover: hover) {
		.lot.live:hover .face {
			filter: brightness(0.93);
		}
	}
	/* a new shop or owner lands: a small drop and a glow, one lot after another */
	.lot.fresh .face {
		transform-box: fill-box;
		transform-origin: center;
		animation: fresh 1.2s ease-out var(--fd, 0ms) backwards;
	}
	@keyframes fresh {
		0% {
			filter: brightness(1.25);
			transform: scale(1.18);
		}
		25% {
			transform: scale(0.96);
		}
		40% {
			transform: scale(1);
		}
		100% {
			filter: none;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.lot.fresh .face {
			animation: none;
		}
	}
</style>
