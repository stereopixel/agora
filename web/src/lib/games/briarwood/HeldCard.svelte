<!-- A card another player just played, held up over the woods so everyone can read it (`story.ts`). -->
<script lang="ts">
	import { paced } from '#lib/design/motion/paced.svelte.js';
	import { litStyle } from '#lib/design/table/seats.js';
	import CardFace from './CardFace.svelte';

	let { face, seat, who, ms }: { face: number; seat: number; who: string; ms: number } = $props();
</script>

<div class="over" aria-hidden="true" {@attach paced}>
	<div class="played" style="{litStyle(seat)}; --out: {ms - 260}ms">
		<span class="who pop-tag">{who} played</span>
		<div class="face"><CardFace {face} /></div>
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
		width: min(14rem, 60%, calc((100cqh - 3rem) * 0.7));
		justify-items: center;
		gap: 0.4rem;
		animation:
			enter 0.32s cubic-bezier(0.3, 1.5, 0.5, 1) both,
			leave 0.26s ease-in var(--out) forwards;
	}
	.face {
		width: 100%;
	}
	.who {
		padding: 0.15rem 0.9rem;
		font-size: 1rem;
		line-height: 1.5;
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
