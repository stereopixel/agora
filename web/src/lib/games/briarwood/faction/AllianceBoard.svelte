<!--
	The Alliance's board: the turn across in three columns, then the supporters beside the dens and
	captains, and the unrest track under them.
-->
<script lang="ts">
	import type { CardView, PublicView } from '#lib/engine/briarwood.js';
	import Piece from '../board/Piece.svelte';
	import CardFace from '../CardFace.svelte';
	import SuitGlyph from '../SuitGlyph.svelte';
	import { DENS, RULES, SUITS, SUIT_NAME, SUPPORTERS, UNREST } from '../data.js';
	import type { Guide } from '../faction.js';
	import Space from './Space.svelte';
	import TurnGuide from './TurnGuide.svelte';

	let {
		pub,
		seat,
		guide,
		supporters
	}: {
		pub: PublicView;
		seat: number;
		guide: Guide;
		/** Their faces, on your own board. */
		supporters: CardView[] | null;
	} = $props();
	const s = $derived(pub.alliance!);
	const out = $derived(UNREST - s.unrest);
</script>

<section class="bw-paper"><TurnGuide {guide} across /></section>

<div class="cols">
	<section class="bw-paper text-xs">
		<h4>Supporters</h4>
		<p class="text-center">
			<b class="text-2xl tabular-nums">{s.supporters}</b>
			{s.dens.length === DENS ? `of ${SUPPORTERS}, with no den out` : 'any number'}
		</p>
		{#if supporters?.length}
			<ul class="mt-2 grid grid-cols-2 gap-1" aria-label="Your supporters">
				{#each supporters as c (c.card)}<li><CardFace face={c.face} small /></li>{/each}
			</ul>
		{:else if supporters === null}
			<p class="mt-1 text-center text-ink-soft">Face down: only the Alliance may look.</p>
		{/if}
	</section>

	<div class="flex min-w-0 flex-col gap-3">
		<div class="pair">
			<section class="bw-paper text-xs">
				<h4>Dens</h4>
				<ul class="grid grid-cols-3 gap-2">
					{#each SUITS.filter((x) => x !== 'bird') as suit (suit)}
						{@const boxed = s.dens.includes(suit)}
						<li class="den" class:out={!boxed}>
							<SuitGlyph {suit} size={20} />
							<svg viewBox="-30 -46 60 52" class="h-10" aria-hidden="true">
								{#if boxed}
									<Piece id="den" x={0} y={0} tint="var(--seat-{seat})">
										<rect x="-14" y="-28" width="28" height="26" rx="8" fill="var(--seat-{seat})" />
									</Piece>
								{/if}
							</svg>
							<span>{SUIT_NAME[suit]}: {boxed ? 'in the box' : 'on the board'}</span>
						</li>
					{/each}
				</ul>
				<p class="mt-1.5">
					Each den out adds a card at Dusk. Lose one and you discard its suit’s supporters and half
					your captains.
				</p>
			</section>
			<section class="bw-paper text-center text-xs">
				<h4>Captains</h4>
				<p><b class="text-2xl tabular-nums">{s.captains}</b></p>
				<p>One night raid each at Dusk.</p>
				<p class="mt-2">Warriors in supply: <b class="tabular-nums">{s.warriors}</b></p>
			</section>
		</div>
		<section class="bw-paper text-xs">
			<h4>Unrest</h4>
			<ol class="ten" aria-label="Unrest track">
				{#each RULES.unrestPoints as points, i (i)}
					<li class="flex min-w-0 flex-col items-stretch gap-1">
						<span class="text-center font-bold tabular-nums">{RULES.unrestCost[i]}</span>
						<ul>
							<Space
								piece="unrest"
								{seat}
								{points}
								out={i < out}
								next={i === out}
								round
								label="Unrest {i + 1}: costs {RULES.unrestCost[i]} supporters, scores {points}{i <
								out
									? ', placed'
									: ''}"
							/>
						</ul>
					</li>
				{/each}
			</ol>
			<p class="mt-1.5">
				The number above is the supporters it costs. One per glade. <b>Crackdown:</b> one more where another
				player has three or more warriors.
			</p>
		</section>
	</div>
</div>

<style>
	.cols,
	.pair {
		display: grid;
		gap: 0.75rem;
	}
	@container (min-width: 46rem) {
		.cols {
			grid-template-columns: minmax(0, 1fr) minmax(0, 3fr);
		}
		.pair {
			grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
		}
	}
	.den {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.2rem;
		border-radius: 0.5rem;
		border: 2px solid var(--line-strong);
		background: var(--surface-2);
		padding: 0.35rem 0.2rem;
		text-align: center;
	}
	.den.out {
		border-style: dashed;
		background: var(--sunken);
	}
	.ten {
		display: grid;
		grid-template-columns: repeat(5, minmax(0, 1fr));
		gap: 0.4rem 0.25rem;
	}
	@container (min-width: 46rem) {
		.ten {
			grid-template-columns: repeat(10, minmax(0, 1fr));
		}
	}
</style>
