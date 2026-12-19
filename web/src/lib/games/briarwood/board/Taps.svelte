<!--
	What can be tapped on the board: every glade (a choice is made, anything else is looked at) and
	the forests the Vagabond can pick. A tap beside a choice goes to the nearest (`board-hit.ts`).
-->
<script lang="ts">
	import { tooltip } from '#lib/design/tooltip.js';
	import type { PublicView } from '#lib/engine/briarwood.js';
	import { R, forestLabel, gladeLabel } from '../board.logic.js';
	import type { Board } from '../data.js';

	interface Props {
		pub: PublicView;
		board: Board;
		targets: Set<number>;
		picked: number | null;
		chosen: number[];
		forests: Set<number>;
		ontap?: (glade: number) => void;
		onforest?: (forest: number) => void;
		/** A tap that makes no choice: true if it went to a choice nearby instead. */
		snap: (e: MouseEvent) => boolean;
		oninspect?: (glade: number) => void;
		facts?: (glade: number) => string;
	}
	let {
		pub,
		board,
		targets,
		picked,
		chosen,
		forests,
		ontap,
		onforest,
		snap,
		oninspect,
		facts
	}: Props = $props();
	const key = (e: KeyboardEvent, run: () => void) =>
		(e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), run());
</script>

{#each board.forests as f (f.index)}
	{#if onforest && forests.has(f.index)}
		<circle
			cx={f.x}
			cy={f.y}
			r="58"
			fill="transparent"
			stroke="var(--accent)"
			stroke-width="7"
			stroke-dasharray="18 10"
			role="button"
			tabindex="0"
			data-tut="forest:{f.index}"
			aria-label={forestLabel(board, f.index)}
			class="march cursor-pointer outline-none focus-visible:fill-[var(--accent)]/30"
			onclick={(e) => (e.stopPropagation(), onforest(f.index))}
			onkeydown={(e) => key(e, () => onforest(f.index))}
		/>
	{/if}
{/each}
{#each board.glades as gl (gl.index)}
	{@const choice = !!ontap && (targets.has(gl.index) || picked === gl.index)}
	<circle
		cx={gl.x}
		cy={gl.y}
		r={R + 12}
		fill="transparent"
		role="button"
		tabindex="0"
		data-tut="glade:{gl.index}"
		aria-pressed={choice ? chosen.includes(gl.index) || picked === gl.index : undefined}
		aria-label={choice ? gladeLabel(pub, gl.index) : `${gladeLabel(pub, gl.index)}. Look`}
		class="{choice
			? 'cursor-pointer'
			: 'cursor-help'} outline-none focus-visible:stroke-[var(--accent)]"
		stroke-width="5"
		onclick={(e) => {
			e.stopPropagation();
			if (choice) ontap?.(gl.index);
			else if (!snap(e)) oninspect?.(gl.index);
		}}
		onkeydown={(e) => key(e, () => (choice ? ontap?.(gl.index) : oninspect?.(gl.index)))}
		{@attach tooltip(facts?.(gl.index))}
	/>
{/each}

<style>
	.march {
		animation: march 1.2s linear infinite;
	}
	@keyframes march {
		to {
			stroke-dashoffset: -28;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.march {
			animation: none;
		}
	}
</style>
