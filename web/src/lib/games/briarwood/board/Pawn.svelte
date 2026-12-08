<!-- The Vagabond's pawn, where it is or where it would go. -->
<script lang="ts">
	import { isWanderer } from '../data.js';
	import type { PublicView, Spot } from '#lib/engine/briarwood.js';
	import { pawnAt } from '../board.logic.js';
	import type { Board } from '../data.js';
	import Piece from './Piece.svelte';

	let {
		pub,
		board,
		at,
		planned = false
	}: { pub: PublicView; board: Board; at: Spot; planned?: boolean } = $props();
	const p = $derived(pawnAt(board, at));
	const s = $derived(
		Math.max(
			0,
			pub.players.findIndex((x) => isWanderer(x.faction))
		) % 8
	);
</script>

<g aria-hidden="true">
	{#if planned}
		<ellipse
			cx={p.x}
			cy={p.y + 30}
			rx="32"
			ry="15"
			fill="var(--accent)"
			stroke="white"
			stroke-width="4"
		/>
	{/if}
	<Piece id="pawn-otter" x={p.x} y={p.y + 32} tint="var(--seat-{s})" opacity={planned ? 0.75 : 1}>
		<path
			d="M0-66c14 0 18 14 16 24 10 8 12 22 12 34h-56c0-12 2-26 12-34-2-10 2-24 16-24z"
			fill="var(--seat-{s})"
			stroke="var(--piece-rim, white)"
			stroke-width="4"
		/>
	</Piece>
</g>
