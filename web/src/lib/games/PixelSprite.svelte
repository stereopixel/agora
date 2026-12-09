<!--
	A pixel-art sprite (M16 art standard, `docs/art-direction.md`) from a game's `PxArt`. Seat colours
	are baked per seat at build time, so `seat` only picks the file.

	- Elsewhere it is an <img> at a whole multiple of its native size: `scale`, or `fit` (the largest
	  whole scale inside a `fit`-pixel square). With `box` it is centred in a square of that many
	  pixels, which keeps its room in a layout even if the sprite overhangs it.
	- Inside an SVG board (`setBoardPx`), set `at`: an <image> with its feet at (x, y), sized in the
	  board's units and crisp when the board says so, with a soft shadow under it when `shadow`.

	Purely visual unless `alt` is set.
-->
<script lang="ts">
	import { fitScale, boardPx, type PxArt } from './pixel.js';

	interface Props {
		art: PxArt;
		id: string;
		seat?: number | null;
		/** Whole-number scale (a fraction is rounded, at least 1). */
		scale?: number;
		/** Fit a square of this many CSS pixels instead, at the largest whole scale. */
		fit?: number;
		/** Centre it in a square of this many CSS pixels. */
		box?: number;
		/** On a board: where its feet stand, in board units. */
		at?: { x: number; y: number };
		shadow?: boolean;
		opacity?: number;
		alt?: string;
		class?: string;
	}
	let {
		art,
		id,
		seat = null,
		scale = 1,
		fit,
		box,
		at,
		shadow = false,
		opacity = 1,
		alt = '',
		class: klass = ''
	}: Props = $props();
	const board = boardPx();
	const s = $derived(art.get(id));
	const href = $derived(art.href(id, seat));
	const k = $derived(s && fit ? fitScale(s, fit) : Math.max(1, Math.round(scale)));
</script>

{#if s && at && board}
	{@const u = board().unit}
	{@const w = s.w * u}
	{@const h = s.h * u}
	<g transform="translate({at.x} {at.y})" {opacity}>
		{#if shadow}
			<ellipse cx={2 * u} cy={-u} rx={w * 0.4} ry={3.5 * u} fill="black" opacity="0.28" />
		{/if}
		<image
			{href}
			x={-w / 2}
			y={-h}
			width={w}
			height={h}
			class={board().crisp ? 'pixelated' : ''}
			aria-hidden={alt ? undefined : 'true'}
		>
			{#if alt}<title>{alt}</title>{/if}
		</image>
	</g>
{:else if s}
	{@const img = { w: s.w * k, h: s.h * k }}
	{#if box}
		<span class="relative inline-block flex-none" style:width="{box}px" style:height="{box}px">
			<img
				src={href}
				{alt}
				width={img.w}
				height={img.h}
				class="pixelated absolute top-1/2 left-1/2 max-w-none -translate-1/2 {klass}"
				aria-hidden={alt ? undefined : 'true'}
				draggable="false"
			/>
		</span>
	{:else}
		<img
			src={href}
			{alt}
			width={img.w}
			height={img.h}
			class="pixelated max-w-none {klass}"
			aria-hidden={alt ? undefined : 'true'}
			draggable="false"
		/>
	{/if}
{/if}
