<!--
	Things flying across the table, so it's plain who got what: a good from the hex that paid it to
	the player's mat, a card from the deck or another player. Each flight finds its ends when it
	starts (`from`/`to` return a point on screen, or null to skip it), arcs there and lands with a
	little bounce. A fixed layer over everything, `aria-hidden`, no pointer events; nothing at all
	under reduced motion (the mats' pills say it).
-->
<script lang="ts" module>
	export interface Point {
		x: number;
		y: number;
	}
	export interface FlightView {
		id: number;
		/** Before it sets off (ms). */
		delay: number;
		/** How long it takes (ms). Default 900. */
		duration?: number;
		from: () => Point | null;
		to: () => Point | null;
		/** A colour (a CSS value). */
		color: string;
		/** A stroked glyph on a 24-unit grid. */
		icon?: string;
		/** A picture filling the token or card (the game's painted art); wins over `icon`. */
		img?: string;
		/** Drawn as a card, not a token. */
		card?: boolean;
	}
	/** The middle of an element on screen, or null when it isn't showing. */
	export function centre(el: Element | null): Point | null {
		if (!el) return null;
		const r = el.getBoundingClientRect();
		if (!r.width || r.bottom < 0 || r.top > innerHeight) return null;
		return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
	}
</script>

<script lang="ts">
	import { MediaQuery } from 'svelte/reactivity';

	let { flights }: { flights: FlightView[] } = $props();
	const still = new MediaQuery('(prefers-reduced-motion: reduce)');

	function ease(t: number): number {
		// smooth ease-out matching the original cubic-bezier(.35,.1,.3,1) feel
		return 1 - (1 - t) * (1 - t) * (1 - t);
	}

	function lerp(a: number, b: number, t: number): number {
		return a + (b - a) * t;
	}

	function envelope(t: number): { scale: number; opacity: number } {
		if (t < 0.12) {
			const u = t / 0.12;
			return { scale: lerp(0.4, 1.15, u), opacity: u };
		}
		if (t < 0.5) {
			const u = (t - 0.12) / 0.38;
			return { scale: lerp(1.15, 1, u), opacity: 1 };
		}
		if (t < 0.9) {
			const u = (t - 0.5) / 0.4;
			return { scale: lerp(1, 0.9, u), opacity: 1 };
		}
		const u = (t - 0.9) / 0.1;
		return { scale: lerp(0.9, 0.3, u), opacity: 1 - u };
	}

	function fly(el: HTMLElement, f: FlightView) {
		let raf = 0;
		const duration = f.duration ?? 900;
		const t = setTimeout(() => {
			let lastA = f.from();
			let lastB = f.to();
			if (!lastA || !lastB) return;
			const start = performance.now();
			el.style.left = '0px';
			el.style.top = '0px';
			const tick = (now: number) => {
				const p = Math.min(1, (now - start) / duration);
				// Re-query both map/UI anchors every frame so camera pan/zoom never detaches the arc
				lastA = f.from() ?? lastA;
				lastB = f.to() ?? lastB;
				const a = lastA!;
				const b = lastB!;
				const u = ease(p);
				const dx = b.x - a.x;
				const dy = b.y - a.y;
				const lift = -Math.min(120, 40 + Math.hypot(dx, dy) * 0.15);
				// Quadratic Bezier arc with peak lift at u = 0.5 (control point at 2 * lift)
				const x = a.x + dx * u;
				const y = a.y + dy * u + 4 * u * (1 - u) * lift;
				const { scale, opacity } = envelope(p);
				el.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%) scale(${scale})`;
				el.style.opacity = String(opacity);
				if (p < 1) raf = requestAnimationFrame(tick);
			};
			raf = requestAnimationFrame(tick);
		}, f.delay);
		return {
			destroy() {
				clearTimeout(t);
				cancelAnimationFrame(raf);
			}
		};
	}
</script>

{#if !still.current}
	<div class="flights" aria-hidden="true">
		{#each flights as f (f.id)}
			<span class="thing" class:card={f.card} style="--c: {f.color}" use:fly={f}>
				{#if f.img}
					<img src={f.img} alt="" />
				{:else if f.icon}
					<svg viewBox="0 0 24 24"><path d={f.icon} /></svg>
				{/if}
			</span>
		{/each}
	</div>
{/if}

<style>
	.flights {
		position: fixed;
		inset: 0;
		z-index: 40;
		pointer-events: none;
		overflow: hidden;
	}
	.thing {
		position: absolute;
		left: -100px;
		top: -100px;
		display: grid;
		width: 1.9rem;
		height: 1.9rem;
		place-items: center;
		border-radius: 999px;
		background: var(--c);
		box-shadow:
			0 0 0 2px var(--surface),
			var(--shadow-float);
		opacity: 0;
	}
	.thing img {
		width: 100%;
		height: 100%;
		border-radius: inherit;
		object-fit: cover;
	}
	.thing.card {
		width: 1.6rem;
		height: 2.2rem;
		border-radius: 0.3rem;
	}
	.thing svg {
		width: 1.25rem;
		height: 1.25rem;
		fill: none;
		stroke: white;
		stroke-width: 2.4;
		stroke-linejoin: round;
		stroke-linecap: round;
	}
</style>
