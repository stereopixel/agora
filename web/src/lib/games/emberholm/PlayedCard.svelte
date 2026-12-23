<!--
	A card another player just played, held up over the board for a moment so everyone can read what
	it does (`story.ts`): the same face you open in your hand, under who played it.
-->
<script lang="ts">
	import { seatVar } from '#lib/design/table/seats.js';
	import type { Progress } from '#lib/engine/ashfleet.js';
	import type { Dev } from '#lib/engine/emberholm.js';
	import CardFace from './CardFace.svelte';

	interface Props {
		dev: Dev | null;
		progress: Progress | null;
		seat: number;
		who: string;
		ms: number;
		pace: number;
	}
	let { dev, progress, seat, who, ms, pace }: Props = $props();
</script>

<div class="over" aria-hidden="true">
	<div class="played" style:--c={seatVar(seat)} style:--out="{ms / pace - 260}ms">
		<span class="who">{who}</span>
		<CardFace {dev} {progress} />
	</div>
</div>

<style>
	.over {
		position: absolute;
		inset: 0;
		z-index: 20;
		container-type: size;
		display: grid;
		place-items: center;
		padding: 0.5rem;
		pointer-events: none;
	}
	.played {
		display: grid;
		/* a phone's sea is short: the card is as wide as its height leaves room for */
		width: min(14rem, 60%, calc((100cqh - 3rem) * 0.64));
		justify-items: center;
		gap: 0.4rem;
		animation:
			enter 0.32s cubic-bezier(0.3, 1.5, 0.5, 1) both,
			leave 0.26s ease-in var(--out) forwards;
	}
	.who {
		border: 2px solid var(--shadow-ink);
		border-left: 0.6rem solid var(--c);
		border-radius: 0.4rem;
		background: var(--surface);
		padding: 0.1rem 0.6rem;
		color: var(--ink);
		font: 800 0.95rem/1.5 var(--font-brand);
		box-shadow: 3px 3px 0 var(--shadow-ink);
	}
	@keyframes enter {
		0% {
			opacity: 0;
			transform: translateY(1.5rem) rotate(-6deg) scale(0.7);
		}
	}
	@keyframes leave {
		100% {
			opacity: 0;
			transform: scale(0.95);
		}
	}
</style>
