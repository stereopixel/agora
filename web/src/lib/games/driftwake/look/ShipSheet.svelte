<!--
	One ship, opened: its shipParts and crew in full, its claimed objectives, the numbers and what is
	in its deck. Only public knowledge, plus your own objectives on your own ship.
-->
<script lang="ts">
	import Sheet from '#lib/design/Sheet.svelte';
	import { tooltip } from '#lib/design/tooltip.js';
	import type { PrivateView, PublicView } from '#lib/engine/driftwake.js';
	import CardFace from '../CardFace.svelte';
	import ShipPartCard from '../ShipPartCard.svelte';
	import { CREW_BASE, RULES } from '../data.js';
	import { shipFacts } from '../ship.js';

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

<Sheet bind:open={() => seat !== null, (v) => (seat = v ? seat : null)} variant="side" {title}>
	{#if p && facts && seat !== null}
		<div class="flex flex-col gap-4 text-sm">
			<dl class="grid grid-cols-2 gap-x-3 gap-y-1">
				{#each facts.rows as r (r.label)}
					<div
						class="flex justify-between gap-2 border-b border-line py-1"
						{@attach tooltip(r.help)}
					>
						<dt class="text-ink-soft">{r.label}</dt>
						<dd class="text-right font-semibold tabular-nums">{r.value}</dd>
					</div>
				{/each}
			</dl>
			<button type="button" class="btn-secondary h-11" onclick={() => ondiscards(seat!)}>
				Look through the discards ({p.discard.length})
			</button>

			<section aria-label="Ship Parts">
				<h3 class="mb-1.5 font-semibold">Ship Parts ({p.shipParts.length} of {RULES.sockets})</h3>
				<ul class="grid gap-1.5">
					{#each p.shipParts as id (id)}<li><ShipPartCard {id} full /></li>{:else}
						<li class="text-ink-soft">None installed.</li>
					{/each}
				</ul>
			</section>

			<section aria-label="Crew">
				<h3 class="mb-1.5 font-semibold">Crew ({p.crew.length})</h3>
				<ul class="grid grid-cols-3 gap-1.5">
					{#each p.crew as id (id)}<li><CardFace face={CREW_BASE + id} /></li>{:else}
						<li class="col-span-3 text-ink-soft">None hired.</li>
					{/each}
				</ul>
			</section>

			<section aria-label="Objectives">
				<h3 class="mb-1.5 font-semibold">Objectives</h3>
				<ul class="grid gap-1">
					{#each p.claimed as id (id)}
						<li class="rounded-md bg-surface-2 px-2 py-1">
							<b>{RULES.objectives[id].name}</b> · claimed
							<span class="block text-xs text-ink-soft">{RULES.objectives[id].text}</span>
						</li>
					{:else}
						<li class="text-ink-soft">None claimed yet.</li>
					{/each}
					{#if seat === me}
						{#each priv?.objectives ?? [] as a (a.card)}
							<li class="rounded-md bg-surface-2 px-2 py-1">
								<b>{RULES.objectives[a.id].name}</b> · only you see this{a.met ? ' · met' : ''}
								<span class="block text-xs text-ink-soft">{RULES.objectives[a.id].text}</span>
							</li>
						{/each}
					{/if}
				</ul>
			</section>

			<section aria-label="Deck">
				<h3 class="mb-1.5 font-semibold">In the deck</h3>
				<ul class="flex flex-wrap gap-1.5">
					{#each facts.deck as c (c.name)}
						<li class="rounded-full bg-surface-2 px-2.5 py-1 tabular-nums">
							<b>{c.n}</b>
							{c.name}
						</li>
					{/each}
				</ul>
				<p class="mt-1 text-xs text-ink-soft">
					Where each card is now (hand, draw pile) stays secret.
				</p>
			</section>
		</div>
	{/if}
</Sheet>
