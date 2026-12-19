<!--
	Tracks a `[data-tut="<id>"]` element anywhere in the table (HTML controls or pan/zoom SVG board)
	and draws a dimmed backdrop with a cutout and pulsing highlight ring. Pointer events pass
	straight through so the learner interacts with the real board/button underneath.
-->
<script lang="ts">
	export interface TargetRect {
		x: number;
		y: number;
		w: number;
		h: number;
	}

	interface Props {
		target: string | null;
		/** Dim the surrounding screen while spotlighting (`explain` steps or focused actions). */
		dim?: boolean;
		/** Reported live rect so CoachCard can anchor beside it. */
		rect?: TargetRect | null;
	}

	let { target, dim = true, rect = $bindable<TargetRect | null>(null) }: Props = $props();

	let vw = $state(0);
	let vh = $state(0);

	$effect(() => {
		const id = target;
		if (!id) {
			rect = null;
			return;
		}
		let raf = 0;
		const measure = () => {
			vw = window.innerWidth;
			vh = window.innerHeight;
			const nodes = document.querySelectorAll(`[data-tut="${CSS.escape(id)}"]`);
			let found: TargetRect | null = null;
			for (const el of nodes) {
				const r = el.getBoundingClientRect();
				// Vertical/horizontal SVG <line> elements have 0 width or 0 height in getBoundingClientRect().
				if (r.width > 0 || r.height > 0) {
					const minSize = 14;
					const w = Math.max(r.width, minSize);
					const h = Math.max(r.height, minSize);
					const x = r.left - (w - r.width) / 2;
					const y = r.top - (h - r.height) / 2;
					found = { x, y, w, h };
					break;
				}
			}
			if (found) {
				if (
					!rect ||
					Math.abs(rect.x - found.x) > 0.5 ||
					Math.abs(rect.y - found.y) > 0.5 ||
					Math.abs(rect.w - found.w) > 0.5 ||
					Math.abs(rect.h - found.h) > 0.5
				) {
					rect = found;
				}
			} else {
				rect = null;
			}
			raf = requestAnimationFrame(measure);
		};
		raf = requestAnimationFrame(measure);
		return () => cancelAnimationFrame(raf);
	});

	const pad = 8;
	const box = $derived(
		rect
			? {
					x: Math.max(4, rect.x - pad),
					y: Math.max(4, rect.y - pad),
					w: rect.w + pad * 2,
					h: rect.h + pad * 2
				}
			: null
	);
</script>

{#if box && vw > 0 && vh > 0}
	<div class="spotlight" aria-hidden="true">
		<svg width={vw} height={vh} viewBox="0 0 {vw} {vh}">
			{#if dim}
				<defs>
					<mask id="tut-spotlight-mask">
						<rect width={vw} height={vh} fill="white" />
						<rect x={box.x} y={box.y} width={box.w} height={box.h} rx="14" fill="black" />
					</mask>
				</defs>
				<rect
					width={vw}
					height={vh}
					fill="rgba(10, 12, 16, 0.42)"
					mask="url(#tut-spotlight-mask)"
				/>
			{/if}
			<rect x={box.x} y={box.y} width={box.w} height={box.h} rx="14" class="ring-pulse" />
			<rect x={box.x} y={box.y} width={box.w} height={box.h} rx="14" class="ring" />
		</svg>
	</div>
{/if}

<style>
	.spotlight {
		position: fixed;
		inset: 0;
		z-index: 40;
		pointer-events: none;
	}
	svg {
		display: block;
		width: 100%;
		height: 100%;
	}
	.ring {
		fill: none;
		stroke: var(--accent, #f5b942);
		stroke-width: 3;
		filter: drop-shadow(0 0 8px rgba(245, 185, 66, 0.65));
	}
	.ring-pulse {
		fill: none;
		stroke: var(--accent, #f5b942);
		stroke-width: 8;
		opacity: 0.3;
		animation: tut-pulse 1.3s ease-in-out infinite alternate;
	}
	@keyframes tut-pulse {
		from {
			opacity: 0.15;
			stroke-width: 5;
		}
		to {
			opacity: 0.45;
			stroke-width: 11;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.ring-pulse {
			animation: none;
		}
	}
</style>
