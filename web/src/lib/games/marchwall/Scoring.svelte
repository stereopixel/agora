<!--
	A feature being scored (`story.ts` `Scene`): lit across its tiles in its scorer's colour (cream
	when shared or free), and over its middle each scorer's points counting up when their turn comes.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { seatVar } from '#lib/design/table/seats.js';
	import type { Placed } from '#lib/engine/marchwall.js';
	import { middleOf } from './features.js';
	import Highlight from './Highlight.svelte';
	import type { Scene } from './story.js';

	interface Props {
		scene: Extract<Scene, { kind: 'score' }>;
		board: readonly Placed[];
		/** Enlarges the numbers when the map is small. */
		grow: number;
		pace: number;
	}
	let { scene, board, grow, pace }: Props = $props();
	const at = $derived(middleOf(board, scene.members));
	const colour = $derived(
		scene.pays.length === 1 ? seatVar(scene.pays[0].seat) : 'var(--mw-legal)'
	);
	let ms = $state(0);
	onMount(() => {
		let raf = 0;
		let last = performance.now();
		const tick = (now: number) => {
			ms += (now - last) * pace;
			last = now;
			raf = requestAnimationFrame(tick);
		};
		raf = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(raf);
	});
	const shown = $derived(
		scene.pays
			.filter((p) => ms >= p.at)
			.map((p) => ({
				seat: p.seat,
				n: Math.max(1, Math.round(Math.min(1, (ms - p.at) / (scene.roll || 1)) * scene.points))
			}))
	);
	const GAP = 34;
</script>

<g class="lit"><Highlight {board} members={scene.members} {colour} edge /></g>
<rect data-scored x={at[0] - 20} y={at[1] - 40} width="40" height="40" fill="none" />
<g transform="translate({at[0]} {at[1] - 34}) scale({grow})" pointer-events="none">
	{#each shown as p, i (p.seat)}
		<g transform="translate({(i - (scene.pays.length - 1) / 2) * GAP} 0)">
			<g class="pop">
				<rect x="-16" y="-13" width="32" height="24" rx="5" style:fill={seatVar(p.seat)} />
				<text y="5" style:fill={seatVar(p.seat, 'on')}>+{p.n}</text>
			</g>
		</g>
	{/each}
</g>

<style>
	.lit {
		animation: lit 0.9s ease-in-out infinite alternate;
	}
	@keyframes lit {
		from {
			opacity: 0.65;
		}
		to {
			opacity: 1;
		}
	}
	.pop {
		animation: pop 0.3s cubic-bezier(0.3, 1.6, 0.6, 1);
	}
	@keyframes pop {
		from {
			transform: scale(0.3);
		}
	}
	rect[style] {
		stroke: var(--ink);
		stroke-width: 1.5;
	}
	text {
		font-family: var(--font-mono);
		font-size: 16px;
		font-weight: 800;
		text-anchor: middle;
	}
</style>
