<!--
	`/design`: a table shown just before something happens, then (after a moment) just after, so
	it plays the beat: the fleet landing (`emberholmLanding`), a year's income (`quaysidePayout`).
	With several `after`, each comes once the one before is told, as a practice table's bots play.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { isTelling } from '#lib/design/motion/telling.svelte.js';
	import type { RoomState } from '#lib/protocol/room.js';

	interface Props {
		before: RoomState;
		after: RoomState | RoomState[];
		table: Snippet<[RoomState]>;
	}
	let { before, after, table }: Props = $props();
	const states = $derived([before, after].flat());
	let at = $state(0);
	$effect(() => {
		if (at >= states.length - 1) return;
		// between two moves a moment passes; while one is told, the next waits
		let quiet = 0;
		const t = setInterval(() => {
			quiet = isTelling() ? 0 : quiet + 1;
			if (quiet > 5) at++;
		}, 100);
		return () => clearInterval(t);
	});
</script>

{@render table(states[at])}
