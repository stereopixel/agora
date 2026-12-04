<!-- The table's side panels: Factions, Players and the log. -->
<script lang="ts">
	import type { GameTable } from '../table.svelte.js';
	import PlayersPanel from '../PlayersPanel.svelte';
	import type {
		Action,
		EdictAdd,
		CardView,
		PrivateView,
		PublicView
	} from '#lib/engine/briarwood.js';
	import CardFace from './CardFace.svelte';
	import Holdings from './Holdings.svelte';
	import TurnLog from '#lib/design/table/TurnLog.svelte';
	import { FACTION_NAME, FACTION_SHORT } from './data.js';
	import { eventText } from './eventText.logic.js';

	let {
		id,
		watch,
		pub,
		priv,
		me,
		pile,
		edictPlan,
		name
	}: {
		id: string;
		watch: GameTable<PublicView, PrivateView, Action>;
		pub: PublicView | null;
		priv: PrivateView | null;
		me: number;
		pile: CardView[];
		edictPlan: EdictAdd[];
		name: (seat: number) => string;
	} = $props();
</script>

{#if id === 'factions'}
	<div class="flex flex-col gap-5">
		{#each pub?.players ?? [] as p, s (s)}
			{#if p.faction}
				<section class="flex flex-col gap-2">
					<h3 class="text-sm font-semibold">{name(s)}: the {FACTION_NAME[p.faction]}</h3>
					<Holdings {pub} seat={s} {me} compact={false} {pile} {edictPlan} />
				</section>
			{/if}
		{/each}
		{#each priv?.seen ?? [] as h (h.seat)}
			<section class="flex flex-col gap-2">
				<h3 class="text-sm font-semibold">{name(h.seat)}’s hand, as you saw it</h3>
				<ul class="grid grid-cols-2 gap-1.5">
					{#each h.cards as c (c.card)}<li><CardFace face={c.face} small /></li>{/each}
				</ul>
			</section>
		{/each}
	</div>
{:else if id === 'players'}
	<PlayersPanel {watch} seats={pub?.players.map((_, s) => s) ?? [0]} />
{:else if pub?.events.length}
	<TurnLog
		events={pub.events}
		{name}
		line={(e) => eventText(e, name)}
		tag={(s) => (pub.players[s]?.faction ? FACTION_SHORT[pub.players[s].faction!] : null)}
	/>
{:else}
	<p class="text-sm text-ink-soft">What happens in the woods shows up here.</p>
{/if}
