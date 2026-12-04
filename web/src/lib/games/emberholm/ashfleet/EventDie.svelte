<!--
	The event die (A2.1): a ship, or the gate of a track in its colour.
-->
<script lang="ts">
	import { TRACK_NAMES, eventFace } from '#lib/engine/ashfleet.js';
	import { SHIP, TRACK_ICONS } from '../art.js';

	interface Props {
		face: number;
	}
	let { face }: Props = $props();
	const f = $derived(eventFace(face));
</script>

<span
	class="ev"
	style="--c: {f.ship ? 'var(--ash-fleet)' : `var(--ash-${f.track})`}"
	title={f.ship ? 'Ship: the fleet moves' : `${TRACK_NAMES[f.track]} gate`}
>
	<svg viewBox="0 0 24 24" aria-hidden="true">
		<path
			d={f.ship ? SHIP : TRACK_ICONS[f.track]}
			fill="none"
			stroke="currentColor"
			stroke-width="2"
			stroke-linejoin="round"
			stroke-linecap="round"
		/>
	</svg>
	<span class="sr-only">{f.ship ? 'a ship' : `the ${TRACK_NAMES[f.track]} gate`}</span>
</span>

<style>
	.ev {
		display: inline-grid;
		width: var(--die-size, 1.6rem);
		height: var(--die-size, 1.6rem);
		flex: none;
		place-items: center;
		border-radius: 22%;
		background: var(--surface);
		color: var(--c);
		box-shadow: inset 0 0 0 1.5px var(--c);
	}
	.ev svg {
		width: 62%;
		height: 62%;
	}
</style>
