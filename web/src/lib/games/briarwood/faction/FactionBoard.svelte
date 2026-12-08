<!--
	One seat's faction board, laid out as the printed one would be: a banner with its name, what it
	is after, its own rules and its crafted cards, then its turn and tracks as they stand now.
	Anyone may read anyone's; only your own shows your supporters.
-->
<script lang="ts">
	import type { CardView, EdictAdd, Faction, PublicView } from '#lib/engine/briarwood.js';
	import CardFace from '../CardFace.svelte';
	import ItemGlyph from '../ItemGlyph.svelte';
	import { EFFECT_TEXT, ITEM_NAME, RULES, asWanderer, cardOf } from '../data.js';
	import { guideFor, withBox } from '../faction.js';
	import { matFor } from '../mat.js';
	import AllianceBoard from './AllianceBoard.svelte';
	import EyrieBoard from './EyrieBoard.svelte';
	import FactionCrest from './FactionCrest.svelte';
	import MarquiseBoard from './MarquiseBoard.svelte';
	import CompanyBoard from './CompanyBoard.svelte';
	import CorvidBoard from './CorvidBoard.svelte';
	import CultBoard from './CultBoard.svelte';
	import DuchyBoard from './DuchyBoard.svelte';
	import VagabondBoard from './VagabondBoard.svelte';

	let {
		pub: view,
		seat,
		me,
		name,
		pile,
		edictPlan
	}: {
		pub: PublicView;
		seat: number;
		me: number;
		name: (seat: number) => string;
		pile: CardView[];
		edictPlan: EdictAdd[];
	} = $props();

	const CLOTH: Record<Faction, string> = {
		marquise: 'cats',
		eyrie: 'eagles',
		alliance: 'hedgehogs',
		cult: 'lizards',
		company: 'otters',
		corvid: 'crows',
		duchy: 'moles',
		vagabond: 'otter',
		vagabond2: 'otter'
	};
	const pub = $derived(withBox(view, seat));
	const guide = $derived(guideFor(pub, seat));
	const p = $derived(pub.players[seat]);
	const mine = $derived(seat === me);
	/** The numbers on this seat's mat, named: there they show as pictures. */
	const numbers = $derived(matFor(pub, seat).stats);
	const kept = $derived(
		p.area.flatMap((c) => {
			const d = c.face !== null ? cardOf(c.face) : undefined;
			return d ? [{ key: c.card, face: c.face, d }] : [];
		})
	);
</script>

{#if guide}
	<div class="board" style="background: var(--bw-{CLOTH[guide.faction]})">
		<header class="flex items-center gap-3">
			<FactionCrest faction={guide.faction} {seat} size={60} />
			<div class="min-w-0 flex-1">
				<h3 class="text-xl leading-tight font-bold">{guide.name}</h3>
				<p class="text-sm">
					<b>{mine ? 'You' : name(seat)}</b> ·
					{p.dominance !== null
						? 'playing for dominance'
						: `${p.score} of ${RULES.winPoints} points`}
					· {p.hand} cards in hand
				</p>
			</div>
		</header>

		<section class="bw-paper banner text-xs">
			<p class="italic">{guide.goal}</p>
			<dl class="traits">
				{#each guide.traits as t (t.name)}
					<div>
						<dt class="font-bold">{t.name}</dt>
						<dd>{t.text}</dd>
					</div>
				{/each}
			</dl>
			<div class="crafted">
				<h4 class="text-center font-bold">Crafted</h4>
				{#if !kept.length && !p.crafted.length}
					<p class="text-center text-ink-soft">Nothing yet.</p>
				{/if}
				{#if p.crafted.length}
					<ul class="flex flex-wrap justify-center gap-2" aria-label="Crafted items">
						{#each p.crafted as item, i (i)}
							<li class="flex items-center gap-1">
								<ItemGlyph {item} size={18} />{ITEM_NAME[item]}
							</li>
						{/each}
					</ul>
				{/if}
				{#each kept as k (k.key)}
					<div class="mt-1.5 flex gap-2">
						<span class="w-20 shrink-0"><CardFace face={k.face} small /></span>
						<span>
							{k.d.kind.type === 'persistent'
								? EFFECT_TEXT[k.d.kind.effect]
								: k.d.kind.type === 'dominance'
									? 'Playing to win by ruling, not by points.'
									: ''}
						</span>
					</div>
				{/each}
			</div>
		</section>

		{#if numbers.length}
			<section class="bw-paper text-xs">
				<h4>The numbers on the mat</h4>
				<ul class="legend">
					{#each numbers as n (n.id)}
						<li>
							{#if n.glyph}
								<svg viewBox={n.glyph.viewBox} class="size-4 flex-none" aria-hidden="true">
									<path d={n.glyph.d} fill="none" stroke="currentColor" stroke-width="1.8" />
								</svg>
							{/if}
							<span class="min-w-0 flex-1">{n.label}</span>
							<b class="tabular-nums">{n.value}{n.max !== undefined ? `/${n.max}` : ''}</b>
						</li>
					{/each}
				</ul>
			</section>
		{/if}

		{#if guide.faction === 'marquise'}
			<MarquiseBoard {pub} {seat} {guide} />
		{:else if guide.faction === 'eyrie'}
			<EyrieBoard {pub} {seat} {guide} plan={mine ? edictPlan : []} />
		{:else if guide.faction === 'alliance'}
			<AllianceBoard {pub} {seat} {guide} supporters={mine ? pile : null} />
		{:else if guide.faction === 'cult'}
			<CultBoard {pub} {seat} {guide} />
		{:else if guide.faction === 'company'}
			<CompanyBoard {pub} {seat} {guide} />
		{:else if guide.faction === 'duchy'}
			<DuchyBoard {pub} {seat} {guide} />
		{:else if guide.faction === 'corvid'}
			<CorvidBoard {pub} {seat} {guide} />
		{:else}
			<VagabondBoard pub={asWanderer(pub, guide.faction)} {guide} />
		{/if}
	</div>
{/if}

<style>
	.board {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		border-radius: 0.9rem;
		padding: 0.75rem;
		color: var(--bw-on-cloth);
		container-type: inline-size;
	}
	.banner {
		display: grid;
		gap: 0.6rem;
	}
	.traits {
		display: grid;
		gap: 0.4rem 0.9rem;
	}
	.legend {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(14rem, 1fr));
		gap: 0.3rem 0.9rem;
	}
	.legend li {
		display: flex;
		align-items: center;
		gap: 0.4rem;
	}
	.crafted {
		border-radius: 0.5rem;
		border: 1px dashed var(--line-strong);
		padding: 0.35rem 0.5rem;
	}
	@container (min-width: 46rem) {
		.banner {
			grid-template-columns: minmax(0, 1fr) minmax(0, 3fr) minmax(0, 1.3fr);
		}
		.traits {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
</style>
