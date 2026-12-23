<!--
	The Woodland Alliance's board (RULES.md R8): the unrest track (what the next token costs and
	scores), the dens still in the box, and the supporters, face up for the Alliance
	alone. Numbers come from the engine's tables.
-->
<script lang="ts">
	import type { CardView, Alliance } from '#lib/engine/briarwood.js';
	import type { BoardActs } from './board-acts.js';
	import Press from './Press.svelte';
	import { tooltip } from '#lib/design/tooltip.js';
	import { unrestSpaceHelp } from './explain.js';
	import { RULES, SUIT_NAME, UNREST } from './data.js';
	import CardFace from './CardFace.svelte';
	import Sym from '#lib/design/Sym.svelte';
	import { BW } from './symbols.js';
	import SuitGlyph from './SuitGlyph.svelte';

	interface Props {
		alliance: Alliance;
		/** The supporters, when this is your own board. */
		supporters?: CardView[] | null;
		seat: number;
		/** Your own board's buttons: the track stirs unrest, the dens rise. */
		acts?: BoardActs;
	}
	let { alliance, supporters = null, seat, acts }: Props = $props();
	const out = $derived(UNREST - alliance.unrest);
</script>

<div class="flex flex-col gap-1.5 text-xs">
	<Press
		item={acts?.of('stir')}
		chosen={acts?.chosen}
		long
		says={out < UNREST
			? `${out} placed. The next takes ${RULES.unrestCost[out]} supporters for ${RULES.unrestPoints[out]} points`
			: 'all ten placed'}
	>
		<span class="track">
			<span class="flex items-center gap-1 font-semibold">
				<Sym set={BW} of="unrest" {seat} size={18} /> Unrest
				<span class="ml-auto font-normal text-ink-soft">
					{#if out < UNREST}
						next: {RULES.unrestCost[out]} supporter{RULES.unrestCost[out] > 1 ? 's' : ''}, +{RULES
							.unrestPoints[out]}
					{:else}all out{/if}
				</span>
			</span>
			<span class="spaces">
				{#each RULES.unrestCost as cost, i (i)}
					<span
						class="space"
						class:built={i < out}
						class:next={i === out}
						{@attach tooltip(unrestSpaceHelp(i, out))}
					>
						<b>+{RULES.unrestPoints[i]}</b>
						<span>{cost}<Sym set={BW} of="supporter" flat size={10} /></span>
					</span>
				{/each}
			</span>
		</span>
	</Press>
	<Press
		item={acts?.of('uprise')}
		chosen={acts?.chosen}
		long
		says="dens to raise: {alliance.dens.map((s) => SUIT_NAME[s]).join(', ') || 'none'}"
	>
		<span class="dens">
			<Sym set={BW} of="den" {seat} size={24} />
			<b>Dens</b>
			{#each ['fox', 'rabbit', 'mouse'] as const as s (s)}
				{@const built = !alliance.dens.includes(s)}
				<span class="den" class:built>
					<SuitGlyph suit={s} size={20} />{built ? 'out' : 'to raise'}
				</span>
			{/each}
		</span>
	</Press>
	{#if supporters?.length}
		<ul class="grid grid-cols-2 gap-1" aria-label="Your supporters">
			{#each supporters as c (c.card)}
				<li><CardFace face={c.face} small /></li>
			{/each}
		</ul>
	{/if}
</div>

<style>
	.track {
		display: grid;
		gap: 0.25rem;
		padding: 0.25rem 0.3rem;
	}
	.spaces {
		display: grid;
		grid-template-columns: repeat(10, minmax(0, 1fr));
		gap: 2px;
	}
	.space {
		display: grid;
		height: 2.1rem;
		place-content: center;
		place-items: center;
		border: 1px solid var(--line-strong);
		border-radius: 0.3rem;
		background: var(--surface);
		font-size: 0.7rem;
		line-height: 1.1;
		color: var(--ink);
	}
	.space > span {
		display: flex;
		align-items: center;
	}
	.space.built {
		background: var(--sunken);
		color: var(--ink-soft);
		text-decoration: line-through;
	}
	.space.next {
		border: 2px solid var(--ink);
	}
	.dens {
		display: flex;
		min-height: 2.2rem;
		align-items: center;
		gap: 0.35rem;
		padding: 0 0.3rem;
	}
	.den {
		display: flex;
		flex: 1;
		align-items: center;
		justify-content: center;
		gap: 0.2rem;
		color: var(--ink-soft);
	}
	.den.built {
		font-weight: 750;
		color: inherit;
	}
</style>
