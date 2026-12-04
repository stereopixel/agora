<!-- A wooden pawn standing at (x, y), in a seat's colour. -->
<script lang="ts">
	interface Props {
		x: number;
		y: number;
		seat: number;
		class?: string;
	}
	let { x, y, seat, class: klass = '' }: Props = $props();

	const body = 'M-17 0 C-15 -13 -7 -17 -7 -31 L7 -31 C7 -17 15 -13 17 0 A17 8 0 0 1 -17 0 Z';
</script>

<g transform="translate({x} {y})">
	<ellipse cx="7" cy="3" rx="22" ry="9" fill="var(--hero-shadow)" />
	<g class={klass}>
		<g fill="var(--seat-{seat})">
			<path d={body} />
			<ellipse cy="-31" rx="10" ry="4.5" />
			<circle cy="-42" r="12" />
		</g>
		<!-- the side away from the light, and a glint -->
		<path d="M0 -31 L7 -31 C7 -17 15 -13 17 0 A17 8 0 0 1 0 8 Z" fill="black" opacity="0.2" />
		<path d="M0 -54 A12 12 0 0 1 0 -30 A18 18 0 0 0 0 -54 Z" fill="black" opacity="0.2" />
		<ellipse cx="-4.5" cy="-46" rx="3.5" ry="4.5" fill="white" opacity="0.45" />
	</g>
</g>
