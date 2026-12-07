<!--
	The shared board on its countryside: every tile and follower, the spaces the drawn tile may
	take with your draft on one, and the spots on the tile just placed. Drag to look around, pinch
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
	import type { StageRoom } from '#lib/design/table/Stage.svelte';
	import Icon from '#lib/design/Icon.svelte';
	import { atPoint, nearest, SNAP_PX, type Target } from '../board-hit.js';
	import { followerKey, type Beat, type Earned } from './beats.js';
	import { boost, middle, toBoard } from './camera.js';
	import { useCamera } from './camera.svelte.js';
	import { boardSpot } from './geometry.js';
	import { gestures } from './gestures.js';
	import type { Choice } from './table.logic.js';
	import Floats from './Floats.svelte';
	import Follower from './Follower.svelte';
	import Highlight from './Highlight.svelte';
	import Spaces from './Spaces.svelte';
	import Spots from './Spots.svelte';
	import Surroundings from './Surroundings.svelte';
	import TileArt from './TileArt.svelte';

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
	const north = $derived(
		p.board.map((t, i) => ({ t, i })).sort((a, b) => a.t.y - b.t.y || a.t.x - b.t.x)
	);
	const cam = $derived(camera.now);
	const mid = $derived(middle(box));
	const view = $derived.by(() => {
		const [x, y] = toBoard(cam, box, 0, 0);
		// a margin, so a glide never shows the edge of the drawing
		return { x: x - 600, y: y - 600, w: box.w / cam.z + 1200, h: box.h / cam.z + 1200 };
	});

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
		<svg width={box.w} height={box.h} class="block">
			<g
				class="world"
				class:glide={camera.glide}
				style="transform: translate({mid[0] - cam.x * cam.z}px, {mid[1] -
					cam.y * cam.z}px) scale({cam.z})"
			>
				<Surroundings {view} board={p.board} />
				{#each p.board as t (`${t.x},${t.y}`)}
					<rect x={t.x * 100 + 3} y={t.y * 100 + 5} width="100" height="100" class="shadow" />
				{/each}
				{#each north as { t, i } (`${t.x},${t.y}`)}
					<g transform="translate({t.x * 100} {t.y * 100})">
						<TileArt layout={t.tile} rot={t.rot} bleed={Math.min(2, 0.7 / cam.z)} />
						{#if p.placed === i}
							<rect x="1.5" y="1.5" width="97" height="97" class="newest" />
						{/if}
					</g>
				{/each}
				<!-- one thin line round every tile, so each can be told and counted -->
				<g class="seams" aria-hidden="true">
					{#each p.board as t (`${t.x},${t.y}`)}
						<rect x={t.x * 100} y={t.y * 100} width="100" height="100" />
					{/each}
				</g>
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
					{@const at = boardSpot(p.board[f.tile], f.piece)}
					<Follower
						seat={f.seat}
						x={at[0]}
						y={at[1] + 5}
						lying={typeof f.piece === 'object' && 'meadow' in f.piece}
						scale={boost(cam.z)}
					/>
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
	.world {
		transform-origin: 0 0;
	}
	.glide {
		transition: transform 0.45s ease;
	}
	.shadow {
		fill: var(--mw-edge);
		opacity: 0.45;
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
	.seams {
		opacity: 0.7;
		pointer-events: none;
	}
	.seams rect {
		fill: none;
		stroke: var(--mw-edge);
		stroke-width: 1.25px;
		vector-effect: non-scaling-stroke;
	}
	.newest {
		fill: none;
		stroke: var(--mw-legal);
		stroke-width: 3;
		pointer-events: none;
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
	}
</style>
