<!--
	Words pointing at a place on the board while a story tells what happened there: who and what,
	with the piece's picture, in the player's colour. Above its place, below it near the top edge,
	and measured again every frame, so it stays put as the board moves.
-->
<script lang="ts">
	import { litStyle } from '../table/seats.js';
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
	class:pictured={!!part.img}
	style="{litStyle(part.seat)}; --in: {260 / pace}ms; --out: {Math.max(0, part.ms - 220) / pace}ms"
	use:point
>
	<span class="words pop-tag">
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
		padding: 0.3rem 0.95rem;
		font-size: 1.05rem;
		line-height: 1.4;
	}
	/* the piece, on a disc of paper at the tag's end */
	.pictured .words {
		padding-left: 2.8rem;
	}
	img {
		position: absolute;
		top: 50%;
		left: -0.35rem;
		translate: 0 -50%;
		box-sizing: border-box;
		width: 2.7rem;
		height: 2.7rem;
		border-radius: 999px;
		background: var(--surface);
		padding: 0.3rem;
		box-shadow: 0 0 0 2px var(--lit-tag);
		object-fit: contain;
	}
	/* the pointer, in the tag's colour */
	.callout::after {
		position: absolute;
		left: var(--tip, 50%);
		bottom: -8px;
		border: 8px solid transparent;
		border-top-color: var(--lit-tag);
		border-bottom-width: 0;
		content: '';
		transform: translateX(-50%);
	}
	.callout:global(.below)::after {
		top: -8px;
		bottom: auto;
		border-top-width: 0;
		border-bottom: 8px solid var(--lit-tag);
	}
	@media (max-width: 639.98px) {
		.words {
			font-size: 0.9rem;
		}
		.pictured .words {
			padding-left: 2.3rem;
		}
		img {
			width: 2.2rem;
			height: 2.2rem;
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
