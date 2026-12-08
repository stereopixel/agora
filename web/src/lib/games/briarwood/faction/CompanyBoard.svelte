<!--
	The Riverfolk Company's board: the turn across, then funds, payments and committed warriors, the
	trade post tracks, the prices of its services and its hand, face up (RIVERFOLK.md RV11).
-->
<script lang="ts">
	import type { PublicView } from '#lib/engine/briarwood.js';
	import { SERVICES } from '#lib/engine/briarwood.js';
	import CardFace from '../CardFace.svelte';
	import SuitGlyph from '../SuitGlyph.svelte';
	import { SERVICE_NAME, SUIT_NAME } from '../data.js';
	import type { Guide } from '../faction.js';
	import TurnGuide from './TurnGuide.svelte';

	let { pub, guide }: { pub: PublicView; seat: number; guide: Guide } = $props();
	const k = $derived(pub.company!);
	const sum = (b: number[]) => b.reduce((a, x) => a + x, 0);
	const SUITS = ['fox', 'rabbit', 'mouse'] as const;
	const BLURB = {
		handCard: 'Take any card from the Company’s hand.',
		riverboats: 'Rivers are paths for you until your turn ends.',
		mercenaries: 'The Company’s warriors fight as yours this turn.'
	} as const;
</script>

<section class="bw-paper"><TurnGuide {guide} across /></section>

<div class="cols">
	<section class="bw-paper text-center text-xs">
		<h4>Warriors</h4>
		<p>Funds <b class="text-2xl tabular-nums">{sum(k.funds)}</b></p>
		<p>Committed <b class="tabular-nums">{sum(k.committed)}</b></p>
		<p>Payments <b class="tabular-nums">{sum(k.payments)}</b></p>
		<p>In supply <b class="tabular-nums">{k.warriors}</b></p>
	</section>

	<div class="flex min-w-0 flex-col gap-3">
		<section class="bw-paper text-xs">
			<h4>Trade posts</h4>
			<ul class="flex flex-col gap-1.5" aria-label="Trade post tracks">
				{#each SUITS as suit, i (suit)}
					<li class="flex items-center gap-2">
						<SuitGlyph {suit} size={20} />
						<span class="flex flex-1 gap-1">
							{#each [0, 1, 2] as n (n)}
								<span
									class="post"
									class:out={n < 3 - k.posts[i]}
									aria-label="{SUIT_NAME[suit]} trade post {n + 1}: 2 points"
								>
									2
								</span>
							{/each}
						</span>
						<span class="w-20 text-end tabular-nums">{sum(k.tracks[i])} funds on it</span>
					</li>
				{/each}
			</ul>
		</section>
		<section class="bw-paper text-xs">
			<h4>Services</h4>
			<ul class="grid gap-1.5 sm:grid-cols-3" aria-label="Services and their prices">
				{#each SERVICES as s, i (s)}
					<li class="svc">
						<b>{SERVICE_NAME[s]}</b>
						<span class="text-lg font-bold tabular-nums">{k.prices[i]}</span>
						<span class="text-ink-soft">{BLURB[s]}</span>
					</li>
				{/each}
			</ul>
		</section>
		<section class="bw-paper text-xs">
			<h4>Hand, face up</h4>
			{#if pub.companyHand.length}
				<ul class="flex flex-wrap gap-1" aria-label="The Company’s hand">
					{#each pub.companyHand as card (card.card)}<li>
							<CardFace face={card.face} small />
						</li>{/each}
				</ul>
			{:else}
				<p class="text-ink-soft">No cards.</p>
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
	.post {
		display: flex;
		flex: 1;
		align-items: center;
		justify-content: center;
		border-radius: 999px;
		border: 2px solid var(--line-strong);
		background: var(--surface-2);
		padding: 0.25rem 0;
		font-weight: 700;
	}
	.post.out {
		background: var(--sunken);
		opacity: 0.5;
	}
	.svc {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.15rem;
		border-radius: 0.5rem;
		border: 2px solid var(--line-strong);
		background: var(--surface-2);
		padding: 0.4rem;
		text-align: center;
	}
</style>
