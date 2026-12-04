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

	function fly(el: HTMLElement, f: FlightView) {
		let anim: Animation | null = null;
		const t = setTimeout(() => {
			const a = f.from();
			const b = f.to();
			if (!a || !b) return;
			const dx = b.x - a.x;
			const dy = b.y - a.y;
			// an arc: up a little, then down onto the mat
			const lift = -Math.min(120, 40 + Math.hypot(dx, dy) * 0.15);
			el.style.left = `${a.x}px`;
			el.style.top = `${a.y}px`;
			anim = el.animate(
				[
					{ transform: 'translate(-50%, -50%) scale(0.4)', opacity: 0, offset: 0 },
					{ transform: 'translate(-50%, -50%) scale(1.15)', opacity: 1, offset: 0.12 },
					{
						transform: `translate(calc(-50% + ${dx * 0.5}px), calc(-50% + ${dy * 0.5 + lift}px)) scale(1)`,
						opacity: 1,
						offset: 0.5
					},
					{
						transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0.9)`,
						opacity: 1,
						offset: 0.9
					},
					{
						transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0.3)`,
						opacity: 0,
						offset: 1
					}
				],
				{ duration: f.duration ?? 900, easing: 'cubic-bezier(.35,.1,.3,1)', fill: 'both' }
			);
		}, f.delay);
		return {
			destroy() {
				clearTimeout(t);
				anim?.cancel();
			}
		};
	}
</script>

{#if !still.current}
	<div class="flights" aria-hidden="true">
		{#each flights as f (f.id)}
			<span class="thing" class:card={f.card} style="--c: {f.color}" use:fly={f}>
				{#if f.icon}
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
