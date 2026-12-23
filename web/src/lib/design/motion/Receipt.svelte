<!--
	What one player got from what just happened, pinned to their card: each thing's picture with how
	many, growing as they land. It hangs off the card toward the board, wherever the card sits, and
	stays until the story is over, so who got what, and how much, can be read at a glance.
-->
<script lang="ts">
	import { seatVar } from '../table/seats.js';
	import { boxOf } from './box.js';
	import type { Receipt } from './director.svelte.js';

	let { receipt }: { receipt: Receipt } = $props();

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
				let x = small ? b.x + b.w - w - 3 : b.x + b.w / 2 - w / 2;
				let y = b.y + b.h / 2 - h / 2;
				if (small) y = b.y + b.h - h - 3;
				else if (b.x + b.w <= board.left + 8) x = b.x + b.w + 2;
				else if (b.x >= board.right - 8) x = b.x - w + 10;
				else if (b.y >= board.bottom - 8) y = b.y - h + 6;
				else y = b.y + b.h - 6;
				el.style.left = `${keep(x, w, innerWidth)}px`;
				el.style.top = `${keep(y, h, innerHeight)}px`;
			}
			raf = requestAnimationFrame(tick);
		};
		tick();
		return { destroy: () => cancelAnimationFrame(raf) };
	}
</script>

<div class="receipt" style:--c={seatVar(receipt.seat)} use:hang>
	<b class="who">{receipt.who}</b>
	<!-- by place: the same thing can be won and lost at once -->
	{#each receipt.items as it, i (i)}
		<span class="item">
			<img src={it.img} alt="" />
			{#key it.n}<b class="n" class:lost={it.n < 0}>{it.n > 0 ? '+' : '−'}{Math.abs(it.n)}</b>{/key}
			<span class="name">{it.name}</span>
		</span>
	{/each}
</div>

<style>
	.receipt {
		position: absolute;
		display: flex;
		width: max-content;
		align-items: center;
		gap: 0.6rem;
		border: 2px solid var(--shadow-ink);
		border-left: 0.6rem solid var(--c);
		border-radius: 0.5rem;
		background: var(--surface);
		padding: 0.3rem 0.65rem 0.3rem 0.5rem;
		color: var(--ink);
		box-shadow: 3px 3px 0 var(--shadow-ink);
		animation: drop 0.3s cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}
	.who {
		max-width: 6rem;
		overflow: hidden;
		font: 800 0.95rem/1.2 var(--font-brand);
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.item {
		display: flex;
		align-items: center;
		gap: 0.25rem;
	}
	img {
		width: 2.1rem;
		height: 2.8rem;
		border: 1px solid var(--shadow-ink);
		border-radius: 0.3rem;
		object-fit: cover;
	}
	.n {
		font: 800 1.5rem/1 var(--font-brand);
		font-variant-numeric: tabular-nums;
		animation: bump 0.32s cubic-bezier(0.3, 1.7, 0.5, 1) both;
	}
	.name {
		font-size: 0.9rem;
		font-weight: 700;
	}
	.n.lost {
		color: var(--danger);
	}
	@media (max-width: 639.98px) {
		.receipt {
			gap: 0.3rem;
			padding: 0.2rem 0.35rem;
		}
		.who,
		.name {
			display: none;
		}
		img {
			width: 1.35rem;
			height: 1.8rem;
		}
		.n {
			font-size: 1rem;
		}
	}
	@keyframes drop {
		0% {
			opacity: 0;
			transform: scale(0.7);
		}
	}
	@keyframes bump {
		0% {
			transform: scale(1.7);
		}
	}
</style>
