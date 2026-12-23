<!--
	What floats in the sea around the island: the dice top left and, in Ashfleet, the fleet's
	approach top right. A wide table stacks them, with your city tracks beneath (`cities`). Each keeps
	one size for a given board, and reports where it sits (`keep`), so the island is fitted clear.
-->
<script lang="ts">
	import type { ComponentProps, Snippet } from 'svelte';
	import type { AshView } from '#lib/engine/ashfleet.js';
	import FleetBar from './ashfleet/FleetBar.svelte';
	import SeaDice from './SeaDice.svelte';
	import type { KeepOut } from '../fit.js';

	interface Props {
		dice: Omit<ComponentProps<typeof SeaDice>, 'large'>;
		fleet: AshView | null;
		/** The board's width, in CSS pixels. */
		width: number;
		/** The fleet under the dice, so the right edge is free for the trade panel (a wide table). */
		under?: boolean;
		/** Your city tracks, under the fleet, where the sea has room for them (`roomy`). */
		cities?: Snippet;
		/** Out: the board is wide enough for the tracks; if not, the table keeps them in Build. */
		roomy?: boolean;
		/** Out: what the slots cover. */
		keep?: KeepOut[];
	}
	let {
		dice,
		fleet,
		width,
		under = false,
		cities,
		roomy = $bindable(false),
		keep = $bindable([])
	}: Props = $props();
	/** Room for the large dice and fleet side by side. */
	const large = $derived(width >= 600);
	/** Narrower, the tracks would shrink the island more than they are worth. */
	$effect(() => {
		roomy = under && width >= 640;
	});
	/** The slots' distance from the board's edges (their CSS). */
	const INSET = 8;

	let dw = $state(0);
	let dh = $state(0);
	let fw = $state(0);
	let fh = $state(0);
	let cw = $state(0);
	let ch = $state(0);
	const citiesTop = $derived(INSET * 3 + dh + fh);
	$effect(() => {
		const out: KeepOut[] = [];
		if (dw) out.push({ x: INSET, y: INSET, w: dw, h: dh });
		if (fleet && fw)
			out.push({
				x: under ? INSET : width - INSET - fw,
				y: under ? INSET * 2 + dh : INSET,
				w: fw,
				h: fh
			});
		if (cities && cw) out.push({ x: INSET, y: citiesTop, w: cw, h: ch });
		keep = out;
	});
</script>

<div class="slot left" bind:offsetWidth={dw} bind:offsetHeight={dh}>
	<SeaDice {...dice} {large} />
</div>
{#if fleet}
	<div
		data-fleet
		class="slot right"
		class:large={large && !under}
		class:under
		style:top={under ? `${INSET * 2 + dh}px` : null}
		bind:offsetWidth={fw}
		bind:offsetHeight={fh}
	>
		<FleetBar view={fleet} size={large ? 'lg' : 'md'} stacked={!large} />
	</div>
{/if}
{#if cities}
	<section
		class="slot left cities"
		aria-label="Your cities"
		style:top="{citiesTop}px"
		bind:offsetWidth={cw}
		bind:offsetHeight={ch}
	>
		<h3>Your cities</h3>
		{@render cities()}
	</section>
{/if}

<style>
	.slot {
		position: absolute;
		top: 8px;
		z-index: 10;
	}
	.left {
		left: 8px;
	}
	.cities {
		width: 15.5rem;
		border: 1.5px solid var(--ink);
		border-radius: 0.75rem;
		background: var(--surface);
		padding: 0.4rem 0.5rem 0.5rem;
		color: var(--ink);
	}
	h3 {
		padding: 0 0.1rem 0.3rem;
		font-size: 0.8rem;
		font-weight: 700;
	}
	.right {
		right: 8px;
		width: min(11.5rem, calc(100% - 12rem));
	}
	.right.under {
		right: auto;
		left: 8px;
		width: 15.5rem;
	}
	.right.large {
		width: min(20rem, calc(100% - 16.5rem));
	}
</style>
