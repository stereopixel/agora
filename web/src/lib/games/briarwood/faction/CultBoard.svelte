<!--
	The Lizard Cult's board: the turn across, then the Outcast and acolytes, the gardens tracks (what
	scoring a suit gives now) and the Lost Souls (RIVERFOLK.md RV10).
-->
<script lang="ts">
	import type { PublicView } from '#lib/engine/briarwood.js';
	import CardFace from '../CardFace.svelte';
	import SuitGlyph from '../SuitGlyph.svelte';
	import { SUIT_NAME } from '../data.js';
	import type { Guide } from '../faction.js';
	import TurnGuide from './TurnGuide.svelte';

	let { pub, seat, guide }: { pub: PublicView; seat: number; guide: Guide } = $props();
	const c = $derived(pub.cult!);
	/** Points a Score ritual gives by the gardens of a suit on the map (RV10, Gardens tracks). */
	const POINTS = [0, 2, 2, 3, 4];
	const SUITS = ['fox', 'rabbit', 'mouse'] as const;
</script>

<section class="bw-paper"><TurnGuide {guide} across /></section>

<div class="cols">
	<section class="bw-paper text-xs">
		<h4>The Outcast</h4>
		{#if c.outcast}
			<p class="flex items-center justify-center gap-2 text-center">
				<SuitGlyph suit={c.outcast} size={26} />
				<b class="text-base">{SUIT_NAME[c.outcast]}{c.hated ? ', Hated' : ''}</b>
			</p>
			<p class="mt-1">
				Conspiracies work only in {SUIT_NAME[c.outcast]} glades.
				{c.hated ? 'Hated: each costs one acolyte less.' : ''}
			</p>
		{:else}
			<p class="text-center text-ink-soft">Not named yet.</p>
		{/if}
		<p class="mt-2 text-center">
			Acolytes <b class="text-2xl tabular-nums">{c.acolytes}</b>
		</p>
		<p class="text-center">Warriors in supply: <b class="tabular-nums">{c.warriors}</b></p>
	</section>

	<div class="flex min-w-0 flex-col gap-3">
		<section class="bw-paper text-xs">
			<h4>Gardens</h4>
			<ul class="flex flex-col gap-1.5" aria-label="Gardens tracks">
				{#each SUITS as suit, i (suit)}
					<li class="flex items-center gap-2">
						<SuitGlyph {suit} size={20} />
						<ol class="flex flex-1 gap-1">
							{#each POINTS as pts, k (k)}
								<li
									class="space"
									class:out={k < c.gardens[i]}
									class:next={k === c.gardens[i]}
									aria-label="{k + 1}th {SUIT_NAME[suit]} garden: Score gives {pts}"
								>
									<span class="tabular-nums">{pts}</span>
								</li>
							{/each}
						</ol>
						<span class="w-16 text-end tabular-nums">
							now {POINTS[Math.max(0, c.gardens[i] - 1)]}
						</span>
					</li>
				{/each}
			</ul>
			<p class="mt-1.5">
				Scoring a suit gives the points over its rightmost empty space. The second space of each row
				also draws a card at Dusk.
			</p>
		</section>
		<section class="bw-paper text-xs">
			<h4>Lost Souls</h4>
			{#if c.lostSouls.length}
				<ul class="flex flex-wrap gap-1" aria-label="Lost Souls">
					{#each c.lostSouls as card (card.card)}<li><CardFace face={card.face} small /></li>{/each}
				</ul>
			{:else}
				<p class="text-ink-soft">Empty. Spent and discarded cards land here, face up.</p>
			{/if}
		</section>
	</div>
</div>

<style>
	.cols {
		display: grid;
		gap: 0.75rem;
	}
	@container (min-width: 46rem) {
		.cols {
			grid-template-columns: minmax(0, 1fr) minmax(0, 3fr);
		}
	}
	.space {
		display: flex;
		flex: 1;
		align-items: center;
		justify-content: center;
		border-radius: 0.4rem;
		border: 2px solid var(--line-strong);
		background: var(--surface-2);
		padding: 0.3rem 0;
		font-weight: 700;
	}
	.space.out {
		background: var(--sunken);
		opacity: 0.5;
		text-decoration: line-through;
	}
	.space.next {
		border-color: var(--accent);
	}
</style>
