<!--
	Words pointing at a place on the board while a story tells what happened there: who and what,
	with the piece's picture, in the player's colour. Above its place, below it near the top edge,
	and measured again every frame, so it stays put as the board moves.
-->
<script lang="ts">
	import { seatVar } from '../table/seats.js';
	import { boxOf } from './box.js';
	import type { Part } from './story.js';

	let { part, pace }: { part: Extract<Part, { kind: 'callout' }>; pace: number } = $props();

	function point(el: HTMLElement) {
		let raf = 0;
		const tick = () => {
			const b = boxOf(part.anchor);
			el.style.visibility = b ? 'visible' : 'hidden';
			if (b) {
				const top = document.querySelector('[data-region="board"]')?.getBoundingClientRect().top;
				const below = b.y - el.offsetHeight - 14 < (top ?? 0);
				const half = el.offsetWidth / 2;
				const x = b.x + b.w / 2;
				const at = Math.min(innerWidth - half - 6, Math.max(half + 6, x));
				el.style.left = `${at}px`;
				el.style.top = `${below ? b.y + b.h + 12 : b.y - el.offsetHeight - 12}px`;
				el.style.setProperty('--tip', `${half + x - at}px`);
				el.classList.toggle('below', below);
			}
			raf = requestAnimationFrame(tick);
		};
		tick();
		return { destroy: () => cancelAnimationFrame(raf) };
	}
</script>

<div
	class="callout"
	style:--c={seatVar(part.seat)}
	style:--in="{260 / pace}ms"
	style:--out="{Math.max(0, part.ms - 220) / pace}ms"
	use:point
>
	<span class="words">
		{#if part.img}<img src={part.img} alt="" />{/if}
		{part.text}
	</span>
</div>

<style>
	.callout {
		position: absolute;
		width: max-content;
		max-width: calc(100vw - 12px);
		white-space: nowrap;
		translate: -50% 0;
		animation:
			enter var(--in) cubic-bezier(0.3, 1.6, 0.5, 1) both,
			leave 0.2s ease-in var(--out) forwards;
	}
	.words {
		display: flex;
		align-items: center;
		gap: 0.45rem;
		border: 2px solid var(--shadow-ink);
		border-left: 0.6rem solid var(--c);
		border-radius: 0.5rem;
		background: var(--surface);
		padding: 0.25rem 0.7rem 0.25rem 0.5rem;
		color: var(--ink);
		font: 800 1.05rem/1.2 var(--font-brand);
		box-shadow: 3px 3px 0 var(--shadow-ink);
	}
	img {
		width: 2.1rem;
		height: 2.1rem;
		object-fit: contain;
	}
	/* the pointer, over the box's own edge */
	.callout::after {
		position: absolute;
		left: var(--tip, 50%);
		bottom: -7px;
		width: 12px;
		height: 12px;
		border: solid var(--shadow-ink);
		border-width: 0 2px 2px 0;
		background: var(--surface);
		content: '';
		transform: translateX(-50%) rotate(45deg);
	}
	.callout:global(.below)::after {
		top: -7px;
		bottom: auto;
		border-width: 2px 0 0 2px;
	}
	@media (max-width: 639.98px) {
		.words {
			font-size: 0.9rem;
		}
		img {
			width: 1.6rem;
			height: 1.6rem;
		}
	}
	@keyframes enter {
		0% {
			opacity: 0;
			transform: translateY(0.8rem) scale(0.6);
		}
	}
	@keyframes leave {
		100% {
			opacity: 0;
		}
	}
</style>
