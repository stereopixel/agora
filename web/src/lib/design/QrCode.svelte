<!--
	A QR code for `text`, drawn as one SVG path in card colours (scanners need dark on light,
	so it doesn't follow the theme).
-->
<script lang="ts">
	import { encode } from 'uqr';

	interface Props {
		text: string;
		label?: string;
		class?: string;
	}
	let { text, label = 'QR code', class: klass = '' }: Props = $props();

	const qr = $derived(encode(text, { ecc: 'M', border: 2 }));
	const path = $derived.by(() => {
		let d = '';
		qr.data.forEach((row, y) =>
			row.forEach((on, x) => {
				if (on) d += `M${x} ${y}h1v1h-1z`;
			})
		);
		return d;
	});
</script>

<svg
	viewBox="0 0 {qr.size} {qr.size}"
	class="rounded-xl bg-card ring-1 ring-line {klass}"
	shape-rendering="crispEdges"
	role="img"
	aria-label={label}
>
	<path d={path} fill="var(--card-black)" />
</svg>
