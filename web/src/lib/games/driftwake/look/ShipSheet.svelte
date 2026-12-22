<!--
	One ship, opened (M16): a spacious centered modal showing the player's ship bay (4 sockets in
	a 2×2 grid over the painted hull schematic), hired crew portraits, claimed & secret objectives,
	key stats and deck breakdown.
-->
<script lang="ts">
	import Sheet from '#lib/design/Sheet.svelte';
	import { tooltip } from '#lib/design/tooltip.js';
	import type { PrivateView, PublicView } from '#lib/engine/driftwake.js';
	import CardFace from '../CardFace.svelte';
	import ShipPartCard from '../ShipPartCard.svelte';
	import { CREW_BASE, RULES } from '../data.js';
	import { paint } from '../paint.js';
	import { cssUrl, useArt } from '#lib/skins/art.js';
	import { shipFacts } from '../ship.js';

	const art = useArt('driftwake');

	interface Props {
		/** The ship shown; null while closed. */
		seat: number | null;
		pub: PublicView;
		me: number;
		priv: PrivateView | null;
		name: (seat: number) => string;
		/** Opens that seat's discards. */
		ondiscards: (seat: number) => void;
	}
	let { seat = $bindable(), pub, me, priv, name, ondiscards }: Props = $props();
	const p = $derived(seat === null ? null : pub.players[seat]);
	const facts = $derived(seat === null ? null : shipFacts(pub, seat));
	const title = $derived(seat === null ? '' : seat === me ? 'Your ship' : `${name(seat)}’s ship`);
</script>

<Sheet
	bind:open={() => seat !== null, (v) => (seat = v ? seat : null)}
	variant="center"
	class="dw-ship-modal"
	{title}
>
	{#if p && facts && seat !== null}
		<div class="flex flex-col gap-4 text-sm">
			<div class="top-strip flex flex-wrap items-center gap-3 rounded-xl p-3">
				<img
					src={paint.shipPawn(seat)}
					alt=""
					class="size-12 shrink-0 object-contain drop-shadow"
				/>
				<dl class="flex min-w-0 flex-1 flex-wrap gap-x-5 gap-y-1.5">
					{#each facts.rows as r (r.label)}
						<div class="flex flex-col" {@attach tooltip(r.help)}>
							<dt class="text-[0.7rem] font-semibold tracking-wide text-ink-soft uppercase">
								{r.label}
							</dt>
							<dd class="text-sm font-bold num">{r.value}</dd>
						</div>
					{/each}
				</dl>
				<button
					type="button"
					class="btn-secondary h-11 shrink-0 px-3.5"
					onclick={() => ondiscards(seat!)}
				>
					Discards ({p.discard.length})
				</button>
			</div>

			<div class="grid gap-4 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
				<section aria-label="Ship Parts" class="flex flex-col gap-2">
					<h3 class="font-semibold">
						Ship Parts <span class="font-normal text-ink-soft num">
							({p.shipParts.length} / {RULES.sockets})
						</span>
					</h3>
					<ul
						class="bay-grid grid grid-cols-1 gap-2 rounded-xl p-3 sm:grid-cols-2"
						style:--dw-bay={cssUrl(paint.shipBay(art()))}>
						{#each Array(RULES.sockets) as _, i (i)}
							<li>
								<ShipPartCard id={p.shipParts[i] ?? null} full empty="Empty socket" />
							</li>
						{/each}
					</ul>

					<section aria-label="Deck" class="mt-1">
						<h3 class="mb-1.5 font-semibold">In the deck</h3>
						<ul class="flex flex-wrap gap-1.5">
							{#each facts.deck as c (c.name)}
								<li class="rounded-full bg-surface-2 px-2.5 py-1 text-xs num">
									<b>{c.n}</b>
									{c.name}
								</li>
							{/each}
						</ul>
						<p class="mt-1 text-xs text-ink-soft">
							Where each card is now (hand, draw pile) stays secret.
						</p>
					</section>
				</section>

				<div class="flex flex-col gap-4">
					<section aria-label="Crew">
						<h3 class="mb-1.5 font-semibold">
							Crew <span class="font-normal text-ink-soft num">({p.crew.length})</span>
						</h3>
						<ul class="grid grid-cols-3 gap-2">
							{#each p.crew as id (id)}
								<li><CardFace face={CREW_BASE + id} /></li>
							{:else}
								<li class="col-span-3 rounded-lg bg-surface-2 px-3 py-2 text-xs text-ink-soft">
									No crew hired yet.
								</li>
							{/each}
						</ul>
					</section>

					<section aria-label="Objectives">
						<h3 class="mb-1.5 font-semibold">Objectives</h3>
						<ul class="grid gap-1.5">
							{#each p.claimed as id (id)}
								<li class="rounded-lg bg-surface-2 px-3 py-1.5">
									<b>{RULES.objectives[id].name}</b> · claimed
									<span class="block text-xs text-ink-soft">{RULES.objectives[id].text}</span>
								</li>
							{:else}
								{#if seat !== me || !priv?.objectives.length}
									<li class="rounded-lg bg-surface-2 px-3 py-2 text-xs text-ink-soft">
										None claimed yet.
									</li>
								{/if}
							{/each}
							{#if seat === me}
								{#each priv?.objectives ?? [] as a (a.card)}
									<li class="rounded-lg bg-surface-2 px-3 py-1.5">
										<b>{RULES.objectives[a.id].name}</b> · secret{a.met ? ' · met' : ''}
										<span class="block text-xs text-ink-soft">{RULES.objectives[a.id].text}</span>
									</li>
								{/each}
							{/if}
						</ul>
					</section>
				</div>
			</div>
		</div>
	{/if}
</Sheet>

<style>
	:global(.sheet.dw-ship-modal) {
		width: min(calc(100vw - 2rem), 56rem);
		max-height: min(90dvh, 48rem);
	}
	.top-strip {
		background: var(--surface-2);
		border: 1px solid var(--line);
	}
	.bay-grid {
		background:
			linear-gradient(180deg, rgb(12 18 32 / 0.56), rgb(12 18 32 / 0.72)),
			var(--dw-bay) center / cover no-repeat;
		border: 1px solid var(--line);
	}
</style>
