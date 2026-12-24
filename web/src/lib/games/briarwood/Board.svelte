<!--
	The woods: the painted map (`board/PaintedWoods.svelte`) and its glades (`board/Glade.svelte`), with
	the move in hand drawn over them (`board/Marks.svelte`) and the taps on top (`board/Taps.svelte`).
	Glades a tap can use are edged in thin marching dashes (`marks.ts`); a planned move shows as an arrow. Positions come
	from the layout (`board/px.ts`), and pieces are painted sprites (`art/briarwood/storybook`).
-->
<script lang="ts">
	import type { PlotView, PublicView, Spot } from '#lib/engine/briarwood.js';
	import { nearest, SNAP_PX } from '#lib/games/board-hit.js';
	import { fitView, type KeepOut, type View } from '#lib/games/fit.js';
	import Glade from './board/Glade.svelte';
	import PlanMarks from './board/Marks.svelte';
	import Pawn from './board/Pawn.svelte';
	import Taps from './board/Taps.svelte';
	import { BOARDS } from './data.js';
	import Duel from './board/Duel.svelte';
	import GladeMark from './board/GladeMark.svelte';
	import { markOf } from './marks.js';
	import { FOREST_R, MARGIN, extent, shapeBoard, withBurrow } from './board/shape.js';
	import PaintedWoods from './board/PaintedWoods.svelte';
	import { PX_UNIT } from './board/px.js';
	import { setBoardPx } from '#lib/games/pixel.js';
	import { R, arrow } from './board.logic.js';
	import { noMarks, type Marks } from './draft.js';

	interface Props {
		pub: PublicView;
		/** The box the woods fill (CSS pixels) and what floats over it. */
		sea?: {
			w: number;
			h: number;
			keep: KeepOut[];
			left?: number;
			top?: number;
			bottom?: number;
		};
		/** Optional pan/zoom camera transform applied to the fitted viewBox. */
		transformView?: (base: View) => View;
		/** Glades a tap can use now. */
		targets?: Set<number>;
		/** The glade picked first (a move's origin). */
		picked?: number | null;
		/** The move in hand, drawn before it is sent. */
		marks?: Marks;
		ontap?: (glade: number) => void;
		/** A tap on a glade that isn't a choice: look at it. */
		oninspect?: (glade: number) => void;
		/** What a mouse resting on a glade reads. */
		facts?: (glade: number) => string;
		/** Forests a tap can use now (the Vagabond's). */
		forests?: Set<number>;
		/** Where the pawn is planned to go. */
		pawnGhost?: Spot | null;
		onforest?: (forest: number) => void;
		/** The glade whose battle is on its sheet beside it (`BattleSheet.svelte`). */
		fought?: number | null;
		/** Where that glade is on the board, for the camera. */
		foughtAt?: { x: number; y: number } | null;
		/** You, whose pieces wear your picture. */
		me?: number | null;
		myAvatar?: string | null;
		myName?: string;
		/** The Corvids' own plots: only they see what a face-down one is. */
		plots?: PlotView[];
		/** Pixels at the stage's top left the piles sit in: no glade is laid there. */
		corner?: { w: number; h: number };
	}
	let {
		pub,
		sea,
		transformView,
		targets = new Set(),
		picked = null,
		marks = noMarks(),
		ontap,
		oninspect,
		facts,
		forests = new Set(),
		pawnGhost = null,
		onforest,
		fought = null,
		foughtAt = $bindable(null),
		me = null,
		myAvatar = null,
		myName = '',
		plots = [],
		corner = { w: 0, h: 0 }
	}: Props = $props();

	const fight = $derived(pub.battle);
	const can = $derived({ targets, from: picked, chosen: marks.glades });

	/** The Burrow's glade is drawn after the map's (Underworld's Duchy). */
	const hasBurrow = $derived(pub.glades.length > BOARDS[pub.board].glades.length);
	/** Quantize stage aspect ratio slightly so tiny scrollbar jitters don't re-scatter trees. */
	const stageShape = $derived(
		sea && sea.w > 0 && sea.h > 0
			? { w: Math.round(sea.w / 32) * 32 || 32, h: Math.round(sea.h / 32) * 32 || 32 }
			: null
	);
	const boardId = $derived(pub.board);
	const board = $derived.by(() => {
		const map = BOARDS[boardId];
		return shapeBoard(hasBurrow ? withBurrow(map) : map, stageShape, corner);
	});
	/** Glades with a tunnel: where the Burrow comes up (UW10.2). */
	const tunnels = $derived(pub.glades.flatMap((g, i) => (g.tokens.includes('tunnel') ? [i] : [])));
	/** The glades (with the flags round them) and the forests: what must stay clear. */
	const baseView = $derived(
		sea
			? fitView(
					[
						...board.glades.map((g) => ({ x: g.x, y: g.y, r: MARGIN })),
						...board.forests.map((f) => ({ x: f.x, y: f.y, r: FOREST_R }))
					],
					sea,
					sea.keep
				)
			: extent(board)
	);
	/** The places that can be picked, or are: they stay bright while the rest is veiled. */
	const places = $derived(
		targets.size || forests.size
			? [
					...board.glades
						.filter((g) => markOf(g.index, can))
						.map((g) => ({ x: g.x, y: g.y, r: R + 16 })),
					...board.forests
						.filter((f) => forests.has(f.index) || marks.forest === f.index)
						.map((f) => ({ x: f.x, y: f.y, r: FOREST_R + 4 }))
				]
			: []
	);
	const veil = $derived(
		`M-4000-4000h10000v10000h-10000z${places
			.map(
				(p) =>
					`M${p.x - p.r} ${p.y}a${p.r} ${p.r} 0 1 0 ${p.r * 2} 0a${p.r} ${p.r} 0 1 0 ${-p.r * 2} 0z`
			)
			.join('')}`
	);
	const foughtGlade = $derived(fought === null ? null : (board.glades[fought] ?? null));
	$effect(() => {
		foughtAt = foughtGlade && { x: foughtGlade.x, y: foughtGlade.y };
	});
	const view = $derived(transformView ? transformView(baseView) : baseView);
	setBoardPx(() => ({ unit: PX_UNIT }));
	let svg = $state<SVGSVGElement | undefined>();
	/** A tap beside a target: the nearest target within SNAP_PX of it. */
	function snap(e: MouseEvent): boolean {
		if (!ontap || !svg || !targets.size) return false;
		const m = svg.getScreenCTM();
		if (!m) return false;
		const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
		const t = nearest(
			{ x: p.x, y: p.y },
			SNAP_PX / m.a,
			[...targets].map((i) => ({
				distance: (q: { x: number; y: number }) =>
					Math.max(0, Math.hypot(board.glades[i].x - q.x, board.glades[i].y - q.y) - R),
				hit: () => ontap(i)
			}))
		);
		t?.hit();
		return !!t;
	}
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions, a11y_no_noninteractive_element_interactions -->
<svg
	bind:this={svg}
	viewBox="{view.x} {view.y} {view.w} {view.h}"
	class="size-full"
	role="group"
	aria-label="The woods"
	onclick={snap}
>
	<PaintedWoods {view} area={baseView} {board} closed={pub.closed} {tunnels} burrow={hasBurrow} />

	{#each board.glades as gl (gl.index)}
		{#if (fought ?? fight?.glade) === gl.index}
			<circle cx={gl.x} cy={gl.y} r={R + 4} class="fought" aria-hidden="true" />
		{/if}
		<Glade
			{pub}
			{board}
			suitMark={true}
			index={gl.index}
			secret={plots.find((x) => x.glade === gl.index)?.plot ?? null}
			{me}
			{myAvatar}
			{myName}
		/>
		<GladeMark mark={markOf(gl.index, can)} x={gl.x} y={gl.y} r={R + 12} />
	{/each}
	{#each board.forests as f (f.index)}
		{@const mark = marks.forest === f.index ? 'chosen' : forests.has(f.index) ? 'mark' : null}
		<circle cx={f.x} cy={f.y} r={FOREST_R} fill="none" data-forest={f.index} data-round />
		<GladeMark {mark} x={f.x} y={f.y} r={FOREST_R} />
	{/each}

	{#if fight && fought === null}
		{@const g = board.glades[fight.glade]}
		<Duel x={g.x} y={g.y} attacker={fight.attacker} defender={fight.defender} />
	{/if}

	<!-- a place is asked for: the rest of the woods steps back -->
	{#if places.length}
		<path class="veil" d={veil} fill-rule="evenodd" aria-hidden="true" pointer-events="none" />
	{/if}

	<PlanMarks {pub} {board} {marks} />
	{#each marks.moves as m, k (k)}
		{@const a = arrow(board, m)}
		<g aria-hidden="true" class="ghost">
			<line
				x1={a.s.x}
				y1={a.s.y}
				x2={a.e.x}
				y2={a.e.y}
				stroke="var(--accent)"
				stroke-width="10"
				stroke-linecap="round"
			/>
			<path
				d="M0 0l-26 -16v32z"
				transform="translate({a.e.x} {a.e.y}) rotate({a.angle})"
				fill="var(--accent)"
			/>
			<circle
				cx={a.mid.x}
				cy={a.mid.y}
				r="18"
				fill="var(--accent)"
				stroke="white"
				stroke-width="3"
			/>
			<text x={a.mid.x} y={a.mid.y + 7} text-anchor="middle" class="count" fill="var(--accent-ink)">
				{m.count}
			</text>
		</g>
	{/each}

	{#if pub.vagabond?.place}<Pawn {pub} {board} at={pub.vagabond.place} />{/if}
	{#if pawnGhost}<Pawn {pub} {board} at={pawnGhost} planned />{/if}

	<Taps
		{pub}
		{board}
		{targets}
		{picked}
		chosen={marks.glades}
		{forests}
		{ontap}
		{onforest}
		{snap}
		{oninspect}
		{facts}
	/>
</svg>

<style>
	.fought {
		fill: none;
		stroke: var(--danger);
		stroke-width: 12;
	}
	.veil {
		fill: var(--bw-veil);
	}
	.count {
		font-size: 26px;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}
</style>
