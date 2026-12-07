<!--
	A rendered piece or tile (`art/README.md`) inside a board's SVG, centred on (x, y) in board
	units (or, for a render with a `foot`, standing on it) and covering the square its render
	covers (`extent`). A player's piece is rendered in
	neutral grey and tinted here: the seat colour is cut to the render's shape (its alpha) and the
	render's shading multiplied over it, so one render serves every seat colour and skin.

	Purely visual (aria-hidden): the board's own targets and labels stay where they were.
-->
<script lang="ts" module>
	export interface Render {
		sizes: number[];
		extent: number;
		tint: boolean;
		/** How far below the image centre the model's origin (where it stands) is, in board units
		 * at scale 1: a piece with a foot is placed by it. */
		foot?: number;
		/** A render seen from the south at `tilt` degrees off vertical (Marchwall's): the frame is
		 * `extent` wide and `frame` times that tall, and the ground square is `ground` times
		 * `extent` tall at its bottom edge, so the board stretches it by 1 / `ground` to lay it flat. */
		tilt?: number;
		ground?: number;
		frame?: number;
	}
</script>

<script lang="ts">
	interface Props {
		/** `/art/<game>/<id>` without the size and extension. */
		src: string;
		art: Render;
		x: number;
		y: number;
		/** The colour for a tinted render (`var(--seat-2)`). */
		tint?: string | null;
		/** Scale on top of the render's own extent. */
		scale?: number;
		/** Degrees, about the centre (a road along its side). */
		rotate?: number;
		opacity?: number;
	}
	let { src, art, x, y, tint = null, scale = 1, rotate = 0, opacity = 1 }: Props = $props();
	const id = $props.id();
	const size = $derived(art.extent * scale);
	/** The sharpest render: boards are drawn large on desktop and at 2–3× on phones. */
	const href = $derived(`${src}@${Math.max(...art.sizes)}.webp`);
	const box = $derived({ x: -size / 2, y: -size / 2, width: size, height: size });
</script>

<g
	transform="translate({x} {y - (art.foot ?? 0) * scale}) rotate({rotate})"
	{opacity}
	aria-hidden="true"
	pointer-events="none"
>
	{#if art.tint && tint}
		<defs>
			<mask id="sprite-{id}" style="mask-type: alpha" maskUnits="userSpaceOnUse" {...box}>
				<image {href} {...box} />
			</mask>
		</defs>
		<rect {...box} fill={tint} mask="url(#sprite-{id})" />
		<image {href} {...box} style="mix-blend-mode: multiply" />
	{:else}
		<image {href} {...box} />
	{/if}
</g>
