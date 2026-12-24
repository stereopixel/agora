<!--
	The town as a painted Dutch canal town (M16): six blocks of numbered raised sandstone lots on
	cobbled lanes, lawn gardens, the town square and park, and the brick quay and canal along the
	bottom, run on to every stage edge. An owned lot carries its owner's flag; a built lot is
	filled by its shop tile (a square with the trade's symbol, its frame in the owner's colour) with
	the number of shops that complete the business on a plate; every multi-lot business of two or
	more shops is framed by a luminous perimeter outline in a brighter tint of the owner's colour.
-->
<script lang="ts">
	import { seatVar } from '#lib/design/table/seats.js';
	import { useSpotlight } from '#lib/design/table/spotlight.svelte.js';
	import { MAP, TRADES, marksShort, type Business, type LotState } from '#lib/engine/quayside.js';
	import { setBoardPx } from '#lib/games/pixel.js';
	import PixelSprite from '#lib/games/PixelSprite.svelte';
	import Avatar from '#lib/design/Avatar.svelte';
	import { nearest, SNAP_PX, unitsPerPixel, type Target } from '../board-hit.js';
	import { fitView, type KeepOut, type View } from '../fit.js';
	import {
		ART,
		HAS_PORTRAIT,
		lotAnchor,
		lotPerimeter,
		rimOf,
		towardQuay,
		tradeSprite,
		UNIT
	} from './px.js';
	import { QS } from './symbols.js';
	import type { PayRun } from './payout.js';
	import ScoreFloats from './ScoreFloats.svelte';
	import PaintedTown from './PaintedTown.svelte';
	import { TOWN_PORTRAIT, TOWN_WIDE } from './town.js';

	interface Props {
		lots: LotState[];
		businesses?: Business[];
		/** Lots to call out (deeds to choose, lots you can build on). */
		marked?: number[];
		/** Lots picked (an accent ring). */
		picked?: number[];
		/** Shops planned but not sent (lot → trade): drawn as see-through ghosts. */
		planned?: Map<number, number>;
		/** Lots whose new state just landed (`Director.landed`): their face drops in. */
		fresh?: number[];
		/** Which lots respond to taps; none if omitted. */
		tappable?: (lot: number) => boolean;
		onlot?: (lot: number) => void;
		/** Screen-reader text for a lot. */
		describe: (lot: number) => string;
		/** Fill a box of this size, the town running on seamlessly around the blocks, clear of overlays. */
		sea?: { w: number; h: number; keep: KeepOut[] } | null;
		/** Use the dedicated 2×3 vertical portrait city map when available (phones). */
		portrait?: boolean;
		/** Optional pan/zoom camera transform applied to the fitted viewBox. */
		transformView?: (base: View) => View;
		/** Seat n's own skin (`--piece-rim`), as an inline style. */
		seatSkin?: (seat: number) => string;
		/** Your seat: your lots wear your picture as a badge, so your colour is never in doubt. */
		me?: number | null;
		/** Your picture (`Avatar` code) for that badge. */
		myAvatar?: string | null;
		/** Your name, for the badge's fallback initial. */
		myName?: string;
		/** Highlight one seat's lots (e.g. when tapping a player's panel). */
		highlightSeat?: number | null;
		/** A player's year paying (`payout.ts`), drawn over their lots. */
		run?: { id: number; run: PayRun } | null;
		/** Screen pixels per lot where the camera is going for it, when it moves. */
		runZoom?: number | null;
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
		sea = null,
		portrait = false,
		transformView,
		seatSkin = () => '',
		me = null,
		myAvatar = null,
		myName = 'You',
		highlightSeat = null,
		run = null,
		runZoom = null,
		class: klass = ''
	}: Props = $props();

	const id = $props.id();
	/** A trade's pieces, lit where they are (`spotlight.svelte.ts`). */
	const spot = useSpotlight();
	const litLots = $derived(spot?.all('lot') ?? []);

	const usePortrait = $derived(portrait && HAS_PORTRAIT);
	const town = $derived(usePortrait ? TOWN_PORTRAIT : TOWN_WIDE);

	/** What of the box is on show: the full painted town, or fitted tightly on the playable core. */
	const baseView = $derived.by(() => {
		if (!sea) return { x: 0, y: 0, w: town.width, h: town.height };
		const hasBottom = sea.keep.some((k) => k.y + k.h > sea.h * 0.6);
		const core =
			usePortrait || hasBottom ? town.core : { ...town.core, y1: Math.min(town.core.y1, 13.55) };
		const fitted = fitView(rimOf(core), sea, sea.keep);
		return towardQuay(fitted, town.height, sea.h, sea.keep);
	});
	const view = $derived(transformView ? transformView(baseView) : baseView);

	/** Screen pixels per board unit (1 lot), from the room the board is fitted to. */
	const zoom = $derived(sea && view.w > 0 ? Math.min(sea.w / view.w, sea.h / view.h) : 64);
	/** Screen pixels per logical art unit (exposed on `data-fx-art` for map-referenced effects). */
	const artPx = $derived(Math.max(0.5, zoom * UNIT));
	setBoardPx(() => ({ unit: UNIT }));

	/** Each lot's exact top-left in board units on the painted Dutch canal city. */
	const lotAt = $derived(town.lotAt);

	/** When focusing on a player's profile, compute year-end income badges for every earning business
	 * they own so they can see at a glance what each set of shops will pay at year-end. */
	const focusPayouts = $derived.by(() => {
		if (highlightSeat === null) return [];
		return businesses
			.filter((b) => b.owner === highlightSeat && b.income > 0 && b.lots.length > 0)
			.map((b) => {
				const at = lotAnchor(b.lots, lotAt);
				const complete = b.lots.length >= TRADES[b.trade].full;
				const label = `+${marksShort(b.income)}`;
				return {
					key: b.lots[0],
					x: at.x,
					y: at.y,
					label,
					complete,
					multi: b.lots.length > 1,
					w: Math.max(0.96, label.length * 0.19 + 0.24)
				};
			});
	});

	/** Lot index by quarter and map cell, for outlining businesses. */
	const cellIndex = new Map(MAP.lots.map((l) => [`${l.quarter}:${l.x}:${l.y}`, l.index]));

	/** One perimeter outline per business of two or more shops: every side not shared within it,
	 * tinted in a luminous brighter shade of the owner's seat colour. */
	const outlines = $derived(
		businesses
			.filter((b) => b.lots.length > 1)
			.map((b) => ({
				key: b.lots[0],
				d: lotPerimeter(b.lots, lotAt, cellIndex),
				trade: b.trade,
				owner: b.owner,
				complete: b.lots.length >= TRADES[b.trade].full
			}))
	);

	const markedSet = $derived(new Set(marked));
	const pickedSet = $derived(new Set(picked));
	const freshSet = $derived(new Set(fresh));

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
			return [
				{
					distance: (q) =>
						Math.hypot(
							Math.max(o.x - q.x, 0, q.x - (o.x + 1)),
							Math.max(o.y - q.y, 0, q.y - (o.y + 1))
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
</script>

{#snippet face(index: number, s: LotState, ghost = false)}
	{@const o = lotAt[index]}
	{@const dim = highlightSeat !== null && s.owner !== highlightSeat ? 0.35 : 1}
	{@const lit = highlightSeat !== null && s.owner === highlightSeat}
	<g class="face" opacity={dim}>
		<!-- Transparent hit-area over the painted sandstone lot -->
		<rect x={o.x} y={o.y} width="1" height="1" fill="transparent" />
		{#if lit}
			<rect
				x={o.x + 0.03}
				y={o.y + 0.03}
				width="0.94"
				height="0.94"
				rx="0.06"
				fill={seatVar(highlightSeat)}
				fill-opacity="0.16"
				stroke="color-mix(in srgb, {seatVar(highlightSeat)} 65%, var(--qs-glow))"
				stroke-width="0.055"
			/>
		{/if}
		{#if s.shop !== null}
			<!-- Grounded contact shadow under the glazed ceramic shop tile -->
			<rect
				x={o.x + 0.08}
				y={o.y + 0.1}
				width="0.9"
				height="0.9"
				rx="0.08"
				fill="var(--qs-shade)"
				opacity={ghost ? 0.18 : 0.34}
			/>
			<PixelSprite
				art={ART}
				id={tradeSprite(s.shop)}
				seat={s.owner}
				at={{ x: o.x + 0.5, y: o.y + 0.98 }}
				opacity={ghost ? 0.65 : 1}
			/>
			<g opacity={ghost ? 0.65 : 1}>
				<PixelSprite art={ART} id="plate" at={{ x: o.x + 0.83, y: o.y + 0.38 }} />
				<text
					class="lot-num"
					x={o.x + 0.83}
					y={o.y + 0.235}
					text-anchor="middle"
					dominant-baseline="central"
					fill="var(--qs-ink)"
					font-size="0.2"
					aria-hidden="true"
				>
					{TRADES[s.shop].full}
				</text>
			</g>
		{:else if s.owner !== null}
			<ellipse
				cx={o.x + 0.52}
				cy={o.y + 0.89}
				rx="0.24"
				ry="0.085"
				fill="var(--qs-shade)"
				opacity="0.32"
			/>
			<g style={seatSkin(s.owner)}>
				<PixelSprite
					art={ART}
					id={QS.of.lot.art}
					seat={s.owner}
					at={{ x: o.x + 0.5, y: o.y + 0.96 }}
				/>
			</g>
		{/if}
		{#if s.shop === null}
			<!-- Lot number: centered when empty, tucked top-left when staked -->
			<text
				x={s.owner === null ? o.x + 0.5 : o.x + 0.14}
				y={s.owner === null ? o.y + 0.53 : o.y + 0.26}
				text-anchor={s.owner === null ? 'middle' : 'start'}
				dominant-baseline="central"
				class="lot-num lot-empty-num"
				fill={s.owner === null ? 'var(--qs-lot-dark)' : 'var(--qs-lot-dark-owned)'}
				font-size={s.owner === null ? 0.34 : 0.24}
				aria-hidden="true"
			>
				{index + 1}
			</text>
		{/if}
		{#if me !== null && s.owner === me}
			<!-- yours: your picture in a badge in your colour, bottom left, clear of the number and plate -->
			<g class="mine" data-mine opacity={ghost ? 0.75 : 1}>
				<circle
					cx={o.x + 0.22}
					cy={o.y + 0.78}
					r="0.215"
					fill="var(--surface)"
					stroke={seatVar(me)}
					stroke-width="0.05"
				/>
				<g transform="translate({o.x + 0.05} {o.y + 0.61})">
					<Avatar code={myAvatar} name={myName} size={0.34} />
				</g>
			</g>
		{/if}
	</g>
	{#if markedSet.has(index)}
		<!-- where you can act: a light wash and the shared marching edge (act-mark) -->
		<rect
			x={o.x + 0.04}
			y={o.y + 0.04}
			width="0.92"
			height="0.92"
			rx="0.06"
			fill="var(--accent)"
			fill-opacity="0.14"
		/>
		<rect
			class="act-mark"
			pathLength="100"
			x={o.x + 0.05}
			y={o.y + 0.05}
			width="0.9"
			height="0.9"
			rx="0.06"
			style:--act-w="0.065"
		/>
	{/if}
	{@const l = ghost ? undefined : spot?.of('lot', index)}
	{#if l}
		<!-- a ring in whose it becomes, on a paper rim, breathing outward (spot-lit's board twin) -->
		<rect
			class="lit-breathe"
			x={o.x - 0.02}
			y={o.y - 0.02}
			width="1.04"
			height="1.04"
			rx="0.12"
			fill="none"
			stroke={seatVar(l.seat)}
		/>
		<rect
			x={o.x + 0.04}
			y={o.y + 0.04}
			width="0.92"
			height="0.92"
			rx="0.08"
			fill={seatVar(l.seat)}
			fill-opacity="0.18"
			stroke="var(--surface)"
			stroke-width="0.2"
		/>
		<rect
			x={o.x + 0.04}
			y={o.y + 0.04}
			width="0.92"
			height="0.92"
			rx="0.08"
			fill="none"
			stroke={seatVar(l.seat)}
			stroke-width="0.13"
		/>
	{/if}
	{#if pickedSet.has(index) && !l}
		<rect
			x={o.x + 0.04}
			y={o.y + 0.04}
			width="0.92"
			height="0.92"
			rx="0.06"
			fill="var(--accent)"
			fill-opacity="0.18"
			stroke="var(--accent)"
			stroke-width="0.09"
		/>
	{/if}
	<rect
		class="focus"
		x={o.x + 0.05}
		y={o.y + 0.05}
		width="0.9"
		height="0.9"
		rx="0.06"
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
	preserveAspectRatio={sea ? 'xMidYMid meet' : 'xMinYMid meet'}
	data-fx-art={artPx}
	class="board block {klass}"
	role="group"
	aria-label="The town: {MAP.lots.length} lots in {MAP.quarters.length} blocks"
>
	<!-- The painted canal town, re-laid to the screen (4×2 landscape / 2×3 portrait) -->
	<PaintedTown {town} {view} uid={id} />

	<!-- lots -->
	{#each MAP.lots as lot (lot.index)}
		{@const built = lots[lot.index] ?? { owner: null, shop: null }}
		{@const ghost = built.shop === null && planned.has(lot.index)}
		{@const s = ghost ? { ...built, shop: planned.get(lot.index) ?? null } : built}
		{#if tappable(lot.index)}
			<g
				class="lot live"
				class:fresh={freshSet.has(lot.index)}
				data-lot={lot.index}
				data-fx-lot={lot.index}
				data-tut="lot:{lot.index}"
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
				data-lot={lot.index}
				data-fx-lot={lot.index}
				data-tut="lot:{lot.index}"
				role="img"
				aria-label={describe(lot.index)}
			>
				{@render face(lot.index, s, ghost)}
			</g>
		{/if}
	{/each}

	<!-- businesses: sleek luminous player-coloured perimeter outline (all multi-lot businesses, no 2/5 or checkmarks) -->
	<g class="pointer-events-none" aria-hidden="true">
		{#each outlines as o (o.key)}
			{@const seat = seatVar(o.owner)}
			{@const dim = highlightSeat !== null && o.owner !== highlightSeat ? 0.35 : 1}
			<g opacity={dim}>
				<!-- Soft outer glow -->
				<path
					d={o.d}
					fill="none"
					stroke="color-mix(in srgb, {seat} 60%, var(--qs-glow))"
					stroke-width="0.115"
					stroke-opacity={o.complete ? 0.36 : 0.24}
					stroke-linecap="round"
					stroke-linejoin="round"
				/>
				<!-- Deep hue-tinted dark casing for crisp separation on every trade colour -->
				<path
					d={o.d}
					fill="none"
					stroke="color-mix(in srgb, {seat} 24%, var(--qs-plaque-shadow))"
					stroke-width="0.084"
					stroke-linecap="round"
					stroke-linejoin="round"
				/>
				<!-- Luminous brighter player-colour core rim -->
				<path
					d={o.d}
					fill="none"
					stroke="color-mix(in srgb, {seat} {o.complete ? 48 : 60}%, var(--qs-glow))"
					stroke-width="0.042"
					stroke-linecap="round"
					stroke-linejoin="round"
				/>
			</g>
		{/each}
	</g>

	<!-- Focused player's end-of-year payout per business set (shown when clicking a player profile) -->
	{#if focusPayouts.length > 0 && highlightSeat !== null}
		{@const seat = seatVar(highlightSeat)}
		<g class="pointer-events-none" aria-hidden="true">
			{#each focusPayouts as p (p.key)}
				<rect
					x={p.x - p.w * 0.5 + 0.02}
					y={p.y - 0.23 + 0.04}
					width={p.w}
					height="0.46"
					rx="0.14"
					fill="var(--qs-plaque-shadow)"
					opacity="0.45"
				/>
				<rect
					x={p.x - p.w * 0.5}
					y={p.y - 0.23}
					width={p.w}
					height="0.46"
					rx="0.14"
					fill="var(--qs-plaque)"
					fill-opacity="0.93"
					stroke={p.complete ? 'var(--qs-gold)' : `color-mix(in srgb, ${seat} 75%, var(--qs-glow))`}
					stroke-width={p.complete ? 0.055 : 0.045}
				/>
				<text
					class="focus-pay"
					x={p.x}
					y={p.y + 0.01}
					fill={p.complete ? 'var(--qs-gold-ink)' : 'var(--qs-plaque-ink)'}
				>
					{p.label}
				</text>
			{/each}
		</g>
	{/if}

	<!-- A trade's lots: what each does, on a tag over its number (no lines joining them to a form) -->
	{#if litLots.length}
		<!-- the rest of the town steps back (spot-dim's board twin): a veil with a window per lot -->
		<path
			class="pointer-events-none"
			aria-hidden="true"
			fill="var(--qs-veil)"
			fill-opacity="0.45"
			fill-rule="evenodd"
			d="M-20 -20H{town.width + 20}V{town.height + 20}H-20Z{litLots
				.map((l) => lotAt[l.id as number])
				.filter(Boolean)
				.map((o) => `M${o.x - 0.12} ${o.y - 0.12}h1.24v1.24h-1.24Z`)
				.join('')}"
		/>
		<g class="pointer-events-none" aria-hidden="true">
			{#each litLots as l (l.id)}
				{@const o = lotAt[l.id as number]}
				{#if o}
					<rect
						x={o.x + 0.5 - 0.46}
						y={o.y - 0.3}
						width="0.92"
						height="0.44"
						rx="0.08"
						fill={seatVar(l.seat, 'tag')}
						stroke="var(--surface)"
						stroke-width="0.05"
					/>
					<text class="lit-tag" x={o.x + 0.5} y={o.y - 0.08} fill={seatVar(l.seat, 'on')}>
						{l.role === 'give' ? 'Give' : 'Get'}
					</text>
				{/if}
			{/each}
		</g>
	{/if}

	<!-- A player's businesses paying, one after the other -->
	{#if run}
		{#key run.id}
			<ScoreFloats run={run.run} {lotAt} {cellIndex} zoom={runZoom ?? zoom} />
		{/key}
	{/if}
</svg>

<style>
	.board {
		font-family: inherit;
		user-select: none;
	}
	.lit-tag {
		font-size: 0.27px;
		font-weight: 800;
		text-transform: uppercase;
		text-anchor: middle;
		dominant-baseline: central;
		letter-spacing: 0.01px;
	}
	.lit-breathe {
		stroke-width: 0.06;
		stroke-opacity: 0.9;
		animation: lit-breathe 1.6s ease-in-out infinite;
	}
	@keyframes lit-breathe {
		50% {
			stroke-width: 0.22;
			stroke-opacity: 0.35;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.lit-breathe {
			animation: none;
		}
	}
	.lot-num {
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}
	.lot-empty-num {
		paint-order: stroke;
		stroke: var(--qs-glint);
		stroke-width: 0.055;
		stroke-opacity: 0.65;
		stroke-linejoin: round;
	}
	.focus-pay {
		font-family:
			system-ui,
			-apple-system,
			'Segoe UI',
			Roboto,
			sans-serif;
		font-size: 0.27px;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
		text-anchor: middle;
		dominant-baseline: central;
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
	/* the piece itself lands: drops in from above, squashes, settles (the Director times it) */
	.lot.fresh .face {
		transform-box: fill-box;
		transform-origin: 50% 100%;
		animation: fresh 0.62s cubic-bezier(0.5, 0, 0.4, 1) backwards;
	}
	@keyframes fresh {
		0% {
			opacity: 0;
			transform: translateY(-38%) scale(1.18);
		}
		62% {
			opacity: 1;
			transform: translateY(0) scale(1.12, 0.86);
		}
		80% {
			transform: scale(0.96, 1.05);
		}
		100% {
			transform: none;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.lot.fresh .face {
			animation: none;
		}
	}
</style>
