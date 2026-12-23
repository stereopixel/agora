<!-- The thin edge round a glade or forest you can act on (`marks.ts`), at one width on any screen. -->
<script lang="ts">
	import type { GladeMark } from '../marks.js';

	let { mark, x, y, r }: { mark: GladeMark; x: number; y: number; r: number } = $props();
</script>

{#if mark}
	<g class={mark} aria-hidden="true" pointer-events="none">
		<circle class="under" cx={x} cy={y} {r} />
		<!-- once a place is chosen the others step back: no longer what to act on -->
		{#if mark === 'still'}
			<circle class="other" cx={x} cy={y} {r} />
		{:else}
			<circle class="act-mark" cx={x} cy={y} {r} />
		{/if}
	</g>
{/if}

<style>
	circle {
		vector-effect: non-scaling-stroke;
	}
	.act-mark {
		--act-w: 2.5px;
	}
	/* the paint is busy: a dark line under the dashes keeps them readable on it */
	.under {
		fill: none;
		stroke: var(--bw-path-edge);
		stroke-width: 5px;
		stroke-opacity: 0.55;
	}
	.mark .act-mark {
		fill: color-mix(in srgb, var(--accent) 12%, transparent);
	}
	.still {
		opacity: 0.6;
	}
	.other {
		fill: none;
		stroke: var(--accent);
		stroke-width: 1.75px;
		stroke-dasharray: 7 5;
	}
	.from .act-mark,
	.chosen .act-mark {
		--act-w: 4px;
		stroke-dasharray: none;
		animation: none;
	}
</style>
