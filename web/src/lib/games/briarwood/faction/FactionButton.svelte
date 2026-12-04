<!-- A faction's name as the button that opens its board. -->
<script lang="ts">
	import type { Faction } from '#lib/engine/briarwood.js';
	import { FACTION_NAME, FACTION_SHORT } from '../data.js';

	let {
		faction,
		seat,
		short = false,
		onclick
	}: { faction: Faction; seat: number; short?: boolean; onclick: () => void } = $props();
</script>

<button
	type="button"
	class="faction"
	style="--c: var(--seat-{seat})"
	data-faction-board={seat}
	aria-label="{FACTION_NAME[faction]}: open the faction board"
	{onclick}
>
	<span class="truncate">{short ? FACTION_SHORT[faction] : FACTION_NAME[faction]}</span>
	<span aria-hidden="true">ⓘ</span>
</button>

<style>
	.faction {
		display: inline-flex;
		min-width: 0;
		min-height: 44px;
		align-items: center;
		justify-content: center;
		gap: 0.35rem;
		border-radius: 999px;
		border: 2px solid var(--c);
		background: color-mix(in oklab, var(--c) 14%, var(--surface));
		color: var(--ink);
		padding: 0 0.7rem;
		font-size: 0.8rem;
		font-weight: 700;
		white-space: nowrap;
		cursor: pointer;
	}
	.faction:hover {
		background: color-mix(in oklab, var(--c) 28%, var(--surface));
	}
</style>
