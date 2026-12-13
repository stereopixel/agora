<!--
	One seat's faction card, two-faced (M16 `FlipCard`): Play shows its abilities, its turn and
	tracks as they stand now, and what it has crafted; Learn shows how it plays and scores, its
	pieces, its setup and what its mat's numbers mean. Anyone may read anyone's; only your own shows
	your supporters.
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
	import FactionLearn from './FactionLearn.svelte';
	import FlipCard from '#lib/design/FlipCard.svelte';
	import PixelSprite from '#lib/games/PixelSprite.svelte';
	import { ART, portraitOf } from '../px.js';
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
	/** Which face shows: Play, or Learn (kept while you switch seats). */
	let side = $state<'front' | 'back'>('front');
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
	<FlipCard
		bind:face={side}
		title={guide.name}
		subtitle="{mine ? 'You' : name(seat)} · {p.dominance !== null
			? 'playing for dominance'
			: `${p.score} of ${RULES.winPoints} points`} · {p.hand} cards in hand"
		cloth="var(--bw-{CLOTH[guide.faction]})"
		onCloth="var(--bw-on-cloth)"
	>
		{#snippet crest()}
			<span class="portrait" style="--c: var(--seat-{seat % 8})">
				<PixelSprite art={ART} id={portraitOf(guide.faction)} scale={2} />
			</span>
		{/snippet}
		{#snippet front()}
			<div class="play">
				<section>
					<h3>Abilities</h3>
					<dl class="traits">
						{#each guide.traits as t (t.name)}
							<div>
								<dt>{t.name}</dt>
								<dd>{t.text}</dd>
							</div>
						{/each}
					</dl>
				</section>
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
				<section class="crafted">
					<h3>Crafted</h3>
					{#if !kept.length && !p.crafted.length}
						<p class="text-on-paper-soft">Nothing yet.</p>
					{/if}
					{#if p.crafted.length}
						<ul class="flex flex-wrap gap-x-3 gap-y-1" aria-label="Crafted items">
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
				</section>
			</div>
		{/snippet}
		{#snippet back()}
			<FactionLearn faction={guide.faction} {seat} goal={guide.goal} {numbers} />
		{/snippet}
	</FlipCard>
{/if}

<style>
	.play {
		display: flex;
		flex-direction: column;
		gap: 0.85rem;
		font-size: 0.9375rem;
		line-height: 1.4;
		container-type: inline-size;
	}
	h3 {
		margin-bottom: 0.3rem;
		font-family: var(--font-display);
		font-size: 1.15rem;
		font-weight: 600;
	}
	.traits {
		display: grid;
		gap: 0.45rem 1.2rem;
	}
	.traits dt {
		font-weight: 750;
	}
	@container (min-width: 40rem) {
		.traits {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
	.crafted {
		border-top: 1px dashed var(--paper-line);
		padding-top: 0.6rem;
	}
	.portrait {
		display: grid;
		width: 4.25rem;
		height: 4.25rem;
		place-items: center;
		border: 2px solid var(--plate-edge);
		border-radius: 6px;
		background: var(--plate-sunk);
		box-shadow: inset 0 0 0 2px var(--c);
	}
</style>
