<!--
	What one player got from what just happened: the things themselves, tucked under the edge of
	their card where they landed, each with how many on it in the player's colour. It hangs off the
	card toward the board, wherever the card sits (a thing still on its way, `n: 0`, keeps its place
	unseen, so the card in the air lands exactly on it: `data-got`), and stays until the story is over, so who got what
	can be compared at a glance. No box and no words: the pictures are the ones on the board.
-->
<script lang="ts">
	import { litStyle } from '../table/seats.js';
	import { boxOf } from './box.js';
	import type { Receipt } from './director.svelte.js';

	let { receipt }: { receipt: Receipt } = $props();

	/** What nothing else on screen shows already (your goods change in your hand). */
	const items = $derived(receipt.items.filter((it) => !it.on || !boxOf(it.on)));

	function hang(el: HTMLElement) {
		let raf = 0;
		const keep = (v: number, size: number, max: number) => Math.max(6, Math.min(max - size - 6, v));
		const tick = () => {
			const b = boxOf(receipt.anchor);
			const board = document.querySelector('[data-region="board"]')?.getBoundingClientRect();
			el.style.visibility = b ? 'visible' : 'hidden';
			if (b && board) {
				const w = el.offsetWidth;
				const h = el.offsetHeight;
				// a phone's cards sit in a grid: over its own card's end, never on a neighbour
				const small = innerWidth < 640 && b.y + b.h <= board.top + 8;
				// by the card's far end: the board's own corner sits under the first card
				let x = b.x + b.w - w - (small ? 3 : 10);
				let y = b.y + b.h / 2 - h / 2;
				if (small) y = b.y + b.h - h - 3;
				else if (b.x + b.w <= board.left + 8) x = b.x + b.w + 2;
				else if (b.x >= board.right - 8) x = b.x - w + 10;
				else if (b.y >= board.bottom - 8) y = b.y - h + 6;
				else y = b.y + b.h - 10;
				el.style.left = `${keep(x, w, innerWidth)}px`;
				el.style.top = `${keep(y, h, innerHeight)}px`;
			}
			raf = requestAnimationFrame(tick);
		};
		tick();
		return { destroy: () => cancelAnimationFrame(raf) };
	}
</script>

{#if items.length}
	<div class="receipt" style={litStyle(receipt.seat)} use:hang>
		<!-- by place: the same thing can be won and lost at once -->
		{#each items as it, i (i)}
			<span
				class="item"
				class:lost={it.n < 0}
				class:coming={it.n === 0}
				data-got="{receipt.seat}-{it.name}"
				style:--tilt="{(i - (items.length - 1) / 2) * 3}deg"
			>
				<img src={it.img} alt="" />
				{#if it.n}{#key it.n}<b class="n">{it.n > 0 ? '+' : '−'}{Math.abs(it.n)}</b>{/key}{/if}
			</span>
		{/each}
	</div>
{/if}

<style>
	.receipt {
		position: absolute;
		display: flex;
		width: max-content;
		align-items: flex-start;
		gap: 0.5rem;
		padding-bottom: 0.6rem;
	}
	.item {
		position: relative;
		rotate: var(--tilt);
	}
	img {
		display: block;
		width: 2.7rem;
		height: 3.6rem;
		border: 2px solid var(--lit);
		border-radius: 0.45rem;
		background: var(--surface);
		box-shadow:
			0 0 0 1.5px var(--surface),
			0 6px 14px 1px color-mix(in srgb, var(--shadow-ink) 45%, transparent);
		object-fit: cover;
	}
	.n {
		position: absolute;
		bottom: -0.65rem;
		left: 50%;
		min-width: 1.9rem;
		border-radius: 999px;
		background: var(--lit-tag);
		padding: 0 0.35rem;
		color: var(--lit-ink);
		box-shadow: 0 0 0 2px var(--surface);
		font: 800 1.1rem/1.5rem var(--font-brand);
		font-variant-numeric: tabular-nums;
		text-align: center;
		translate: -50% 0;
		animation: bump 0.34s cubic-bezier(0.3, 1.7, 0.5, 1) both;
	}
	.item:not(.coming) {
		animation: land 0.36s cubic-bezier(0.2, 1.4, 0.4, 1);
	}
	.coming {
		opacity: 0;
	}
	.lost img {
		filter: grayscale(0.8);
	}
	.lost .n {
		background: var(--danger);
		color: var(--danger-ink);
	}
	@media (max-width: 639.98px) {
		.receipt {
			gap: 0.25rem;
			padding-bottom: 0.35rem;
		}
		img {
			width: 1.5rem;
			height: 2rem;
			border-radius: 0.3rem;
		}
		.n {
			bottom: -0.4rem;
			min-width: 1.4rem;
			font-size: 0.8rem;
			line-height: 1.1rem;
		}
	}
	@keyframes land {
		0% {
			transform: scale(1.18);
		}
	}
	@keyframes bump {
		0% {
			transform: scale(1.6);
		}
	}
</style>
