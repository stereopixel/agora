<!-- Who is fighting in a glade: the attacker's colour, an arrow, the defender's. -->
<script lang="ts">
	import { seatVar } from '#lib/design/table/seats.js';
	import { R } from '../board.logic.js';

	let { x, y, attacker, defender }: { x: number; y: number; attacker: number; defender: number } =
		$props();
</script>

<g aria-hidden="true" pointer-events="none" transform="translate({x} {y + R + 8})">
	<rect
		x="-62"
		y="-24"
		width="124"
		height="48"
		rx="24"
		fill="var(--bw-card)"
		stroke="var(--danger)"
		stroke-width="6"
	/>
	<circle cx="-36" r="15" fill={seatVar(attacker)} />
	<path
		d="M-14 0h24M2 -10l12 10-12 10"
		fill="none"
		stroke="var(--bw-card-ink)"
		stroke-width="6"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
	<circle cx="36" r="15" fill={seatVar(defender)} />
</g>
