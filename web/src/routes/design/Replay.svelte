<!--
	`/design`: a table shown just before something happens, then (after a moment) just after, so
	it plays the beat: the fleet landing (`emberholmLanding`), a year's income (`quaysidePayout`).
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { RoomState } from '#lib/protocol/room.js';

	interface Props {
		before: RoomState;
		after: RoomState;
		table: Snippet<[RoomState]>;
	}
	let { before, after, table }: Props = $props();
	let landed = $state(false);
	$effect(() => {
		const t = setTimeout(() => (landed = true), 600);
		return () => clearTimeout(t);
	});
</script>

{@render table(landed ? after : before)}
