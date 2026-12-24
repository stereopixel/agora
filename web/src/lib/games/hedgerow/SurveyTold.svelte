<!-- A round's survey, in the shared row while it is told: what everyone has of it, then every place and
     its points at once. -->
<script lang="ts">
	import { seatVar } from '#lib/design/table/seats.js';
	import type { PublicView } from '#lib/engine/hedgerow.js';
	import { RULES } from './data.js';
	import Says from './Says.svelte';
	import type { Scene } from './story.js';
	import { placeOf } from './survey.js';
	import { asks } from './text.js';

	interface Props {
		scene: Extract<Scene, { kind: 'survey' }>;
		pub: PublicView;
		name: (seat: number) => string;
		wide: boolean;
	}
	let { scene, pub, name, wide }: Props = $props();
	const ranked = $derived(pub.cfg.surveys === 'most');
	const NTH = ['None', '1st', '2nd', '3rd', '4th'];
</script>

<div class="told" class:wide role="status" data-survey-told style:--n={scene.counts.length}>
	<p>
		<b>Round goal {scene.round + 1}</b>
		<span><Says says={asks(RULES.surveys[pub.surveys[scene.round].survey])} /></span>
	</p>
	{#each scene.counts as n, seat (seat)}
		<div style:--seat={seatVar(seat)}>
			<span class="who">{name(seat)}</span>
			<!-- your own climbs as your birds light up -->
			<b class="has num">
				{seat === scene.seat && !scene.counted ? scene.lit.at(-1)?.text || 0 : n}
			</b>
			<b class="points num" class:none={!scene.points[seat]} class:wait={!scene.counted}>
				{#if ranked}<small>{NTH[placeOf(scene.counts, seat)] ?? '5th'}</small>{/if}
				+{scene.points[seat]}
			</b>
		</div>
	{/each}
</div>

<style>
	.told {
		display: grid;
		min-width: 0;
		min-height: 0;
		grid-column: 1 / -1;
		grid-template-columns: repeat(var(--n), minmax(0, 1fr));
		grid-template-rows: auto minmax(0, 1fr);
		overflow: hidden;
		border: 2px solid var(--hg-ink);
		border-radius: 0.7rem;
		background: var(--hg-paper);
		color: var(--hg-ink);
	}
	p {
		grid-column: 1 / -1;
		padding: 0.1rem 0.5rem;
		background: var(--hg-now);
		font-size: 0.8125rem;
		line-height: 1.3;
	}
	p b {
		margin-right: 0.4rem;
		font-family: var(--font-brand);
	}
	.wide {
		grid-template-columns: 11rem repeat(var(--n), minmax(0, 1fr));
		grid-template-rows: minmax(0, 1fr);
	}
	.wide p {
		display: grid;
		grid-column: 1;
		align-content: center;
		font-size: 0.95rem;
	}
	.wide p b {
		font-size: 1.15rem;
	}
	.told > div {
		display: grid;
		min-width: 0;
		grid-template-columns: auto auto;
		align-content: center;
		justify-content: center;
		gap: 0 0.5rem;
		border-top: 4px solid var(--seat);
	}
	.who {
		overflow: hidden;
		grid-column: 1 / -1;
		font-size: 0.8125rem;
		font-weight: 650;
		text-align: center;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.has {
		font-size: 1.15rem;
	}
	.points {
		display: inline-flex;
		align-items: baseline;
		gap: 0.35rem;
		border-radius: 0.4rem;
		background: var(--hg-copse);
		padding: 0 0.35rem;
		color: var(--hg-paper);
		font-size: 1.05rem;
		animation: land 340ms cubic-bezier(0.3, 0.7, 0.3, 1.5);
	}
	.points small {
		font: 700 0.75rem var(--font-sans);
	}
	.none {
		background: color-mix(in srgb, var(--hg-ink) 14%, var(--hg-paper));
		color: var(--hg-ink);
	}
	.wide .points small {
		font-size: 0.95rem;
	}
	.wide .has,
	.wide .points {
		font-size: 1.5rem;
	}
	.points.wait {
		visibility: hidden;
		animation: none;
	}
	@keyframes land {
		from {
			transform: scale(1.2);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.points {
			animation: none;
		}
	}
</style>
