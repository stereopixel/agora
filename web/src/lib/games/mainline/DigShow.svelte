<!-- A tunnel being dug: its three cards turn over one by one; those that match cost one more each. -->
<script lang="ts">
	import type { Scene } from './story.js';
	import { TURN_MS } from './story.js';
	import TrainCard from './TrainCard.svelte';
	import type { Card } from '#lib/engine/mainline.js';

	let { dig }: { dig: Extract<Scene, { kind: 'dig' }> } = $props();
	const costs = (c: Card) => c === null || c === dig.colour;
</script>

<div class="dig" role="status" data-dig>
	{#each dig.turned as c, i (i)}
		<div class="turn" class:costs={costs(c)} style:--at="{500 + i * TURN_MS}ms">
			<div class="flip"><TrainCard colour={c} /><span class="back"></span></div>
			<b>{costs(c) ? '+1 card' : 'Free'}</b>
		</div>
	{/each}
</div>

<style>
	.dig {
		position: absolute;
		top: 1rem;
		left: 50%;
		display: flex;
		translate: -50% 0;
		gap: 0.8rem;
		border: 2px solid var(--ink);
		border-radius: 1rem;
		background: color-mix(in srgb, var(--surface) 92%, transparent);
		box-shadow: 4px 4px 0 var(--ink);
		padding: 0.9rem 1rem 0.6rem;
		color: var(--ink);
	}
	.turn {
		display: grid;
		width: clamp(5.4rem, 11vw, 8.4rem);
		gap: 0.3rem;
		text-align: center;
	}
	.flip {
		position: relative;
		border-radius: 0.7rem;
	}
	.costs .flip {
		animation: mark 200ms calc(var(--at) + 200ms) forwards;
	}
	@keyframes mark {
		to {
			box-shadow: 0 0 0 4px var(--accent);
		}
	}
	.back {
		position: absolute;
		inset: 0;
		border: 2px solid var(--ml-ink);
		border-radius: inherit;
		background: var(--game-mainline);
		animation: away 260ms var(--at) ease-in forwards;
		transform-origin: left;
	}
	@keyframes away {
		to {
			transform: scaleX(0);
		}
	}
	b {
		font-size: 0.9rem;
		animation: show 200ms calc(var(--at) + 220ms) backwards;
	}
	.costs b {
		color: var(--accent);
	}
	@keyframes show {
		from {
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.back,
		b,
		.costs .flip {
			animation-duration: 1ms;
			animation-delay: 0ms;
		}
	}
</style>
