<!--
	The woods: the painted map (`board/PxTerrain.svelte`) and its glades (`board/Glade.svelte`), with
	the move in hand drawn over them (`board/Marks.svelte`) and the taps on top (`board/Taps.svelte`).
	Glades a tap can use are ringed in the accent; a planned move shows as an arrow. Positions come
	from the painted scene (`board/px.ts`), the pieces are pixel sprites (`art/briarwood/px`).
-->
<script lang="ts">
	import type { Move, PlotView, PublicView, Spot } from '#lib/engine/briarwood.js';
	import { nearest, SNAP_PX } from '#lib/games/board-hit.js';
	import { fitView, type KeepOut } from '#lib/games/fit.js';
	import Glade from './board/Glade.svelte';
	import PlanMarks from './board/Marks.svelte';
	import Pawn from './board/Pawn.svelte';
	import Taps from './board/Taps.svelte';
	import { BOARDS } from './data.js';
	import Duel from './board/Duel.svelte';
	import Pops from './board/Pops.svelte';
	import type { Pop } from './beats.js';
	import { MARGIN, extent, withBurrow } from './board/shape.js';
	import PxTerrain from './board/PxTerrain.svelte';
	import { PX_UNIT, pxBoard, pxMap } from './board/px.js';
	import { crispAt, setBoardPx } from '#lib/games/pixel.js';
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
		/** Glades where something was just placed or moved to, and where pieces were just lost. */
		fresh?: number[];
		hit?: number[];
		/** The latest moves, shown as arrows for a moment. */
		trail?: Move[];
		/** What just arrived, floating over its glade. */
		pops?: Pop[];
		/** The Corvids' own plots: only they see what a face-down one is. */
		plots?: PlotView[];
	}
	let {
		pub,
		sea,
		targets = new Set(),
		picked = null,
		marks = noMarks(),
		ontap,
		oninspect,
		facts,
		forests = new Set(),
		pawnGhost = null,
		onforest,
		fresh = [],
		hit = [],
		trail = [],
		pops = [],
		plots = []
	}: Props = $props();

	const fight = $derived(pub.battle);

	/** The Burrow's glade is drawn after the map's (Underworld's Duchy). */
	const hasBurrow = $derived(pub.glades.length > BOARDS[pub.board].glades.length);
	/** The painted scene (M16): the glades stand where it painted them. Derived from the map's id
	 * alone, so a move doesn't rebuild the board. */
	const boardId = $derived(pub.board);
	const scene = $derived(pxMap(boardId));
	const board = $derived.by(() => {
		const painted = pxBoard(BOARDS[boardId], scene);
		return hasBurrow ? withBurrow(painted) : painted;
	});
	/** Glades with a tunnel: where the Burrow comes up (UW10.2). */
	const tunnels = $derived(pub.glades.flatMap((g, i) => (g.tokens.includes('tunnel') ? [i] : [])));
	/** The glades (with the flags round them) and the forests: what must stay clear. */
	const view = $derived(
		sea
			? fitView(
					[
						...board.glades.map((g) => ({ x: g.x, y: g.y, r: MARGIN })),
						...board.forests.map((f) => ({ x: f.x, y: f.y, r: 44 }))
					],
					sea,
					sea.keep
				)
			: extent(board)
	);
	/** Screen pixels per board unit, from the room the board is fitted to. */
	const zoom = $derived(sea && view.w > 0 ? Math.min(sea.w / view.w, sea.h / view.h) : 1);
	/** Art pixels are drawn crisp once a screen pixel holds a whole one. */
	const crisp = $derived(crispAt(zoom * PX_UNIT));
	setBoardPx(() => ({ unit: PX_UNIT, crisp }));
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
	<PxTerrain map={scene} {view} {crisp} {board} closed={pub.closed} {tunnels} burrow={hasBurrow} />

	{#each board.glades as gl (gl.index)}
		{#if pub.battle?.glade === gl.index}
			<circle cx={gl.x} cy={gl.y} r={R + 20} fill="var(--danger)" aria-hidden="true" />
		{/if}
		<Glade
			{pub}
			{board}
			suitMark={!scene.transform.suits}
			index={gl.index}
			secret={plots.find((x) => x.glade === gl.index)?.plot ?? null}
		/>
		{#if targets.has(gl.index) || picked === gl.index}
			{@const first = picked === gl.index}
			<g aria-hidden="true" opacity={marks.glades.length || marks.forest !== null ? 0.5 : 1}>
				<circle
					cx={gl.x}
					cy={gl.y}
					r={R + 17}
					fill="none"
					stroke="white"
					stroke-width={first ? 20 : 12}
					stroke-dasharray={first ? undefined : '18 10'}
					class:spin={!first}
				/>
				<circle
					cx={gl.x}
					cy={gl.y}
					r={R + 17}
					fill="none"
					stroke="var(--accent)"
					stroke-width={first ? 13 : 7}
					stroke-dasharray={first ? undefined : '18 10'}
					class:spin={!first}
				/>
			</g>
		{/if}
	{/each}

	<!-- what others just did, for a moment -->
	<g aria-hidden="true">
		{#each trail as m, k (k)}
			{@const a = arrow(board, m)}
			<g class="trail">
				<line
					x1={a.s.x}
					y1={a.s.y}
					x2={a.e.x}
					y2={a.e.y}
					stroke="var(--bw-glade-ink)"
					stroke-width="9"
					stroke-linecap="round"
					stroke-dasharray="2 20"
				/>
				<path
					d="M0 0l-24 -15v30z"
					transform="translate({a.e.x} {a.e.y}) rotate({a.angle})"
					fill="var(--bw-glade-ink)"
				/>
			</g>
		{/each}
		{#each [...fresh.map( (i) => ({ i, lost: false }) ), ...hit.map( (i) => ({ i, lost: true }) )] as m (`${m.i}${m.lost}`)}
			{@const gl = board.glades[m.i]}
			<circle
				cx={gl.x}
				cy={gl.y}
				r={R + (m.lost ? 22 : 12)}
				fill="none"
				stroke={m.lost ? 'var(--danger)' : 'var(--bw-glade-ink)'}
				stroke-width="7"
				class="flash"
			/>
		{/each}
	</g>

	{#if fight}
		{@const g = board.glades[fight.glade]}
		<Duel x={g.x} y={g.y} attacker={fight.attacker} defender={fight.defender} />
	{/if}
	<Pops {board} {pops} />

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
	.count {
		font-size: 26px;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}
	.spin {
		animation: march 1.2s linear infinite;
	}
	.trail {
		opacity: 0.75;
	}
	.flash {
		animation: flash 1s ease-in-out 3 both;
	}
	@keyframes flash {
		0%,
		100% {
			stroke-opacity: 0.25;
		}
		50% {
			stroke-opacity: 1;
		}
	}
	@keyframes march {
		to {
			stroke-dashoffset: -28;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.spin,
		.flash {
			animation: none;
		}
	}
</style>
