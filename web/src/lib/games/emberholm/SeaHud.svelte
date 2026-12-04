<!--
	What floats in the sea around the island: the dice top left and, in Ashfleet, the fleet's
	approach top right. Both keep one size for a given board, and report where they sit (`keep`),
	so the island is fitted clear of them.
-->
<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import type { AshView } from '#lib/engine/ashfleet.js';
	import FleetBar from './ashfleet/FleetBar.svelte';
	import SeaDice from './SeaDice.svelte';
	import type { KeepOut } from '../fit.js';

	interface Props {
		dice: Omit<ComponentProps<typeof SeaDice>, 'large'>;
		fleet: AshView | null;
		/** The board's width, in CSS pixels. */
		width: number;
		/** Out: what the slots cover. */
		keep?: KeepOut[];
	}
	let { dice, fleet, width, keep = $bindable([]) }: Props = $props();
	/** Room for the large dice and fleet side by side. */
	const large = $derived(width >= 600);
	/** The slots' distance from the board's edges (their CSS). */
	const INSET = 8;

	let dw = $state(0);
	let dh = $state(0);
	let fw = $state(0);
	let fh = $state(0);
	$effect(() => {
		const out: KeepOut[] = [];
		if (dw) out.push({ x: INSET, y: INSET, w: dw, h: dh });
		if (fleet && fw) out.push({ x: width - INSET - fw, y: INSET, w: fw, h: fh });
		keep = out;
	});
</script>

<div class="slot left" bind:offsetWidth={dw} bind:offsetHeight={dh}>
	<SeaDice {...dice} {large} />
</div>
{#if fleet}
	<div class="slot right" class:large bind:offsetWidth={fw} bind:offsetHeight={fh}>
		<FleetBar view={fleet} size={large ? 'lg' : 'md'} stacked={!large} />
	</div>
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
	.right {
		right: 8px;
		width: min(11.5rem, calc(100% - 12rem));
	}
	.right.large {
		width: min(20rem, calc(100% - 16.5rem));
	}
</style>
