<!--
	A roll's production on the board (`events.svelte.ts`): over each hex that paid, one chip per
	seat it paid, in that seat's colour with the goods' glyphs and counts ("+2 🌲"). Chips come in
	seat by seat (`delay`), hold for the beat (`hold`), then rise a little and fade; under reduced motion they just appear, and go when the table drops them. Drawn in the board's
	`over` layer, in board units; decoration only (the log says it in words).
-->
<script lang="ts">
	import type { Geometry } from './Board.types.js';
	import type { Yield } from './events.svelte.js';
	import { GOOD_VARS, RESOURCE_ICONS } from './art.js';

	interface Props {
		geo: Geometry;
		yields: (Yield & { id: number; delay: number; hold: number })[];
	}
	let { geo, yields }: Props = $props();

	/** Chips stack upward from the hex's token when a hex paid several seats. */
	const placed = $derived.by(() => {
		const per = new Map<number, number>();
		return yields.map((y) => {
			const i = per.get(y.hex) ?? 0;
			per.set(y.hex, i + 1);
			// each good's slot is sized from its number, so the glyph never covers the digits
			let w = 0.14;
			const goods = y.counts.flatMap((n, g) => {
				if (!n) return [];
				const tw = 0.11 * `+${n}`.length;
				const slot = { g, n, x: w, cx: w + tw + 0.16 };
				w += tw + 0.34;
				return [slot];
			});
			w += 0.04;
			return {
				...y,
				i,
				w,
				goods: goods.map((s) => ({ ...s, x: s.x - w / 2, cx: s.cx - w / 2 })),
				hex: geo.map.hexes[y.hex]
			};
		});
	});
</script>

<g class="yields" aria-hidden="true" pointer-events="none">
	{#each placed as y (y.id)}
		<g transform="translate({y.hex.x} {y.hex.y - 0.5 - y.i * 0.42})">
			<g
				class="chip"
				style="animation-delay: {y.delay + y.i * 90}ms; animation-duration: {y.hold}ms"
			>
				<rect
					x={-y.w / 2}
					y="-0.17"
					width={y.w}
					height="0.34"
					rx="0.17"
					fill="var(--seat-{y.seat})"
					stroke="var(--eh-token)"
					stroke-width="0.03"
				/>
				{#each y.goods as { g, n, x, cx } (g)}
					<text {x} y="0.075" class="n" fill="var(--on-seat-{y.seat})">+{n}</text>
					<circle
						{cx}
						cy="0"
						r="0.12"
						fill="var({GOOD_VARS[g]})"
						stroke="var(--eh-token)"
						stroke-width="0.02"
					/>
					{#if g < RESOURCE_ICONS.length}
						<g
							transform="translate({cx - 0.084} -0.084) scale(0.007)"
							fill="none"
							stroke="white"
							stroke-width="2.6"
							stroke-linejoin="round"
							stroke-linecap="round"
						>
							<path d={RESOURCE_ICONS[g]} />
						</g>
					{/if}
				{/each}
			</g>
		</g>
	{/each}
</g>

<style>
	.n {
		font-size: 0.2px;
		font-weight: 800;
	}
	.chip {
		animation: rise 2.2s ease-out both;
	}
	@keyframes rise {
		0% {
			opacity: 0;
			transform: translateY(0.25px) scale(0.7);
		}
		6% {
			opacity: 1;
			transform: translateY(0) scale(1.08);
		}
		10% {
			transform: scale(1);
		}
		90% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translateY(-0.35px);
		}
	}
	/* reduced motion: shown in place, then gone (no rise, no fade) */
	@media (prefers-reduced-motion: reduce) {
		.chip {
			animation: none;
		}
	}
</style>
