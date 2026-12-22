<!--
	Draws what a table's `Director` is playing (docs/motion.md), over the whole table: the focus
	(everything dimmed but the acting player's card, the step's anchors and the bar), stamps and
	rings on lots, paper confetti, pieces flying between anchors, and each seat's tag over its
	score. Every anchor is measured again each frame, so motion stays on its lot or card when the
	board pans or zooms. A fixed layer: no taps, `aria-hidden` (the bar's caption says it all).
-->
<script lang="ts" module>
	export interface Box {
		x: number;
		y: number;
		w: number;
		h: number;
	}
	/**
	 * The first of `selectors` with an element on screen, as a box in the viewport. With `clamp`,
	 * an element its table region (`data-region`, the board) has scrolled out of view still counts,
	 * pulled in to that region's nearest edge: a coin from a lot off the phone's screen starts there.
	 */
	export function boxOf(selectors: readonly string[] | string, clamp = false): Box | null {
		for (const s of typeof selectors === 'string' ? [selectors] : selectors) {
			for (const el of document.querySelectorAll(s)) {
				const r = el.getBoundingClientRect();
				if (!r.width || !r.height) continue;
				const region = el.closest('[data-region]')?.getBoundingClientRect();
				if (clamp && region) {
					const cx = Math.min(region.right - 16, Math.max(region.left + 16, r.left + r.width / 2));
					const cy = Math.min(region.bottom - 16, Math.max(region.top + 16, r.top + r.height / 2));
					return { x: cx - r.width / 2, y: cy - r.height / 2, w: r.width, h: r.height };
				}
				if (r.bottom < 0 || r.right < 0 || r.top > innerHeight || r.left > innerWidth) continue;
				if (
					region &&
					(r.bottom < region.top ||
						r.top > region.bottom ||
						r.right < region.left ||
						r.left > region.right)
				)
					continue;
				return { x: r.left, y: r.top, w: r.width, h: r.height };
			}
		}
		return null;
	}
</script>

<script lang="ts">
	import type { Director, Live, Tag } from './director.svelte.js';
	import { seeded } from './story.js';

	let { director }: { director: Director } = $props();

	const seatVar = (seat: number) => `var(--seat-${seat % 8})`;

	// ---- the focus: one loop, while a step with a seat plays --------------------------------------

	let holes = $state<Box[]>([]);
	const focusing = $derived(director.step !== null && director.step.seat !== null);
	$effect(() => {
		const step = director.step;
		if (!step || step.seat === null) {
			holes = [];
			return;
		}
		const anchors = [`[data-mat-seat="${step.seat}"]`, '[data-region="bar"]', ...step.focus];
		let raf = 0;
		const tick = () => {
			holes = anchors.map((a) => boxOf(a)).filter((b): b is Box => b !== null);
			raf = requestAnimationFrame(tick);
		};
		tick();
		return () => cancelAnimationFrame(raf);
	});

	// ---- the parts: each drives itself, measured every frame ------------------------------------

	function follow(el: HTMLElement, place: (b: Box) => void, anchor: string | readonly string[]) {
		let raf = 0;
		let last: Box | null = null;
		const tick = () => {
			last = boxOf(anchor) ?? last;
			if (last) place(last);
			el.style.visibility = last ? 'visible' : 'hidden';
			raf = requestAnimationFrame(tick);
		};
		tick();
		return () => cancelAnimationFrame(raf);
	}

	function stamp(el: HTMLElement, a: { anchor: string; delay: number; pace: number }) {
		const stop = follow(
			el,
			(b) => {
				el.style.left = `${b.x - 4}px`;
				el.style.top = `${b.y - 4}px`;
				el.style.width = `${b.w + 8}px`;
				el.style.height = `${b.h + 8}px`;
			},
			a.anchor
		);
		el.animate(
			[
				{ opacity: 0, transform: 'scale(1.7) rotate(-10deg)' },
				{ opacity: 1, transform: 'scale(1) rotate(0)', offset: 0.35 },
				{ opacity: 1, offset: 0.75 },
				{ opacity: 0, transform: 'scale(1.04)' }
			],
			{ duration: 1050 / a.pace, delay: a.delay / a.pace, fill: 'both', easing: 'ease-out' }
		);
		return { destroy: stop };
	}

	function confetti(el: HTMLElement, a: { anchor: string; seed: string; pace: number }) {
		const stop = follow(
			el,
			(b) => {
				el.style.left = `${b.x + b.w / 2}px`;
				el.style.top = `${b.y + b.h / 2}px`;
			},
			a.anchor
		);
		const r = seeded(a.seed);
		for (const piece of el.children) {
			const ang = -Math.PI / 2 + (r() - 0.5) * 2.6;
			const v = 90 + r() * 150;
			const x = Math.cos(ang) * v;
			const y = Math.sin(ang) * v;
			(piece as HTMLElement).animate(
				[
					{ opacity: 1, transform: 'translate(0,0) rotate(0)' },
					{
						opacity: 1,
						transform: `translate(${x}px,${y}px) rotate(${r() * 360}deg)`,
						offset: 0.35
					},
					{ opacity: 0, transform: `translate(${x * 1.4}px,${y + 220}px) rotate(${r() * 720}deg)` }
				],
				{ duration: (2000 + r() * 600) / a.pace, fill: 'both', easing: 'cubic-bezier(.2,.7,.4,1)' }
			);
		}
		return { destroy: stop };
	}

	function fly(el: HTMLElement, a: { from: string[]; to: string[]; pace: number }) {
		const ms = 900 / a.pace;
		let raf = 0;
		let A = boxOf(a.from, true);
		let B = boxOf(a.to, true);
		const start = performance.now();
		const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
		const tick = (now: number) => {
			A = boxOf(a.from, true) ?? A;
			B = boxOf(a.to, true) ?? B;
			if (!A || !B) {
				el.style.opacity = '0';
				return;
			}
			const p = Math.min(1, (now - start) / ms);
			const u = ease(p);
			const ax = A.x + A.w / 2;
			const ay = A.y + A.h / 2;
			const bx = B.x + B.w / 2;
			const by = B.y + B.h / 2;
			const lift = -Math.min(110, 36 + Math.hypot(bx - ax, by - ay) * 0.15);
			const x = ax + (bx - ax) * u;
			const y = ay + (by - ay) * u + 4 * u * (1 - u) * lift;
			// lifts off, flies a little bigger, lands with a squash
			const s = p < 0.15 ? 0.7 + p * 3 : p > 0.88 ? 1 - (p - 0.88) * 1.6 : 1.15;
			const squash = p > 0.88 ? `scale(${1 + (p - 0.88) * 2}, ${1 - (p - 0.88) * 2.4})` : '';
			el.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%) scale(${s}) ${squash}`;
			el.style.opacity = p >= 1 ? '0' : '1';
			if (p < 1) raf = requestAnimationFrame(tick);
		};
		raf = requestAnimationFrame(tick);
		return { destroy: () => cancelAnimationFrame(raf) };
	}

	function tag(el: HTMLElement, t: Tag) {
		const stop = follow(
			el,
			(b) => {
				el.style.left = `${b.x + b.w + 4}px`;
				el.style.top = `${b.y + b.h / 2}px`;
				el.style.minWidth = `${b.w + 8}px`;
			},
			t.anchor
		);
		el.animate(
			[
				{ transform: 'translate(-100%, -50%) scale(.6) rotate(-6deg)', opacity: 0 },
				{ transform: 'translate(-100%, -50%) scale(1.12) rotate(-3deg)', opacity: 1, offset: 0.5 },
				{ transform: 'translate(-100%, -50%) scale(1) rotate(-2deg)', opacity: 1 }
			],
			{ duration: 320, fill: 'both', easing: 'ease-out' }
		);
		return { destroy: stop };
	}

	const CONFETTI = 40;
	const tags = $derived(Object.entries(director.tags).map(([seat, t]) => ({ seat: +seat, t })));
	const pieceOf = (l: Live) => l.part;
</script>

<div class="motion" aria-hidden="true">
	{#if focusing}
		<svg class="dim" width="100%" height="100%">
			<defs>
				<mask id="motion-focus">
					<rect width="100%" height="100%" fill="white" />
					{#each holes as h, i (i)}
						<rect x={h.x - 4} y={h.y - 4} width={h.w + 8} height={h.h + 8} rx="10" fill="black" />
					{/each}
				</mask>
			</defs>
			<rect width="100%" height="100%" class="veil" mask="url(#motion-focus)" />
		</svg>
	{/if}

	{#each director.live as l (l.id)}
		{@const p = pieceOf(l)}
		{#if p.kind === 'stamp'}
			<div
				class="stamp"
				style:--c={seatVar(p.seat)}
				use:stamp={{ anchor: p.anchor, delay: 0, pace: director.pace }}
			></div>
		{:else if p.kind === 'ring'}
			{#each p.anchors as anchor, k (anchor)}
				<div
					class="stamp ring"
					style:--c={seatVar(p.seat)}
					use:stamp={{ anchor, delay: k * 110, pace: director.pace }}
				></div>
			{/each}
		{:else if p.kind === 'confetti'}
			<div class="burst" use:confetti={{ anchor: p.anchor, seed: l.step, pace: director.pace }}>
				{#each { length: CONFETTI } as _, k (k)}
					<i style:--c={k % 6 < 4 ? seatVar(k % 6) : k % 6 === 4 ? 'var(--surface)' : 'var(--rule)'}
					></i>
				{/each}
			</div>
		{:else if p.kind === 'fly'}
			<div
				class="thing"
				class:card={p.card}
				class:pic={!!p.img}
				style:--c={seatVar(p.seat)}
				style:--on-seat="var(--on-seat-{p.seat % 8})"
				use:fly={{ from: p.from, to: p.to, pace: director.pace }}
			>
				{#if p.img}
					<img src={p.img} alt="" />
				{:else if p.icon}
					<svg viewBox="0 0 24 24"><path d={p.icon} /></svg>
				{/if}
			</div>
		{/if}
	{/each}

	{#each tags as { seat, t } (seat)}
		{#key t.id}
			<span
				class="tag"
				style:--lit-tag="var(--seat-tag-{seat % 8})"
				style:--lit-ink="var(--on-seat-{seat % 8})"
				use:tag={t}
			>
				{t.text}
			</span>
		{/key}
	{/each}
</div>

<style>
	.motion {
		position: fixed;
		inset: 0;
		z-index: 40;
		pointer-events: none;
		overflow: hidden;
	}
	.dim {
		position: absolute;
		inset: 0;
		animation: fade 0.25s ease-out both;
	}
	.veil {
		fill: var(--night);
		fill-opacity: 0.42;
	}
	@keyframes fade {
		from {
			opacity: 0;
		}
	}
	.stamp {
		position: absolute;
		border-radius: 0.45rem;
		border: 3px solid var(--c);
		box-shadow: 3px 3px 0 var(--shadow-ink);
		opacity: 0;
	}
	.ring {
		border-width: 3px;
		box-shadow:
			0 0 0 2px var(--surface),
			3px 3px 0 2px var(--shadow-ink);
	}
	.burst {
		position: absolute;
		width: 0;
		height: 0;
	}
	.burst i {
		position: absolute;
		width: 10px;
		height: 15px;
		margin: -7px 0 0 -5px;
		background: var(--c);
		border: 1px solid var(--shadow-ink);
		opacity: 0;
	}
	.thing {
		position: absolute;
		left: 0;
		top: 0;
		display: grid;
		width: 1.9rem;
		height: 1.9rem;
		place-items: center;
		border-radius: 999px;
		background: var(--c);
		border: 2px solid var(--shadow-ink);
		box-shadow: 3px 3px 0 var(--shadow-ink);
		opacity: 0;
	}
	.thing.pic {
		width: 2.6rem;
		height: 2.6rem;
		border-radius: 0.4rem;
		background: var(--surface);
		overflow: hidden;
	}
	.thing.card {
		width: 2rem;
		height: 2.7rem;
		border-radius: 0.35rem;
	}
	.thing img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.thing svg {
		width: 1.2rem;
		height: 1.2rem;
		fill: none;
		stroke: var(--on-seat, white);
		stroke-width: 2.4;
		stroke-linejoin: round;
		stroke-linecap: round;
	}
	.tag {
		position: absolute;
		left: 0;
		top: 0;
		box-sizing: border-box;
		padding: 0.15rem 0.45rem;
		text-align: right;
		white-space: nowrap;
		font: 800 0.9rem/1.2 var(--font-brand);
		border-radius: 0.4rem;
		background: var(--lit-tag);
		color: var(--lit-ink);
		border: 2px solid var(--shadow-ink);
		box-shadow: 2px 2px 0 var(--shadow-ink);
	}
</style>
