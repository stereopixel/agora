<!-- A tile that fits nowhere, held up over the map before it goes back in the box (R4.2). -->
<script lang="ts">
	import { paced } from '#lib/design/motion/paced.svelte.js';
	import TileThumb from './TileThumb.svelte';
	let { tile }: { tile: number } = $props();
</script>

<div class="wrap" aria-hidden="true" {@attach paced}>
	<div class="held">
		<TileThumb layout={tile} standing size="14rem" />
		<span class="pop-tag">Fits nowhere</span>
	</div>
</div>

<style>
	.wrap {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		background: radial-gradient(
			closest-side,
			color-mix(in srgb, var(--shadow-ink) 55%, transparent),
			transparent
		);
		pointer-events: none;
	}
	.held {
		--lit-tag: var(--ink);
		--lit-ink: var(--surface);
		display: grid;
		justify-items: center;
		gap: 0.2rem;
		filter: drop-shadow(0 14px 16px color-mix(in srgb, var(--shadow-ink) 60%, transparent));
		animation: away 2s ease-in-out both;
	}
	.pop-tag {
		padding: 0.2rem 1rem;
		font-size: 1.05rem;
	}
	@keyframes away {
		from {
			opacity: 0;
			transform: scale(0.7) rotate(-5deg);
		}
		14%,
		78% {
			opacity: 1;
			transform: none;
		}
		to {
			opacity: 0;
			transform: translateY(5rem) scale(0.7) rotate(8deg);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.held {
			animation: none;
		}
	}
</style>
