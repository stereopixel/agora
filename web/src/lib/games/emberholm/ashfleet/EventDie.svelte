<!--
	The event die (A2.1), as its painted face: a ship, or a track's symbol on its colour (the same
	symbol as that track's progress card back).
-->
<script lang="ts">
	import { TRACK_NAMES, eventFace } from '#lib/engine/ashfleet.js';
	import { useArt } from '#lib/skins/art.js';
	import { paint } from '../paint.js';

	interface Props {
		face: number;
	}
	let { face }: Props = $props();
	const f = $derived(eventFace(face));
	const art = useArt('emberholm');
</script>

<span class="ev" title={f.ship ? 'Ship: the fleet moves' : `${TRACK_NAMES[f.track]} gate`}>
	<img
		src={paint.part(art(), f.ship ? 'event-ship' : `event-${f.track}`)}
		alt=""
		draggable="false"
	/>
	<span class="sr-only">{f.ship ? 'a ship' : `the ${TRACK_NAMES[f.track]} gate`}</span>
</span>

<style>
	.ev {
		display: inline-block;
		width: var(--die-size, 1.6rem);
		height: var(--die-size, 1.6rem);
		flex: none;
	}
	.ev img {
		width: 100%;
		height: 100%;
		filter: drop-shadow(0 1px 1px rgb(0 0 0 / 0.4));
	}
</style>
