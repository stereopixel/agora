<!--
	The shared board on its countryside: every tile and follower, the spaces the drawn tile may
	take with your draft on one, and the spots on the tile just placed. Thin lines part the tiles,
	and the newest tile wears its placer's colour. Drag to look around, pinch
	or roll to zoom; a tap that lands just beside a space or spot still finds it.
-->
<script lang="ts">
	import {
		pieceKey,
		type Follower as Placement,
		type Member,
		type Piece,
		type Placed
	} from '#lib/engine/marchwall.js';
	import { untrack } from 'svelte';
	import type { StageRoom } from '#lib/design/table/Stage.svelte';
	import Icon from '#lib/design/Icon.svelte';
	import { atPoint, nearest, SNAP_PX, type Target } from '../board-hit.js';
	import { followerKey, type Beat, type Earned } from './beats.js';
	import { boost, middle, toBoard, type Rect } from './camera.js';
	import { useCamera } from './camera.svelte.js';
	import { boardSpot } from './geometry.js';
	import { gestures } from './gestures.js';
	import { TILE, UP_OVER } from './px.js';
	import type { Choice } from './table.logic.js';
	import Floats from './Floats.svelte';
	import Follower from './Follower.svelte';
	import Highlight from './Highlight.svelte';
	import Spaces from './Spaces.svelte';
	import Spots from './Spots.svelte';
	import Surroundings from './Surroundings.svelte';
	import TileLayer from './TileLayer.svelte';

	interface Props {
		room: StageRoom;
		board: Placed[];
		followers: Placement[];
		/** Spaces the drawn tile may take, when it is yours to place; `closes` marks the ones where
		 * some turn of it would close a feature. */
		spaces: { x: number; y: number; closes: boolean }[];
		draft: { x: number; y: number; rot: number } | null;
		/** Layout of the drawn tile. */
		drawn: number | null;
		/** What the draft would pay you. */
		gain: number;
		placed: number | null;
		/** Who placed it: the tile wears their colour round it until the next is placed. */
		placer: number | null;
		/** A seat whose followers to pick out (their panel was tapped); the rest dim. */
		spotlit: number | null;
		/** The game is over: the board pulls back to show all of it for the final count. */
		ended: boolean;
		/** Your drafted tile while you choose its follower: spots and features lie on it. */
		ghost: Placed | null;
		/** The spots on the new tile, while you choose where to send a follower. */
		choices: Choice[];
		chosen: Piece | null;
		/** A feature to pick out. */
		lit: Member[] | null;
		beat: { beat: Beat; n: number } | null;
		me: number;
		onspace: (x: number, y: number) => void;
		onspot: (piece: Piece) => void;
		/** A right-click: whatever it lands on is chosen, then the turn's next step is taken. */
		onconfirm: () => void;
		/** What each follower earned at the end, while looking at the final map; else null. */
		tally: Map<string, Earned> | null;
		/** A follower tapped on the final map. */
		onfollower: (f: Placement) => void;
	}
	let p: Props = $props();

	const box = $derived({ w: p.room.w, h: p.room.h, top: p.room.top, bottom: p.room.bottom });
	const target = $derived(p.ghost);
	/** The board with the drafted tile last, which is where a preview's features count it. */
	const full = $derived(p.ghost ? [...p.board, p.ghost] : p.board);
	const camera = useCamera({
		box: () => box,
		board: () => p.board,
		spaces: () => p.spaces,
		close: () => target
	});
	/** Tiles are seen from the south: a tile's height covers the one before it, so draw north first. */
	const north = $derived([...p.board].sort((a, b) => a.y - b.y || a.x - b.x));
	const cam = $derived(camera.now);
	/** Load the 2x tile art once a tile is drawn wider than the 1x file (512 px) on the screen, so a
	 * 1x picture is never stretched. A tile keeps its 2x picture once loaded (`TileArt`). */
	const hd = $derived(cam.z * 100 * (globalThis.devicePixelRatio ?? 1) > 512);
	/** Overlap between tiles, about a screen pixel: stepped by halving zooms, so zooming doesn't
	 * touch every tile at every step. */
	const bleed = $derived(Math.min(2, 0.7 / 2 ** Math.floor(Math.log2(cam.z))));
	/** The follower dropping in this beat: the beat draws it (`Floats`), so the board waits for it. */
	const dropping = $derived(
		p.beat?.beat.kind === 'send' && p.beat.beat.stays
			? `${p.beat.beat.tile}:${pieceKey(p.beat.beat.piece)}`
			: null
	);
	$effect(() => {
		if (p.ended) camera.all();
	});
	const mid = $derived(middle(box));
	/** The camera as a CSS transform from board units to the screen, for every layer. */
	const transform = $derived(
		`translate(${mid[0] - cam.x * cam.z}px, ${mid[1] - cam.y * cam.z}px) scale(${cam.z})`
	);
	/** The board in view, with a margin (about 120 screen pixels) so a short pan finds its
	 * tiles already drawn. */
	const view = $derived.by(() => {
		const [x, y] = toBoard(cam, box, 0, 0);
		const m = 120 / cam.z;
		return { x: x - m, y: y - m, w: box.w / cam.z + 2 * m, h: box.h / cam.z + 2 * m };
	});
	/** While the camera glides, the view it left, so tiles leaving the screen stay drawn until
	 * the glide ends. */
	let left = $state.raw<Rect | null>(null);
	/** The camera moved a moment ago: the tile layer stays composited until it settles. */
	let moving = $state(false);
	let was: Rect | null = null;
	let settle: ReturnType<typeof setTimeout> | undefined;
	$effect(() => {
		const v = view;
		const glide = camera.glide;
		untrack(() => {
			if (glide && was) left = was;
			was = v;
			moving = true;
			clearTimeout(settle);
			settle = setTimeout(
				() => {
					moving = false;
					left = null;
				},
				glide ? 550 : 250
			);
		});
	});
	$effect(() => () => clearTimeout(settle));
	const crosses = (t: Placed, r: Rect) =>
		t.x * 100 + 100 + UP_OVER > r.x &&
		t.x * 100 - UP_OVER < r.x + r.w &&
		t.y * 100 + 100 + UP_OVER > r.y &&
		t.y * 100 - 50 < r.y + r.h;
	/** The tiles in view: only these ever ask for their 2x files. */
	const sharp = $derived(
		hd ? new Set(north.filter((t) => crosses(t, view)).map((t) => `${t.x},${t.y}`)) : null
	);
	/** The tiles to draw: those in view, or in the view a glide is leaving. */
	const shown = $derived(north.filter((t) => crosses(t, view) || (left && crosses(t, left))));
	const newest = $derived(
		p.placed !== null && p.board[p.placed] ? { tile: p.board[p.placed], seat: p.placer } : null
	);

	function secondary(sx: number, sy: number) {
		tap(sx, sy);
		p.onconfirm();
	}

	function tap(sx: number, sy: number) {
		const [x, y] = toBoard(cam, box, sx, sy);
		const targets: Target[] = [
			...(p.tally
				? p.followers.map((f) => {
						const [fx, fy] = boardSpot(p.board[f.tile], f.piece);
						return { distance: atPoint({ x: fx, y: fy }), hit: () => p.onfollower(f) };
					})
				: []),
			...(target
				? p.choices.map((c) => {
						const [cx, cy] = boardSpot(target, c.piece);
						return { distance: atPoint({ x: cx, y: cy }), hit: () => p.onspot(c.piece) };
					})
				: []),
			...p.spaces.map((s) => ({
				distance: (q: { x: number; y: number }) =>
					Math.hypot(
						Math.max(s.x * 100 - q.x, 0, q.x - s.x * 100 - 100),
						Math.max(s.y * 100 - q.y, 0, q.y - s.y * 100 - 100)
					),
				hit: () => p.onspace(s.x, s.y)
			}))
		];
		nearest({ x, y }, SNAP_PX / cam.z, targets)?.hit();
	}
</script>

<div
	class="countryside"
	role="application"
	aria-label="The board. Drag to look around; tap a glowing space or spot."
	{@attach gestures(() => ({ pan: camera.pan, zoom: camera.zoom, tap, secondary }))}
>
	{#if box.w > 0}
		<Surroundings {view} {transform} glide={camera.glide} {moving} />
		<TileLayer tiles={shown} {newest} {transform} glide={camera.glide} {moving} {bleed} {sharp} />
		<svg width={box.w} height={box.h} class="overlay">
			<g class="world" class:glide={camera.glide} style:transform>
				<!-- where effects anchor on each tile (`fx`): every tile, drawn or not -->
				{#each p.board as t (`${t.x},${t.y}`)}
					<rect
						x={t.x * 100}
						y={t.y * 100}
						width="100"
						height="100"
						fill="none"
						data-fx-cell="{t.x},{t.y}"
						data-tut="tile:{t.x},{t.y}"
						data-fx-art={TILE}
					/>
				{/each}
				{#if p.lit}
					<Highlight board={full} members={p.lit} />
				{/if}
				<Spaces
					spaces={p.spaces}
					draft={p.draft}
					drawn={p.drawn}
					gain={p.gain}
					grow={boost(cam.z, 2.5)}
					onpick={p.onspace}
				/>
				{#each p.followers as f (`${f.tile}:${pieceKey(f.piece)}`)}
					{@const key = `${f.tile}:${pieceKey(f.piece)}`}
					{@const at = boardSpot(p.board[f.tile], f.piece)}
					{@const dim = p.spotlit !== null && f.seat !== p.spotlit}
					{#if p.spotlit === f.seat}
						<circle
							cx={at[0]}
							cy={at[1]}
							r={16 * boost(cam.z)}
							class="spotlit"
							style="stroke: var(--seat-{f.seat})"
						/>
					{/if}
					{#if key !== dropping}
						<g class:dim>
							<Follower
								seat={f.seat}
								x={at[0]}
								y={at[1] + 4}
								lying={typeof f.piece === 'object' && 'meadow' in f.piece}
								scale={boost(cam.z)}
							/>
						</g>
					{/if}
				{/each}
				{#if p.tally}
					{#each p.followers as f (followerKey(f))}
						{@const earned = p.tally.get(followerKey(f))}
						{@const at = boardSpot(p.board[f.tile], f.piece)}
						{#if earned}
							<g class="chip" class:won={earned.won} pointer-events="none">
								<text
									x={at[0]}
									y={at[1] - 16 * boost(cam.z)}
									font-size={26 * boost(cam.z, 2.5)}
									style={earned.won ? `fill: var(--seat-${f.seat})` : ''}
								>
									{earned.won ? `+${earned.points}` : '0'}
								</text>
							</g>
						{/if}
					{/each}
				{/if}
				{#if target}
					<Spots
						tile={target}
						choices={p.choices}
						chosen={p.chosen}
						me={p.me}
						zoom={cam.z}
						onpick={p.onspot}
					/>
				{/if}
				{#if p.beat}
					{#key p.beat.n}
						<Floats board={p.board} followers={p.followers} beat={p.beat.beat} zoom={cam.z} />
					{/key}
				{/if}
			</g>
		</svg>
	{/if}
</div>

<div class="controls" style:bottom="{p.room.bottom + 8}px">
	<button aria-label="Zoom in" onclick={() => camera.zoom(mid[0], mid[1], 1.35, true)}>
		<Icon name="plus" size={22} />
	</button>
	<button aria-label="Zoom out" onclick={() => camera.zoom(mid[0], mid[1], 1 / 1.35, true)}>
		<Icon name="minus" size={22} />
	</button>
	<button aria-label="Show the whole board" onclick={camera.all}>
		<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
			<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />
		</svg>
	</button>
	<button aria-label="Show the newest tile" onclick={camera.last}>
		<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
			<circle cx="12" cy="12" r="4" />
			<path d="M12 3v3M12 18v3M3 12h3M18 12h3" />
		</svg>
	</button>
</div>

<style>
	.countryside {
		position: absolute;
		top: 0;
		right: 0;
		bottom: 0;
		left: 0;
		overflow: hidden;
		background: var(--mw-wild);
		cursor: grab;
		touch-action: none;
		user-select: none;
	}
	.countryside:active {
		cursor: grabbing;
	}
	.overlay {
		position: absolute;
		top: 0;
		left: 0;
	}
	.world {
		transform-origin: 0 0;
	}
	.glide {
		transition: transform 0.45s ease;
	}
	.chip text {
		fill: var(--ink-soft);
		font-weight: 800;
		text-anchor: middle;
		paint-order: stroke;
		stroke: var(--surface);
		stroke-width: 6px;
		stroke-linejoin: round;
	}
	.dim {
		opacity: 0.35;
	}
	.spotlit {
		fill: none;
		stroke-width: 3;
		vector-effect: non-scaling-stroke;
		filter: drop-shadow(0 0 2px black);
		animation: spotlit 1.2s ease-in-out infinite alternate;
		transform-box: fill-box;
		transform-origin: center;
		pointer-events: none;
	}
	@keyframes spotlit {
		from {
			transform: scale(0.85);
		}
		to {
			transform: scale(1.1);
		}
	}
	.controls {
		position: absolute;
		right: 8px;
		z-index: 11;
		display: flex;
		flex-direction: column;
		gap: 6px;
	}
	.controls button {
		display: grid;
		width: 44px;
		height: 44px;
		place-items: center;
		border-radius: 999px;
		border: 1px solid var(--line-strong);
		background: var(--surface);
		color: var(--ink);
		box-shadow: var(--shadow-float);
	}
	.controls svg {
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	@media (prefers-reduced-motion: reduce) {
		.glide {
			transition: none;
		}
		.spotlit {
			animation: none;
		}
	}
</style>
