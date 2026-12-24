<!--
	The map on its countryside: every tile and follower, the spaces the drawn tile may take with
	your draft on one, the spots on it, and the feature being scored or asked about. It grows all
	game (`data-grows`), so it pans and zooms on every screen: drag, pinch or roll. A tap lays or
	turns your tile, picks a spot, or asks about what is already built.
-->
<script lang="ts">
	import {
		samePiece,
		type Feature,
		type Follower as Placement,
		type Member,
		type Piece,
		type Placed
	} from '#lib/engine/marchwall.js';
	import { untrack } from 'svelte';
	import type { StageRoom } from '#lib/design/table/Stage.svelte';
	import Icon from '#lib/design/Icon.svelte';
	import { seatVar } from '#lib/design/table/seats.js';
	import { nearest, SNAP_PX } from '../board-hit.js';
	import { boost, middle, toBoard, toScreen, type Rect } from './camera.js';
	import Counting from './Counting.svelte';
	import { useCamera } from './camera.svelte.js';
	import FeatureNote from './FeatureNote.svelte';
	import { featureAt, hasMember, middleOf } from './features.js';
	import Follower from './Follower.svelte';
	import { boardSpot, jobOf } from './geometry.js';
	import { gestures } from './gestures.js';
	import Highlight from './Highlight.svelte';
	import type { Marks } from './marks.js';
	import { UP_OVER } from './px.js';
	import Scoring from './Scoring.svelte';
	import Spaces from './Spaces.svelte';
	import Spots from './Spots.svelte';
	import type { Scene } from './story.js';
	import Surroundings from './Surroundings.svelte';
	import type { Choice } from './table.logic.js';
	import TileLayer from './TileLayer.svelte';
	import { followerKey, KEY } from './told.js';

	interface Props {
		room: StageRoom;
		board: Placed[];
		features: Feature[];
		followers: Placement[];
		/** Everyone standing or about to, for where followers walk to and from. */
		stands: Placement[];
		held: ReadonlyMap<string, unknown>;
		landed: readonly string[];
		/** What the story is showing on the map. */
		scene: Scene | null;
		pace: number;
		/** The space you laid the tile on. */
		draft: { x: number; y: number; rot: number } | null;
		spaces: { x: number; y: number; closes: boolean }[];
		rotAt: (x: number, y: number) => number | null;
		/** Layout of the tile in your hand. */
		drawn: number | null;
		marks: Marks;
		choices: readonly Choice[];
		chosen: Piece | null;
		/** Who laid the newest tile: it wears their colour until the next. */
		placer: number | null;
		/** A player whose followers to pick out; the rest dim. */
		spotlit: number | null;
		/** The feature asked about. */
		asked: Feature | null;
		/** What each follower earned, on the finished map (`followerKey`). */
		earned: Map<string, number> | null;
		me: number;
		avatar: string | null;
		who: (seat: number) => string;
		onspace: (x: number, y: number) => void;
		onspot: (piece: Piece) => void;
		onask: (f: Feature | null) => void;
	}
	let p: Props = $props();

	const box = $derived({ w: p.room.w, h: p.room.h, top: p.room.top, bottom: p.room.bottom });
	/** Your tile as it would lie. */
	const mine = $derived<Placed | null>(
		p.draft && p.drawn !== null ? { ...p.draft, tile: p.drawn } : null
	);
	/** The map with your tile last, which is where a preview's features count it. */
	const full = $derived(mine ? [...p.board, mine] : p.board);
	const scoring = $derived(p.scene?.kind === 'score' ? p.scene : null);
	const counting = $derived(p.scene?.kind === 'count' ? p.scene : null);
	const cellsOf = (members: readonly Member[]) => members.flatMap((m) => p.board[m.tile] ?? []);
	const focus = $derived(
		scoring ? cellsOf(scoring.members) : p.asked ? cellsOf(p.asked.members) : null
	);
	const countCells = $derived(
		counting && [...counting.features, ...counting.pays.map((x) => x.members)].flatMap(cellsOf)
	);
	const camera = useCamera({
		box: () => box,
		board: () => p.board,
		spaces: () => p.spaces,
		close: () => p.draft,
		focus: () => focus,
		count: () => countCells,
		over: () => counting !== null || p.earned !== null
	});
	const cam = $derived(camera.now);

	/** A spot pointed at: its feature lights up before it is picked. */
	let pointed = $state.raw<Piece | null>(null);
	const lit = $derived.by(() => {
		const piece = pointed ?? p.chosen;
		const c = piece && p.choices.find((x) => samePiece(x.piece, piece));
		return c?.feature.members ?? p.asked?.members ?? null;
	});

	/** Tiles are seen from the south: one's height covers the tile before it, so draw north first. */
	const north = $derived(
		p.board.filter((_, i) => !p.held.has(KEY.tile(i))).sort((a, b) => a.y - b.y || a.x - b.x)
	);
	const last = $derived(p.board.length - 1);
	const newest = $derived(
		last > 0 && !p.held.has(KEY.tile(last)) ? { tile: p.board[last], seat: p.placer } : null
	);
	const landing = $derived.by(() => {
		const k = p.landed.find((x) => x.startsWith('tile:'));
		const t = k ? p.board[Number(k.slice(5))] : null;
		return t ? `${t.x},${t.y}` : null;
	});

	/** Load the 2x tile art once a tile is drawn wider than the 1x file (512 px) on the screen. */
	const hd = $derived(cam.z * 100 * (globalThis.devicePixelRatio ?? 1) > 512);
	/** Overlap between tiles, about a screen pixel: stepped by halving zooms, so zooming doesn't
	 * touch every tile at every step. */
	const bleed = $derived(Math.min(2, 0.7 / 2 ** Math.floor(Math.log2(cam.z))));
	const mid = $derived(middle(box));
	/** The camera as a CSS transform from board units to the screen, for every layer. */
	const transform = $derived(
		`translate(${mid[0] - cam.x * cam.z}px, ${mid[1] - cam.y * cam.z}px) scale(${cam.z})`
	);
	/** The map in view, with a margin (about 120 screen pixels) so a short pan finds its tiles. */
	const view = $derived.by(() => {
		const [x, y] = toBoard(cam, box, 0, 0);
		const m = 120 / cam.z;
		return { x: x - m, y: y - m, w: box.w / cam.z + 2 * m, h: box.h / cam.z + 2 * m };
	});
	/** While the camera glides, the view it left, so tiles leaving the screen stay drawn. */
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
	const sharp = $derived(
		hd ? new Set(north.filter((t) => crosses(t, view)).map((t) => `${t.x},${t.y}`)) : null
	);
	const shown = $derived(north.filter((t) => crosses(t, view) || (left && crosses(t, left))));
	/** Numbers on the map keep a readable size on the screen whatever the zoom. */
	const label = $derived(Math.max(0.8, 1.1 / cam.z));
	const count = $derived(Math.max(1, 1.5 / cam.z));

	/** How close to a spot's middle a tap counts as on it (board units; `Spots` draws 11). */
	const ON_SPOT = 12;

	function tap(sx: number, sy: number) {
		const at = toBoard(cam, box, sx, sy);
		const cell = { x: Math.floor(at[0] / 100), y: Math.floor(at[1] / 100) };
		if (mine) {
			const spot = nearest(
				{ x: at[0], y: at[1] },
				ON_SPOT + 6 / cam.z,
				p.choices.map((c) => {
					const [x, y] = boardSpot(mine, c.piece);
					return {
						distance: (q) => Math.hypot(q.x - x, q.y - y),
						hit: () => p.onspot(c.piece)
					};
				})
			);
			if (spot) return spot.hit();
		}
		if (p.spaces.some((s) => s.x === cell.x && s.y === cell.y)) return p.onspace(cell.x, cell.y);
		const f = featureAt(p.features, p.board, at);
		if (f) return p.onask(f);
		// just beside a space still finds it
		const near = nearest(
			{ x: at[0], y: at[1] },
			SNAP_PX / cam.z,
			p.spaces.map((s) => ({
				distance: (q) =>
					Math.hypot(
						Math.max(s.x * 100 - q.x, 0, q.x - s.x * 100 - 100),
						Math.max(s.y * 100 - q.y, 0, q.y - s.y * 100 - 100)
					),
				hit: () => p.onspace(s.x, s.y)
			}))
		);
		if (near) near.hit();
		else p.onask(null);
	}
	const askedAt = $derived.by(() => {
		if (!p.asked || p.scene) return null;
		const [x, y] = middleOf(p.board, p.asked.members);
		return toScreen(cam, box, x, y);
	});
	const called = (f: Placement) =>
		(!!scoring && hasMember(scoring, f)) || (counting?.seat === f.seat && isCounted(f));
	const isCounted = (f: Placement) =>
		!!counting?.features.some((members) => hasMember({ members }, f));
</script>

<div
	class="countryside"
	role="application"
	aria-label="The map. Drag to look around; tap a marked space, or anything built to see who holds it."
	data-grows
	{@attach gestures(() => ({ pan: camera.pan, zoom: camera.zoom, tap }))}
>
	{#if box.w > 0}
		<Surroundings {view} {transform} glide={camera.glide} {moving} />
		<TileLayer
			tiles={shown}
			{newest}
			{transform}
			glide={camera.glide}
			{moving}
			{bleed}
			{sharp}
			{landing}
		/>
		<svg width={box.w} height={box.h} class="overlay">
			<g class="world" class:glide={camera.glide} style:transform>
				{#each p.board as t (`${t.x},${t.y}`)}
					<rect
						x={t.x * 100}
						y={t.y * 100}
						width="100"
						height="100"
						fill="none"
						data-tut="tile:{t.x},{t.y}"
					/>
				{/each}
				<Spaces
					spaces={p.spaces}
					mark={p.marks.spaces}
					draft={p.draft}
					drawn={p.drawn}
					rotAt={p.rotAt}
					zoom={cam.z}
					onpick={p.onspace}
				/>
				{#if lit}
					<Highlight
						board={full}
						members={lit}
						colour={p.asked && !mine ? undefined : seatVar(p.me)}
					/>
				{/if}
				{#if scoring}
					{#key scoring}<Scoring scene={scoring} board={p.board} grow={count} pace={p.pace} />{/key}
				{/if}
				{#if counting}
					{#key counting.id}
						<Counting scene={counting} board={p.board} followers={p.followers} zoom={cam.z} />
					{/key}
				{/if}
				{#each p.stands as f (followerKey(f))}
					{@const at = boardSpot(p.board[f.tile], f.piece)}
					<rect
						x={at[0] - 10}
						y={at[1] - 26 * boost(cam.z)}
						width="20"
						height="30"
						fill="none"
						data-stands={followerKey(f)}
					/>
				{/each}
				{#each p.followers as f (followerKey(f))}
					{@const at = boardSpot(p.board[f.tile], f.piece)}
					<g class:dim={counting ? !isCounted(f) : p.spotlit !== null && f.seat !== p.spotlit}>
						<Follower
							seat={f.seat}
							x={at[0]}
							y={at[1] + 4}
							job={jobOf(f.piece)}
							scale={boost(cam.z) * (p.spotlit === f.seat ? 1.25 : 1)}
							landing={p.landed.includes(KEY.out(f))}
							called={called(f)}
							badge={f.seat === p.me ? p.avatar : undefined}
						/>
					</g>
				{/each}
				{#if p.earned}
					{#each p.followers.filter((f) => p.earned?.has(followerKey(f))) as f (followerKey(f))}
						{@const n = p.earned.get(followerKey(f)) ?? 0}
						{@const at = boardSpot(p.board[f.tile], f.piece)}
						<g
							class="earned"
							pointer-events="none"
							transform="translate({at[0]} {at[1] - 34 * boost(cam.z)}) scale({label})"
						>
							<rect
								x="-13"
								y="-10"
								width="26"
								height="19"
								rx="4"
								style:fill={n ? seatVar(f.seat) : 'var(--surface)'}
							/>
							<text y="5" style:fill={n ? seatVar(f.seat, 'on') : 'var(--ink-soft)'}>
								{n ? `+${n}` : '0'}
							</text>
						</g>
					{/each}
				{/if}
				{#if mine}
					<Spots
						tile={mine}
						choices={p.choices}
						chosen={p.chosen}
						marked={p.marks.spots}
						me={p.me}
						avatar={p.avatar}
						onpick={p.onspot}
						onpoint={(piece) => (pointed = piece)}
					/>
				{/if}
			</g>
		</svg>
		{#if p.asked && askedAt}
			<FeatureNote
				feature={p.asked}
				me={p.me}
				who={p.who}
				x={askedAt[0]}
				y={askedAt[1]}
				w={box.w}
			/>
		{/if}
	{/if}
</div>

<div class="controls" class:counting style:bottom="{p.room.bottom + 8}px">
	<button aria-label="Zoom in" onclick={() => camera.zoom(mid[0], mid[1], 1.35, true)}>
		<Icon name="plus" size={20} />
	</button>
	<button aria-label="Zoom out" onclick={() => camera.zoom(mid[0], mid[1], 1 / 1.35, true)}>
		<Icon name="minus" size={20} />
	</button>
	<button aria-label="Show the whole map" title="Show the whole map" onclick={camera.all}>
		<svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true">
			<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />
		</svg>
	</button>
</div>

<style>
	.countryside {
		position: absolute;
		inset: 0;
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
	.dim {
		opacity: 0.35;
	}
	.earned rect {
		stroke: var(--ink);
		stroke-width: 1.2;
	}
	.earned text {
		font-family: var(--font-mono);
		font-size: 13px;
		font-weight: 800;
		text-anchor: middle;
	}
	.controls {
		position: absolute;
		right: 8px;
		z-index: 11;
		display: flex;
		flex-direction: column;
	}
	/* on a phone they would cover what is being counted; two fingers still zoom */
	@media (max-width: 639.98px) {
		.counting {
			visibility: hidden;
		}
	}
	.controls button {
		display: grid;
		width: 44px;
		height: 44px;
		place-items: center;
		border: var(--ui-w) solid var(--ui-panel-line);
		background: var(--surface);
		color: var(--ink);
	}
	.controls button + button {
		border-top-width: 0;
	}
	.controls button:hover {
		background: var(--surface-2);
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
