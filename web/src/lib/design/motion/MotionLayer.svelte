<!--
	Draws what a table's `Director` is playing (docs/motion.md), over the whole table: the focus
	(everything dimmed but the acting player's card, the step's anchors and the bar), stamps and
	rings on lots, paper confetti, pieces flying between anchors, and each seat's tag over its
	score. Every anchor is measured again each frame, so motion stays on its lot or card when the
	board pans or zooms. A fixed layer: no taps, `aria-hidden` (the bar's caption says it all).
-->
<script lang="ts">
	import type { Director, Live, Tag } from './director.svelte.js';
	import Callout from './Callout.svelte';
	import Receipt from './Receipt.svelte';
	import { boxOf, type Box } from './box.js';
	import { seeded } from './story.js';
	import { placeTag, type Written } from './tag-place.js';

	/** `dim`: false when the table lights what is told on its own board, which the dimmer would darken. */
	let { director, dim = true }: { director: Director; dim?: boolean } = $props();

	const seatVar = (seat: number) => `var(--seat-${seat % 8})`;

	// ---- the focus: one loop, while a step with a seat plays --------------------------------------

	/** `round`: an anchor marked `data-round` (a hex, a corner) is lit as a circle. */
	let holes = $state<(Box & { round: boolean })[]>([]);
	const focusing = $derived(dim && director.step !== null && director.step.seat !== null);
	$effect(() => {
		const step = director.step;
		if (!dim || !step || step.seat === null) {
			holes = [];
			return;
		}
		const anchors = [`[data-mat-seat="${step.seat}"]`, '[data-region="bar"]', ...step.focus];
		let raf = 0;
		const tick = () => {
			holes = anchors.flatMap((a) => {
				const b = boxOf(a);
				return b ? [{ ...b, round: !!document.querySelector(a)?.hasAttribute('data-round') }] : [];
			});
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

	const FLY_MS = 900;
	const HANG = 0.36;
	interface Flight {
		from: string[];
		to: string[];
		pace: number;
		card: boolean;
		ms?: number;
		hang?: number;
		slot?: number;
	}

	/**
	 * A card lifts off its place face up, hangs so it can be read, then glides to its owner and
	 * settles at the size of what it lands on. `t` is 0..1, `hang` the share of it spent hanging;
	 * `s` its size, `u` how far along, `turn` its tilt.
	 */
	function glide(t: number, hang: number, lift: number, dx: number, size: number) {
		if (t < hang) {
			const k = 1 - (1 - Math.min(1, t / lift)) ** 3;
			// it breathes while it waits, so it never looks stuck
			const sway = Math.sin(((t - lift) / hang) * Math.PI * 2) * (t > lift ? 1 : 0);
			return { u: 0, rise: k, s: 0.3 + k * 0.75, turn: (1 - k) * -14 + sway };
		}
		const k = (t - hang) / (1 - hang);
		const u = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
		const swell = Math.sin(Math.PI * k) * 0.12;
		return {
			u,
			rise: 1 - u,
			s: 1.05 + (size - 1.05) * u + swell,
			turn: Math.sin(k * Math.PI) * Math.sign(dx) * 9
		};
	}

	function fly(el: HTMLElement, a: Flight) {
		const full = a.ms ?? FLY_MS;
		const ms = full / a.pace;
		const hang = a.hang === undefined ? HANG : a.hang / full;
		const lift = Math.min(hang, 320 / full) || 0.001;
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
			const w = el.offsetWidth;
			const ax = A.x + A.w / 2 + (a.card ? (a.slot ?? 0) * w : 0);
			const ay = A.y + A.h / 2;
			const bx = B.x + B.w / 2;
			const by = B.y + B.h / 2;
			if (a.card) {
				const size = Math.max(0.5, Math.min(1.05, B.w / w));
				const f = glide(p, hang, lift, bx - ax, size);
				const arc = -4 * f.u * (1 - f.u) * Math.min(80, Math.hypot(bx - ax, by - ay) * 0.16);
				const cx = ax + (bx - ax) * f.u;
				const cy = ay + (by - ay) * f.u - f.rise * 26 + arc;
				el.style.transform = `translate3d(${cx}px, ${cy}px, 0) translate(-50%, -50%) rotate(${f.turn}deg) scale(${f.s})`;
				el.style.opacity = p >= 1 ? '0' : String(Math.min(1, (p * full) / 110));
				if (p < 1) raf = requestAnimationFrame(tick);
				return;
			}
			const rise = -Math.min(110, 36 + Math.hypot(bx - ax, by - ay) * 0.15);
			const x = ax + (bx - ax) * u;
			const y = ay + (by - ay) * u + 4 * u * (1 - u) * rise;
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

	/** The boxes of everything readable on a card: its words, figures and pictures. */
	function written(card: Element, mine: boolean, figure: Box): Written[] {
		const out: Written[] = [];
		const range = document.createRange();
		const walk = document.createTreeWalker(card, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
		for (let n = walk.nextNode(); n; n = walk.nextNode()) {
			let r: DOMRect;
			if (n instanceof Text) {
				// words only a screen reader gets are clipped to a dot
				if (!n.data.trim() || (n.parentElement?.offsetWidth ?? 9) < 3) continue;
				range.selectNodeContents(n);
				r = range.getBoundingClientRect();
			} else if (n instanceof HTMLImageElement || n instanceof SVGSVGElement) {
				r = n.getBoundingClientRect();
			} else continue;
			// a line's box has blank paper above and below its letters
			const blank = n instanceof Text ? r.height * 0.2 : 0;
			// a picture that fills the card is its ground, not something to read
			const c = card.getBoundingClientRect();
			if (r.width && r.height && r.width * r.height < c.width * c.height * 0.6)
				out.push({
					x: r.x,
					y: r.y + blank,
					w: r.width,
					h: r.height - 2 * blank,
					// the first words on a card are its name
					dear:
						!mine ||
						(n instanceof Text && !out.some((b) => b.dear)) ||
						(r.x < figure.x + figure.w - 1 &&
							r.right > figure.x + 1 &&
							r.y < figure.y + figure.h - 1 &&
							r.bottom > figure.y + 1)
				});
		}
		return out;
	}

	/** Where each seat's tag sits, from its score: a number that grows doesn't hop about. */
	const placed: Record<number, { dx: number; dy: number }> = {};

	/** Beside the score, clear of the name and the total; looked for again a few times a second. */
	function tag(el: HTMLElement, t: { tag: Tag; seat: number }) {
		let frame = 0;
		const stop = follow(
			el,
			(b) => {
				if (frame++ % 20 === 0) {
					const card = document.querySelector(`[data-mat-seat="${t.seat}"]`);
					const c = card?.getBoundingClientRect();
					const size = { w: el.offsetWidth, h: el.offsetHeight };
					const at = placeTag(
						b,
						c ? { x: c.x, y: c.y, w: c.width, h: c.height } : b,
						[...document.querySelectorAll('[data-mat-seat]')].flatMap((k) =>
							written(k, k === card, b)
						),
						size,
						{ w: innerWidth, h: innerHeight },
						placed[t.seat]
					);
					placed[t.seat] = { dx: at.x - b.x, dy: at.y - b.y };
				}
				el.style.left = `${b.x + placed[t.seat].dx}px`;
				el.style.top = `${b.y + placed[t.seat].dy}px`;
			},
			t.tag.anchor
		);
		el.animate(
			[
				{ transform: 'scale(.6) rotate(-6deg)', opacity: 0 },
				{ transform: 'scale(1.12) rotate(-2deg)', opacity: 1, offset: 0.5 },
				{ transform: 'none', opacity: 1 }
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
						<rect
							x={h.x - 4}
							y={h.y - 4}
							width={h.w + 8}
							height={h.h + 8}
							rx={h.round ? h.h : 10}
							fill="black"
						/>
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
					class="stamp around"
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
		{:else if p.kind === 'callout'}
			<Callout part={p} pace={director.pace} />
		{:else if p.kind === 'fly'}
			<div
				class="thing"
				class:card={p.card}
				class:wide={p.card && p.wide}
				class:pic={!!p.img && !p.bare}
				class:bare={p.bare}
				style:--c={seatVar(p.seat)}
				style:--on-seat="var(--on-seat-{p.seat % 8})"
				use:fly={{
					from: p.from,
					to: p.to,
					pace: director.pace,
					card: !!p.card,
					ms: p.ms,
					hang: p.hang,
					slot: p.slot
				}}
			>
				{#if p.img}
					<img src={p.img} alt="" />
				{:else if p.icon}
					<svg viewBox="0 0 24 24"><path d={p.icon} /></svg>
				{/if}
			</div>
		{/if}
	{/each}

	{#each Object.values(director.receipts) as r (r.seat)}<Receipt receipt={r} />{/each}

	{#each tags as { seat, t } (seat)}
		{#key t.id}
			<span
				class="tag"
				style:--lit-tag="var(--seat-tag-{seat % 8})"
				style:--lit-ink="var(--on-seat-{seat % 8})"
				use:tag={{ tag: t, seat }}
			>
				{t.text}{#if t.why}<span class="why">{t.why}</span>{/if}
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
	.around {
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
	/* the card itself, edged in its owner's colour */
	.thing.card.pic {
		width: 3.4rem;
		height: 4.6rem;
		border: 3px solid var(--c);
		border-radius: 0.55rem;
		box-shadow:
			0 0 0 1.5px var(--surface),
			0 10px 20px 2px color-mix(in srgb, var(--shadow-ink) 50%, transparent);
	}
	@media (max-width: 639.98px) {
		.thing.card.pic {
			width: 2.6rem;
			height: 3.5rem;
		}
	}
	.thing.card.wide {
		width: 5.4rem;
		height: 3.6rem;
	}
	@media (max-width: 639.98px) {
		.thing.card.wide {
			width: 3.9rem;
			height: 2.6rem;
		}
	}
	.thing img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	/* a figure of the board (the robber) crossing it */
	.thing.bare {
		width: 3.4rem;
		height: 3.4rem;
		border: 0;
		background: none;
		box-shadow: none;
		filter: drop-shadow(4px 5px 0 rgb(0 0 0 / 0.45));
	}
	.thing.bare img {
		object-fit: contain;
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
	.why {
		margin-left: 0.3rem;
		font: 700 0.75rem/1 var(--font-sans);
	}
</style>
