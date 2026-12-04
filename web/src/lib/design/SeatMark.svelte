<!--
	A seat's mark in its colour: a dot, or with `prefs.seatShapes` on its shape (circle, square,
	triangle…), so the table reads without colour vision.
-->
<script lang="ts" module>
	/** Shapes on a 12×12 grid, one per seat. */
	export const SHAPES = [
		'<circle cx="6" cy="6" r="5"/>',
		'<rect x="1.5" y="1.5" width="9" height="9" rx="1.5"/>',
		'<path d="M6 1 11.2 10.5H.8z"/>',
		'<path d="M6 .5 11.5 6 6 11.5.5 6z"/>',
		'<path d="M6 .8l5.2 3.8-2 6.1H2.8l-2-6.1z"/>',
		'<path d="M4.2 1h3.6v3.2H11v3.6H7.8V11H4.2V7.8H1V4.2h3.2z"/>',
		'<path d="M6 .5l1.6 3.6 3.9.4-2.9 2.6.8 3.9L6 9 2.6 11l.8-3.9L.5 4.5l3.9-.4z"/>',
		'<path d="M6 .6 10.7 3.3v5.4L6 11.4 1.3 8.7V3.3z"/>'
	];
	export const SHAPE_NAMES = [
		'circle',
		'square',
		'triangle',
		'diamond',
		'pentagon',
		'cross',
		'star',
		'hexagon'
	];
</script>

<script lang="ts">
	import { prefs } from '#lib/prefs.svelte.js';
	interface Props {
		seat: number;
		size?: number | string;
		/** Draw in this colour instead of the seat's (e.g. on top of the seat colour). */
		color?: string;
		class?: string;
	}
	let { seat, size = 12, color, class: klass = '' }: Props = $props();
	const DOT = '<circle cx="6" cy="6" r="4.5"/>';
</script>

<svg
	width={size}
	height={size}
	viewBox="0 0 12 12"
	class="shrink-0 {klass}"
	fill={color ?? `var(--seat-${seat % 8})`}
	aria-hidden="true"
>
	{@html prefs.seatShapes ? SHAPES[seat % 8] : DOT}
</svg>
