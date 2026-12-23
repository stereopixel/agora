<!-- What a feature on the map is worth and who holds it, beside it: opened by a tap on it. -->
<script lang="ts">
	import { seatVar } from '#lib/design/table/seats.js';
	import type { Feature } from '#lib/engine/marchwall.js';
	import { capital, count, heldLine, KIND_NAME, sizeLine } from './features.js';
	import { signOf } from './symbols.js';

	interface Props {
		feature: Feature;
		me: number;
		who: (seat: number) => string;
		/** Its place in the board's box, and the box's width. */
		x: number;
		y: number;
		w: number;
	}
	let { feature: f, me, who, x, y, w }: Props = $props();
	let cw = $state(0);
	let ch = $state(0);
	const left = $derived(Math.max(8, Math.min(w - cw - 8, x - cw / 2)));
	const top = $derived(y - ch - 26 < 8 ? y + 26 : y - ch - 26);
</script>

<div
	class="about"
	role="status"
	style:left="{left}px"
	style:top="{top}px"
	bind:offsetWidth={cw}
	bind:offsetHeight={ch}
>
	<h4>
		<svg viewBox="0 0 24 24" aria-hidden="true"><path d={signOf(f.kind).d} /></svg>
		{capital(KIND_NAME[f.kind])}
		<b class="num">{f.points}</b>
	</h4>
	<p>{capital(sizeLine(f))}</p>
	<p class="held">
		{#each count(f.holders) as h (h.seat)}<i style:background={seatVar(h.seat)}></i>{/each}
		{heldLine(f.holders, me, who)}
	</p>
</div>

<style>
	.about {
		position: absolute;
		z-index: 12;
		max-width: 17rem;
		border: var(--ui-w) solid var(--ui-panel-line);
		border-radius: var(--ui-radius-panel);
		background: var(--surface);
		box-shadow: var(--ui-panel-shadow);
		padding: 0.5rem 0.7rem;
		font-size: 0.82rem;
		line-height: 1.35;
		pointer-events: none;
	}
	h4 {
		display: flex;
		align-items: center;
		gap: 0.35rem;
		font-size: 0.95rem;
		font-weight: 750;
	}
	h4 b {
		margin-left: auto;
		padding-left: 0.8rem;
	}
	svg {
		width: 1.05rem;
		height: 1.05rem;
		fill: currentColor;
	}
	.held {
		color: var(--ink-soft);
	}
	i {
		display: inline-block;
		width: 0.65rem;
		height: 0.65rem;
		margin-right: 0.25rem;
		border: 1px solid var(--ink);
		border-radius: 999px;
	}
</style>
