<!--
	The other seats: compact seat panels beside the board on wide screens (M16 `SeatPanel`: portrait,
	score, key numbers, their tracks or Edict, what they did last), or a strip of tiles over it.
	The faction name opens that seat's card.
-->
<script lang="ts">
	import OpponentMat from '#lib/design/table/OpponentMat.svelte';
	import SeatPanel from '#lib/design/table/SeatPanel.svelte';
	import { seatPanel } from './panel.js';
	import { ART, portraitOf } from '../px.js';
	import type { DeltaPulse } from '#lib/design/table/Delta.svelte';
	import type { Action, PrivateView, PublicView } from '#lib/engine/briarwood.js';
	import type { GameTable } from '../../table.svelte.js';
	import { FACTION_NAME, FACTION_SHORT } from '../data.js';
	import { eventText } from '../eventText.logic.js';
	import Holdings from '../Holdings.svelte';
	import { matFor } from '../mat.js';
	import type { Planner } from '../turn/planner.svelte.js';

	interface Props {
		watch: GameTable<PublicView, PrivateView, Action>;
		p: Planner;
		variant: 'rail' | 'strip';
		pulse: (seat: number) => DeltaPulse | null;
		onvisit: (seat: number) => void;
	}
	let { watch, p, variant, pulse, onvisit }: Props = $props();
	const pub = $derived(p.pub);
	const others = $derived(pub ? pub.players.map((_, s) => s).filter((s) => s !== p.me) : []);
	const factionOf = (s: number) => pub?.players[s]?.faction ?? null;
	const online = (s: number) => watch.isBot(s) || watch.online(s);

	const lastEvent = (s: number): string | null => {
		const e = [...(pub?.events ?? [])]
			.reverse()
			.find((x) => 'seat' in x && x.seat === s && x.type !== 'turn' && x.type !== 'drew');
		return e ? eventText(e, watch.name) : null;
	};
</script>

{#if variant === 'rail'}
	{#each others as s (s)}
		{@const f = factionOf(s)}
		{@const mat = pub ? matFor(pub, s) : null}
		{#if mat}
			<div data-tut="seat:{s}">
				<SeatPanel
					{...seatPanel(mat)}
					compact
					name={watch.name(s)}
					faction={f ? FACTION_NAME[f] : undefined}
					onfaction={f ? () => onvisit(s) : undefined}
					portrait={f ? ART.href(portraitOf(f)) : watch.avatar(s)}
					bot={watch.isBot(s)}
					online={online(s)}
					turn={watch.waiting.includes(s) && pub?.phase.type !== 'over'}
					last={lastEvent(s)}
				>
					<Holdings {pub} seat={s} me={p.me} compact pile={p.pile} edictPlan={p.edictPlan} />
				</SeatPanel>
			</div>
		{/if}
	{/each}
{:else}
	<ul class="bw-strip flex gap-2 overflow-x-auto px-2 pt-2 text-ink" aria-label="The other players">
		{#each others as s (s)}
			{@const f = factionOf(s)}
			<li data-tut="seat:{s}">
				<OpponentMat
					variant="mini"
					mat={matFor(pub!, s)}
					status={f ? FACTION_SHORT[f] : null}
					name={watch.name(s)}
					avatar={watch.avatar(s)}
					bot={watch.isBot(s)}
					online={online(s)}
					pulse={pulse(s)}
					onclick={() => onvisit(s)}
				/>
			</li>
		{/each}
	</ul>
{/if}

<style>
	/* wide enough for a phone tile to name its faction; the strip scrolls */
	.bw-strip :global(.mini) {
		min-width: 11.75rem;
		max-width: 13rem;
	}
</style>
