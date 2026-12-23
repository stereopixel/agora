<!--
	A piece arriving on the island (`story.ts`), in the board's own units: it falls in large from
	above with its shadow closing under it, lands with a squash, and kicks up dust and a shock over
	the ground. The real piece shows once it has landed.
-->
<script lang="ts">
	import { seatVar } from '#lib/design/table/seats.js';
	import { useArt } from '#lib/skins/art.js';
	import type { Geometry } from './Board.types.js';
	import { ROAD_SPAN, paint, placed, type PlainPart, type SeatPiece } from './paint.js';
	import type { Drop } from './story.js';

	let { geo, drop, seat, pace }: { geo: Geometry; drop: Drop; seat: number; pace: number } =
		$props();
	const art = useArt('emberholm');
	/** How far below its corner each piece stands (`PaintedIsland`). */
	const FOOT = { building: 0.14, guard: 0.13, palisade: 0.06, ship: 0.11 };
	const spot = $derived.by(() => {
		if (drop.corner !== undefined) {
			const c = geo.map.corners[drop.corner];
			const y = drop.piece === 'palisade' ? FOOT.palisade : drop.guard ? FOOT.guard : FOOT.building;
			return { x: c.x, y: c.y + y, turn: 0 };
		}
		const e = geo.ends(drop.side!, 0);
		const [x, y] = [(e.x1 + e.x2) / 2, (e.y1 + e.y2) / 2];
		if (drop.piece === 'ship') return { x, y: y + FOOT.ship, turn: 0 };
		return { x, y, turn: (Math.atan2(e.y2 - e.y1, e.x2 - e.x1) * 180) / Math.PI };
	});
	const src = $derived(
		drop.piece === 'palisade'
			? paint.part(art(), drop.piece as PlainPart)
			: paint.piece(art(), drop.piece as SeatPiece, seat)
	);
	const box = $derived(
		drop.piece === 'road' ? placed('road', 0, 0, ROAD_SPAN) : placed(drop.piece, 0, 0)
	);
	/** Puffs of dust: which way each goes. */
	const DUST = [-1, -0.62, -0.25, 0.25, 0.62, 1];
</script>

<g
	transform="translate({spot.x} {spot.y})"
	class="drop"
	style:--c={seatVar(seat)}
	style:--at="{drop.at / pace}ms"
	style:--fall="{420 / pace}ms"
	style:--slow="{620 / pace}ms"
>
	<ellipse rx="0.26" ry="0.09" class="shade" />
	<ellipse rx="0.3" ry="0.13" class="shock" />
	{#each DUST as d (d)}
		<circle
			r="0.07"
			class="dust"
			style:--x="{d * 0.5}px"
			style:--y="{-0.05 - (1 - Math.abs(d)) * 0.16}px"
		/>
	{/each}
	<g class="fall">
		<image href={src} {...box} preserveAspectRatio="none" transform="rotate({spot.turn})" />
	</g>
</g>

<style>
	.drop {
		pointer-events: none;
	}
	.fall {
		transform-origin: 0 0;
		animation:
			fall var(--fall) cubic-bezier(0.55, 0, 0.9, 0.6) var(--at) both,
			squash 0.26s ease-out calc(var(--at) + var(--fall));
	}
	.shade {
		fill: var(--shadow-ink);
		transform-origin: 0 0;
		animation: close var(--fall) ease-in var(--at) both;
	}
	.shock {
		fill: none;
		stroke: var(--c);
		stroke-width: 0.07;
		opacity: 0;
		transform-origin: 0 0;
		animation: shock var(--slow) ease-out calc(var(--at) + var(--fall));
	}
	.dust {
		fill: var(--eh-token);
		stroke: var(--shadow-ink);
		stroke-width: 0.012;
		opacity: 0;
		animation: dust var(--slow) ease-out calc(var(--at) + var(--fall));
	}
	@keyframes fall {
		0% {
			opacity: 0;
			transform: translateY(-2.1px) scale(3.2);
		}
		25% {
			opacity: 1;
		}
	}
	@keyframes squash {
		0% {
			transform: scale(1.35, 0.6);
		}
		55% {
			transform: scale(0.88, 1.2);
		}
	}
	@keyframes close {
		0% {
			opacity: 0;
			transform: scale(2.6);
		}
		100% {
			opacity: 0.45;
		}
	}
	@keyframes shock {
		0% {
			opacity: 1;
			transform: scale(0.8);
		}
		100% {
			opacity: 0;
			transform: scale(3);
		}
	}
	@keyframes dust {
		0% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(var(--x), var(--y)) scale(1.9);
		}
	}
</style>
