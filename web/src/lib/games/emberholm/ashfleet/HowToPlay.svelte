<!--
	The Ashfleet expansion for players, its rulebook's Learn page (the spec is
	crates/games/emberholm/ASHFLEET.md): each rule short, with a picture from the game's own painted
	pieces; what is easy to miss in a callout. Like a printed expansion's rulebook it covers only
	what changes: everything else is the base game's rules. Numbers come from the engine's tables.
-->
<script lang="ts">
	import {
		ABILITY,
		ASH_COSTS,
		ASH_EDITIONS,
		ASH_WIN_POINTS,
		FLEET_STEPS,
		HELD_LIMIT,
		PROGRESS_DECK,
		PROGRESS_NAMES,
		PROGRESS_TEXT,
		TRACK_GOOD,
		TRACK_NAMES,
		TRACKS
	} from '#lib/engine/ashfleet.js';
	import Rule from '#lib/design/rulebook/Rule.svelte';
	import Callout from '#lib/design/rulebook/Callout.svelte';
	import { useArt } from '#lib/skins/art.js';
	import Resource from '../Resource.svelte';
	import { paint, type PlainPart, type SeatPiece } from '../paint.js';

	const artRoot = useArt('emberholm');
	const sea = $derived(`url('${paint.sea(artRoot())}')`);
	const SEAT = 0;
	const GUARD_COSTS = [
		{ name: 'Militia', cost: ASH_COSTS.guard, note: 'on an empty corner your road reaches' },
		{ name: 'Promotion', cost: ASH_COSTS.promote, note: 'one rank up, once a turn per guard' },
		{ name: 'Activation', cost: ASH_COSTS.activate, note: 'stands it up; it acts from next turn' }
	];
</script>

{#snippet piece(id: SeatPiece, cls = 'piece')}
	<img class={cls} src={paint.piece(artRoot(), id, SEAT)} alt="" />
{/snippet}
{#snippet part(id: PlainPart, cls = 'piece')}
	<img class={cls} src={paint.part(artRoot(), id)} alt="" />
{/snippet}
{#snippet card(name: string)}
	<img class="card" src={paint.card(artRoot(), name)} alt="" />
{/snippet}

<div class="rules eh-learn" style:--eh-sea={sea}>
	<Rule
		title="What changes"
		lead="Raiders sail for the island. First to {ASH_WIN_POINTS} points on their own turn wins."
	>
		{#snippet art()}
			{@render part('fleet', 'piece big')}
		{/snippet}
		<p>
			Cities now make <b>commodities</b>, which buy <b>improvements</b>; <b>guards</b> hold the
			coast; <b>progress cards</b> replace the development cards.
		</p>
		<ul>
			<li>Your second opening placement is a <b>city</b>.</li>
			<li>There are no development cards and no strongest watch.</li>
		</ul>
		<Callout kind="careful">
			<p>
				Until the fleet first lands the robber stays on its desert: a 7 still halves big hands, but
				nobody moves the robber.
			</p>
		</Callout>
	</Rule>

	<Rule title="The event die" lead="Three dice: the event die is resolved first.">
		{#snippet art()}
			<div class="faces">
				{@render part('event-ship', 'face')}{@render part('event-trade', 'face')}
				{@render part('event-politics', 'face')}{@render part('event-science', 'face')}
			</div>
		{/snippet}
		<ul>
			<li><b>A ship</b> (three faces): the fleet sails a step closer.</li>
			<li>
				<b>A gate</b> (Trade, Politics or Science): everyone whose level on that track reaches the red
				die draws that track's progress card. Level 1 draws on a red 1 or 2, one more number per level.
			</li>
		</ul>
	</Rule>

	<Rule title="Commodities" lead="A city on a forest, pasture or mountain takes a commodity too.">
		{#snippet art()}
			<div class="fan">{@render card('paper')}{@render card('cloth')}{@render card('coin')}</div>
		{/snippet}
		<ul class="plain goods">
			<li><Resource resource={5} size="sm" /> <b>Paper</b> from forests, with 1 lumber</li>
			<li><Resource resource={6} size="sm" /> <b>Cloth</b> from pastures, with 1 wool</li>
			<li><Resource resource={7} size="sm" /> <b>Coin</b> from mountains, with 1 ore</li>
		</ul>
		<p>A city on hills or fields takes 2 resources, as before.</p>
	</Rule>

	<Rule title="The fleet lands" lead="On the {FLEET_STEPS}th step it attacks.">
		{#snippet art()}
			<img class="lane" src={paint.fleetLane(artRoot())} alt="" />
		{/snippet}
		<p>
			The fleet is as strong as the number of <b>cities</b> on the island; the island as strong as
			all the <b>active guards</b> together.
		</p>
		<ul>
			<li>
				<b>Fleet stronger:</b> the players with the least guard strength each lose a city (it becomes
				a settlement).
			</li>
			<li>
				<b>Island holds:</b> the strongest takes a <b>Shield</b> (1 point); players tied each draw a progress
				card instead.
			</li>
		</ul>
		<p>Then every guard stands down and the fleet sails home.</p>
	</Rule>

	<Rule title="Guards" lead="They stand on corners: standing when active, seated when idle.">
		{#snippet art()}
			<div class="pair">
				{@render piece('militia')}{@render piece('veteran')}{@render piece('champion')}
				{@render piece('champion-idle')}
			</div>
		{/snippet}
		<ul class="plain costs">
			{#each GUARD_COSTS as b (b.name)}
				<li>
					<span class="cost">
						{#each b.cost as n, r (r)}
							{#each Array(n) as _, k (k)}<Resource resource={r} size="sm" />{/each}
						{/each}
					</span>
					<span><b>{b.name}</b> <span class="soft">· {b.note}</span></span>
				</li>
			{/each}
		</ul>
		<p>
			Militia count 1, veterans 2, champions 3; you have two of each. A guard blocks its corner. An
			active guard can <b>move</b> along your roads, <b>push</b> a weaker rival off its corner, or
			<b>chase</b> the robber from a hex beside it; acting makes it idle again.
		</p>
	</Rule>

	<Rule title="Palisades" lead="A ring under a city: your hand limit goes up by 2.">
		{#snippet art()}
			<div class="walled">
				<!-- the ring, the city in it, then the ring's front stakes again over the city's foot -->
				{@render part('palisade', 'stakes')}
				{@render piece('city', 'piece in-ring')}
				{@render part('palisade', 'stakes front')}
			</div>
		{/snippet}
		<p>
			Costs
			{#each ASH_COSTS.palisade as n, r (r)}
				{#each Array(n) as _, k (k)}<Resource resource={r} size="sm" />{/each}
			{/each}; three at most. A city the fleet takes loses its palisade.
		</p>
	</Rule>

	<Rule
		title="Improvements"
		lead="Three tracks of five levels: level n costs n of the track's commodity."
	>
		{#snippet art()}
			<div class="pair">
				{@render piece('metro-trade')}{@render piece('metro-politics')}{@render piece(
					'metro-science'
				)}
			</div>
		{/snippet}
		<ul class="plain goods">
			{#each TRACKS as t (t)}
				<li>
					<img class="face sm" src={paint.part(artRoot(), `event-${t}`)} alt="" />
					<Resource resource={TRACK_GOOD[t]} size="sm" />
					<span>
						<b>{TRACK_NAMES[t]}.</b> Level 3: <b>{ABILITY[t].name}</b>, {ABILITY[
							t
						].text.toLowerCase()}
					</span>
				</li>
			{/each}
		</ul>
		<p>
			You need a city to improve. The first to level 4 of a track puts its <b>metropolis</b> on a city:
			+2 points, and the fleet can't take it. Whoever reaches level 5 first takes it over.
		</p>
	</Rule>

	<Rule title="Progress cards" lead="Play any number after your roll.">
		{#snippet art()}
			<div class="fan">
				{@render card('back-trade')}{@render card('back-politics')}{@render card('back-science')}
			</div>
		{/snippet}
		<p>
			You may hold {HELD_LIMIT}; drawing one more on someone else's turn makes you put one back.
			<b>Charter</b> and <b>Press</b> are points, shown as soon as they're drawn. Augury is played before
			you roll.
		</p>
		{#each TRACKS as t (t)}
			<h4>{TRACK_NAMES[t]}</h4>
			<ul class="plain deck">
				{#each PROGRESS_DECK.filter((p) => p.track === t) as p (p.kind)}
					<li>
						<img class="mini" src={paint.card(artRoot(), p.kind)} alt="" />
						<span>
							<b>{PROGRESS_NAMES[p.kind]}</b> <span class="soft">×{p.count}</span>
							{PROGRESS_TEXT[p.kind]}
						</span>
					</li>
				{/each}
			</ul>
		{/each}
	</Rule>

	<Rule title="Points" lead="The base game's, plus Ashfleet's.">
		{#snippet art()}
			<div class="pair">{@render part('shield')}{@render part('factor')}</div>
		{/snippet}
		<p>
			Settlements 1, cities 2, the longest road 2; then 2 per metropolis, 1 per Shield, 1 per point
			card and 1 for holding the Factor.
		</p>
	</Rule>

	<Rule title="Five or six players" lead="The large island and paired turns, as in the base game.">
		<p>
			{ASH_EDITIONS.large.perCommodity} of each commodity (not {ASH_EDITIONS.standard.perCommodity})
			and {ASH_EDITIONS.large.shields} Shields. On a second turn you don't roll and trade only with the
			bank, but you may build, use your guards, improve and play progress cards.
		</p>
	</Rule>
</div>

<style>
	.eh-learn :global(.art .frame) {
		background: var(--eh-sea) center / 12em repeat;
	}
	.pair,
	.fan,
	.faces {
		display: flex;
		gap: 0.3em;
		justify-content: center;
		align-items: flex-end;
	}
	.piece {
		height: 4.6em;
		width: auto;
	}
	.piece.big {
		height: 7em;
	}
	.face {
		width: 2.3em;
		height: 2.3em;
	}
	.face.sm {
		width: 1.6em;
		height: 1.6em;
		flex: none;
	}
	.lane {
		width: 100%;
		border-radius: 0.3em;
	}
	.walled {
		position: relative;
		width: 8em;
		height: 7.5em;
	}
	.stakes {
		position: absolute;
		bottom: 0;
		left: 0;
		width: 100%;
	}
	.stakes.front {
		clip-path: inset(51% 0 0 0);
	}
	.in-ring {
		position: absolute;
		bottom: 1.6em;
		left: 50%;
		translate: -50% 0;
	}
	.card {
		height: 6em;
		aspect-ratio: 2 / 3;
		border-radius: 0.35em;
		box-shadow: 0 2px 6px rgb(0 0 0 / 0.4);
	}
	.fan .card + .card {
		margin-left: -1.2em;
		transform: rotate(7deg);
	}
	.goods li,
	.costs li,
	.deck li {
		display: flex;
		align-items: center;
		gap: 0.5em;
	}
	.goods,
	.costs,
	.deck {
		display: grid;
		gap: 0.45em;
		margin-bottom: 0.6em;
	}
	.cost {
		display: flex;
		gap: 0.15em;
		min-width: 4em;
	}
	.mini {
		height: 3em;
		aspect-ratio: 2 / 3;
		border-radius: 0.2em;
		flex-shrink: 0;
		object-fit: cover;
	}
	.soft {
		color: var(--ink-soft);
	}
</style>
