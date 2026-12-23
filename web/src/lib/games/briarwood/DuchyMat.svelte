<!--
	The Underground Duchy's board (UNDERWORLD.md UW10): what waits in the Burrow and stands on the
	map, then its nine ministers rank by rank with what each does. Yours are the buttons: a swayed
	one acts in Parliament, one not yet won over is swayed after it.
-->
<script lang="ts">
	import type { PublicView } from '#lib/engine/briarwood.js';
	import Sym from '#lib/design/Sym.svelte';
	import { tooltip } from '#lib/design/tooltip.js';
	import type { BoardActs } from './board-acts.js';
	import { MINISTER_DOES, ranksOf } from './ministers.js';
	import Press from './Press.svelte';
	import { BW, warriorPic } from './symbols.js';
	import { MINISTER_NAME, MINISTER_TEXT } from './underworld.js';

	let { pub, seat, acts }: { pub: PublicView; seat: number; acts?: BoardActs } = $props();
	const d = $derived(pub.duchy!);
	const burrow = $derived(pub.glades[pub.glades.length - 1]?.warriors[6] ?? 0);
	const out = $derived([
		{ of: 'citadel', n: 3 - d.citadels, does: 'recruit', tip: 'Citadels: more warriors at Dawn.' },
		{ of: 'market', n: 3 - d.markets, does: 'draw', tip: 'Markets: a card more at Dusk each.' },
		{ of: 'tunnel', n: 3 - d.tunnels, does: 'link', tip: 'Tunnels link glades to the Burrow.' }
	] as const);
</script>

<div class="board">
	<ul class="out">
		<li {@attach tooltip('Warriors in the Burrow: they dig, or walk out of a tunnel.')}>
			<img src={warriorPic('duchy', seat)} alt="" draggable="false" />
			<b>{burrow}</b><span>in Burrow</span>
		</li>
		{#each out as x (x.of)}
			<li {@attach tooltip(x.tip)}>
				<Sym set={BW} of={x.of} {seat} size={22} />
				<b>{x.n}<small>/3</small></b><span>{x.does}</span>
			</li>
		{/each}
	</ul>
	{#each ranksOf(d) as r (r.id)}
		<section aria-label={r.name}>
			<h4>
				{r.name}<span>sway: {r.cards} cards, +{r.points}</span>
				<i role="img" aria-label="{r.crowns} crowns left">
					{#each { length: 3 } as _, i (i)}<em class:spent={i >= r.crowns}></em>{/each}
				</i>
			</h4>
			<ul class="three">
				{#each r.ministers as m (m)}
					{@const swayed = d.swayed.includes(m)}
					{@const used = d.used.includes(m)}
					<li class="minister" class:swayed class:used>
						<Press
							item={acts?.minister(m)}
							chosen={acts?.chosen}
							says="{swayed ? 'swayed' : 'not swayed'}. {MINISTER_TEXT[m]}"
							tip={MINISTER_TEXT[m]}
						>
							<span class="in">
								<b>{MINISTER_NAME[m]}</b><span>{used ? 'Has acted' : MINISTER_DOES[m]}</span>
							</span>
						</Press>
					</li>
				{/each}
			</ul>
		</section>
	{/each}
</div>

<style>
	.board {
		display: grid;
		gap: 0.45rem;
		font-size: 0.75rem;
	}
	.out {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 0.25rem;
	}
	.out li {
		display: grid;
		grid-template-columns: auto 1fr;
		align-items: center;
		column-gap: 0.25rem;
	}
	.out img {
		width: 22px;
		height: 24px;
		object-fit: contain;
	}
	.out b {
		font-size: 0.95rem;
	}
	.out small {
		font-size: 0.7rem;
		font-weight: 500;
		color: var(--ink-soft);
	}
	.out span {
		grid-column: 1 / -1;
		color: var(--ink-soft);
		line-height: 1.1;
	}
	h4 {
		display: flex;
		align-items: center;
		gap: 0.45rem;
		margin-bottom: 0.2rem;
		font-weight: 800;
	}
	h4 span {
		font-weight: 500;
		color: var(--ink-soft);
	}
	h4 i {
		display: flex;
		margin-left: auto;
		gap: 0.2rem;
	}
	em {
		width: 0.6rem;
		height: 0.6rem;
		border: 1.5px solid var(--ink);
		border-radius: 50%;
		background: var(--accent);
	}
	em.spent {
		background: none;
		opacity: 0.4;
	}
	.three {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.3rem;
	}
	.minister {
		height: 2.9rem;
		border: 1px dashed var(--line-strong);
		border-radius: 0.45rem;
		color: var(--ink-soft);
	}
	.minister.swayed {
		border: 1.5px solid var(--ink);
		background: var(--surface-2);
		color: var(--ink);
	}
	.minister.used {
		opacity: 0.6;
	}
	.in {
		display: grid;
		height: 100%;
		align-content: center;
		padding: 0 0.35rem;
		line-height: 1.12;
	}
	.in b {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.in span {
		font-size: 0.68rem;
	}
	@container (max-width: 15rem) {
		.minister {
			height: 3.3rem;
		}
		.in {
			padding: 0 0.2rem;
		}
		.in b {
			font-size: 0.7rem;
			letter-spacing: -0.02em;
			white-space: normal;
		}
		.in span {
			font-size: 0.64rem;
			letter-spacing: -0.02em;
		}
	}
	/* a tablet on its side, or a low window: closer together, so your side fits without a scroll */
	@media (min-width: 768px) and (max-height: 820px) {
		.board {
			gap: 0.25rem;
		}
		h4 {
			margin-bottom: 0.1rem;
		}
		.minister {
			height: 2.75rem;
		}
		.in b {
			font-size: 0.68rem;
			letter-spacing: -0.045em;
		}
		.in span {
			font-size: 0.64rem;
			letter-spacing: -0.02em;
			line-height: 1.02;
		}
		.in {
			padding: 0 0.2rem;
		}
	}
</style>
