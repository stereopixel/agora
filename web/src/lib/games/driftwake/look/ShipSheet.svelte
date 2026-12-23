<!--
	A player's sheet: the shared card of numbers (`PlayerSheet`), then their ship parts with what
	each does, their crew, the objectives they claimed and what their deck is made of.
-->
<script lang="ts">
	import PlayerSheet from '#lib/design/table/PlayerSheet.svelte';
	import Sheet from '#lib/design/Sheet.svelte';
	import type { Action, PrivateView, PublicView } from '#lib/engine/driftwake.js';
	import type { GameTable } from '../../table.svelte.js';
	import CardFace from '../CardFace.svelte';
	import ShipPartCard from '../ShipPartCard.svelte';
	import { CREW_BASE, RULES } from '../data.js';
	import { matFor } from '../mat.js';
	import { shipFacts } from '../ship.js';
	import { seatStatus } from '../words.js';

	interface Props {
		/** The ship shown; null while closed. */
		seat: number | null;
		watch: GameTable<PublicView, PrivateView, Action>;
		pub: PublicView;
		me: number;
		ondiscards: (seat: number) => void;
	}
	let { seat = $bindable(), watch, pub, me, ondiscards }: Props = $props();
	const p = $derived(seat === null ? null : pub.players[seat]);
	/** Being Mission Leader is a badge on the card already. */
	const doing = $derived.by(() => {
		const s = seat === null ? null : seatStatus(pub, seat, watch.waiting);
		return s === 'Mission Leader' ? null : s;
	});
	const deck = $derived(seat === null ? [] : shipFacts(pub, seat).deck);
</script>

<Sheet
	bind:open={() => seat !== null, (v) => (seat = v ? seat : null)}
	title={seat === null ? '' : seat === me ? 'Your ship' : `${watch.name(seat)}'s ship`}
	size={p && p.crew.length > 2 ? 'xl' : 'l'}
	glass
>
	{#if p && seat !== null}
		<PlayerSheet
			mat={matFor(pub, seat)}
			name={watch.name(seat)}
			avatar={watch.avatar(seat)}
			bot={watch.isBot(seat)}
			online={seat === me || watch.isBot(seat) || watch.online(seat)}
			you={seat === me}
			turn={watch.waiting.includes(seat) && pub.phase !== 'over'}
			status={doing}
		>
			<div class="holds" class:many={p.crew.length > 2}>
				<div class="col">
					<section>
						<h3>Ship parts</h3>
						<ul class="parts">
							{#each { length: RULES.sockets } as _, i (i)}
								<li><ShipPartCard id={p.shipParts[i] ?? null} /></li>
							{/each}
						</ul>
					</section>
					{#if p.claimed.length}
						<section>
							<h3>Objectives claimed</h3>
							{#each p.claimed as id (id)}
								<p><b>{RULES.objectives[id].name}</b> {RULES.objectives[id].text}</p>
							{/each}
						</section>
					{/if}
					<section>
						<h3>In the deck</h3>
						<ul class="deck">
							{#each deck as c (c.name)}<li><b class="num">{c.n}</b> {c.name}</li>{/each}
						</ul>
						<div class="foot">
							<p class="soft">Which of these are in hand stays secret.</p>
							<button type="button" class="btn-secondary h-11" onclick={() => ondiscards(seat!)}>
								Discards ({p.discard.length})
							</button>
						</div>
					</section>
				</div>
				{#if p.crew.length}
					<section>
						<h3>Crew</h3>
						<ul class="cards">
							{#each p.crew as id (id)}<li><CardFace face={CREW_BASE + id} /></li>{/each}
						</ul>
					</section>
				{/if}
			</div>
		</PlayerSheet>
	{/if}
</Sheet>

<style>
	.holds {
		display: grid;
		gap: 1rem 1.4rem;
	}
	.col {
		display: grid;
		align-content: start;
		gap: 1rem;
	}
	h3 {
		margin-bottom: 0.4rem;
		font: 600 0.75rem/1 var(--font-mono);
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}
	.parts {
		--card-window: 0.2rem;
		display: grid;
		grid-template-columns: 1fr 1fr;
		grid-auto-rows: minmax(4.6rem, auto);
		gap: 0.5rem;
	}
	.cards {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(8.4rem, 1fr));
		grid-auto-rows: minmax(11.8rem, auto);
		gap: 0.5rem;
	}
	.deck {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem;
	}
	.deck li {
		border-radius: 0.4rem;
		background: var(--dock-fill, var(--surface-2));
		padding: 0.15rem 0.55rem;
	}
	.foot {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.8rem;
		margin-top: 0.5rem;
	}
	.soft {
		font-size: 0.85rem;
	}
	/* a big crew stands beside the ship, so nothing scrolls */
	@media (min-width: 1024px) {
		.many {
			grid-template-columns: 24rem minmax(0, 1fr);
		}
	}
</style>
