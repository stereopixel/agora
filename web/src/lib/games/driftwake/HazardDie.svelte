<!--
	A hazard die showing its face (D1.6: 0, 0, 1, 1, 2, 2), one pip per hazard; struck through when
	Bastion-7 negated it. `rolling` blanks the face while the roll beat tumbles it.
-->
<script lang="ts">
	interface Props {
		face: number;
		negated?: boolean;
		size?: number;
		rolling?: boolean;
	}
	let { face, negated = false, size = 22, rolling = false }: Props = $props();
	const pips = $derived(
		rolling
			? []
			: face === 2
				? [
						[7, 7],
						[15, 15]
					]
				: face === 1
					? [[11, 11]]
					: []
	);
</script>

<svg
	viewBox="0 0 22 22"
	width={size}
	height={size}
	role="img"
	aria-label={rolling ? 'Hazard die rolling' : `Hazard die: ${face}${negated ? ', negated' : ''}`}
	class="shrink-0"
>
	<rect x="1" y="1" width="20" height="20" rx="4" class="body" class:negated />
	{#each pips as [x, y], i (i)}
		<circle cx={x} cy={y} r="2.4" class="pip" />
	{/each}
	{#if negated}<path d="M4 18 18 4" class="strike" />{/if}
</svg>

<style>
	.body {
		fill: var(--dw-hazard);
		stroke: var(--dw-hazard-ink);
		stroke-width: 1.2;
	}
	.body.negated {
		opacity: 0.45;
	}
	.pip {
		fill: var(--dw-hazard-ink);
	}
	.strike {
		stroke: var(--dw-hazard-ink);
		stroke-width: 2;
		stroke-linecap: round;
	}
</style>
