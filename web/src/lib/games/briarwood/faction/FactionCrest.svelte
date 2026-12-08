<!-- A faction's own animal in its seat's colour, beside its name. -->
<script lang="ts">
	import type { Faction } from '#lib/engine/briarwood.js';
	import Piece from '../board/Piece.svelte';

	let { faction, seat, size = 56 }: { faction: Faction; seat: number; size?: number } = $props();
	const PIECE: Record<Faction, string> = {
		marquise: 'warrior-cat',
		eyrie: 'warrior-eagle',
		alliance: 'warrior-hedgehog',
		cult: 'warrior-lizard',
		company: 'warrior-otter',
		corvid: 'warrior-crow',
		duchy: 'warrior-mole',
		vagabond: 'pawn-otter',
		vagabond2: 'pawn-otter'
	};
</script>

<svg
	viewBox="-32 -58 64 64"
	width={size}
	height={size}
	class="shrink-0 rounded-full"
	style="background: color-mix(in oklab, var(--seat-{seat}) 18%, var(--surface))"
	aria-hidden="true"
>
	<Piece id={PIECE[faction]} x={0} y={0} tint="var(--seat-{seat})" scale={1.15}>
		<circle cy="-26" r="18" fill="var(--seat-{seat})" />
	</Piece>
</svg>
