<!--
	One seat's faction card, in two sides: Play shows its abilities, its turn and
	tracks as they stand now, and what it has crafted; Learn shows how it plays and scores, its
	pieces, its setup and what its mat's numbers mean. Anyone may read anyone's; only your own shows
	your supporters.
-->
<script lang="ts">
	import { seatVar } from '#lib/design/table/seats.js';
	import type { CardView, EdictAdd, PublicView } from '#lib/engine/briarwood.js';
	import CardFace from '../CardFace.svelte';
	import ItemGlyph from '../ItemGlyph.svelte';
	import { EFFECT_TEXT, ITEM_NAME, RULES, asWanderer, cardOf } from '../data.js';
	import { guideFor, withBox } from '../faction.js';
	import { matFor } from '../mat.js';
	import AllianceBoard from './AllianceBoard.svelte';
	import EyrieBoard from './EyrieBoard.svelte';
	import FactionLearn from './FactionLearn.svelte';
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

	const SIDES = [
		{ id: 'play', label: 'Play' },
		{ id: 'learn', label: 'Learn' }
	] as const;
	/** Which side shows: how it stands now, or how it works (kept while you switch seats). */
	let side = $state<'play' | 'learn'>('play');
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
	<section class="board" style:--c={seatVar(seat)} aria-label={guide.name}>
		<header>
			<span class="portrait">
				<PixelSprite art={ART} id={portraitOf(guide.faction)} scale={2} />
			</span>
			<div class="who">
				<h2>{guide.name}</h2>
				<p>
					{mine ? 'You' : name(seat)} · {p.dominance !== null
						? 'playing for dominance'
						: `${p.score} of ${pub.winPoints ?? RULES.winPoints} points`} · {p.hand} cards in hand
				</p>
			</div>
			<div class="sides" role="group" aria-label="What to show">
				{#each SIDES as x (x.id)}
					<button type="button" aria-pressed={side === x.id} onclick={() => (side = x.id)}>
						{x.label}
					</button>
				{/each}
			</div>
		</header>
		{#if side === 'play'}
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
					<CultBoard {pub} {guide} />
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
						<p class="text-ink-soft">Nothing yet.</p>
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
		{:else}
			<FactionLearn faction={guide.faction} {seat} goal={guide.goal} {numbers} />
		{/if}
	</section>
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
		font: 750 1.05rem/1.2 var(--font-brand);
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
		border-top: 1px solid var(--line);
		padding-top: 0.6rem;
	}
	.board {
		display: grid;
		gap: 0.85rem;
		min-width: 0;
		color: var(--ink);
	}
	header {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.6rem 0.8rem;
		border-bottom: 2px solid var(--ui-panel-line);
		padding-bottom: 0.7rem;
	}
	.who {
		min-width: 0;
		flex: 1 1 12rem;
		line-height: 1.25;
	}
	h2 {
		font: 800 1.4rem/1.15 var(--font-brand);
	}
	.who p {
		font-size: 0.85rem;
		color: var(--ink-soft);
	}
	.sides {
		display: flex;
		overflow: hidden;
		border: 2px solid var(--ui-panel-line);
		border-radius: 0.5rem;
	}
	.sides button {
		min-height: 2.75rem;
		min-width: 4.5rem;
		padding: 0 0.9rem;
		font-weight: 700;
	}
	.sides button:hover:not([aria-pressed='true']) {
		background: var(--surface-2);
	}
	.sides button:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: -4px;
	}
	.sides button[aria-pressed='true'] {
		background: var(--ink);
		color: var(--surface);
	}
	.portrait {
		display: grid;
		width: 3.5rem;
		height: 3.5rem;
		flex: none;
		place-items: center;
		overflow: hidden;
		border: 2px solid var(--c);
		border-radius: 0.5rem;
	}
</style>
