<!--
	A roll pays (`story.ts`): every other hex steps back and the ones that pay glow. Over the land
	and its numbers, under the pieces, so everyone's roads and buildings stay in full colour.
-->
<script lang="ts">
	interface Props {
		/** The land hexes, and those of them that pay. */
		land: number[];
		hexes: number[];
		poly: (h: number, scale: number) => string;
	}
	let { land, hexes, poly }: Props = $props();
</script>

{#each land as h (h)}
	{#if !hexes.includes(h)}<polygon points={poly(h, 1)} class="veil" />{/if}
{/each}
{#each hexes as h (h)}
	<polygon points={poly(h, 0.97)} class="glow" />
	<polygon points={poly(h, 0.94)} class="paid" />
{/each}

<style>
	polygon {
		fill: none;
		stroke-linejoin: round;
	}
	.veil {
		fill: var(--night);
		fill-opacity: 0.5;
		animation: dim 0.3s ease-out both;
	}
	.glow {
		stroke: var(--eh-token);
		stroke-width: 0.2;
		stroke-opacity: 0.35;
		animation: glow 0.8s ease-in-out infinite alternate;
	}
	.paid {
		stroke: var(--eh-token);
		stroke-width: 0.05;
	}
	@keyframes dim {
		from {
			fill-opacity: 0;
		}
	}
	@keyframes glow {
		to {
			stroke-opacity: 0.75;
		}
	}
</style>
