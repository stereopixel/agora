<!--
	The Ashfleet expansion for players, in plain words (the spec is
	crates/games/emberholm/ASHFLEET.md). Like a printed expansion's rulebook it covers only what
	changes: everything else is the base game's rules.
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
	import Resource from '../Resource.svelte';

	const builds = [
		{
			name: 'Guard',
			cost: ASH_COSTS.guard,
			note: 'A militia on an empty corner your road reaches.'
		},
		{ name: 'Promotion', cost: ASH_COSTS.promote, note: 'One rank up, once a turn per guard.' },
		{
			name: 'Activation',
			cost: ASH_COSTS.activate,
			note: 'Stands a guard up; it acts from your next turn.'
		},
		{
			name: 'Palisade',
			cost: ASH_COSTS.palisade,
			note: 'Under a city: +2 to your hand limit (3 at most).'
		}
	];
</script>

<div class="rules">
	<section>
		<h3>What changes</h3>
		<p>
			Raiders are sailing for the island. Cities now make <b>commodities</b>, which buy improvements
			in your cities; <b>guards</b> hold the coast; <b>progress cards</b> replace the development
			cards. The first player to <b>{ASH_WIN_POINTS} points on their own turn</b> wins.
		</p>
		<p class="mt-2">
			Your second opening placement is a <b>city</b>. Before the fleet lands for the first time the
			robber stays on its desert: a 7 still makes big hands discard, but nobody moves the robber.
		</p>
	</section>

	<section>
		<h3>The roll</h3>
		<p>
			You roll three dice: the two production dice and the <b>event die</b>. Three of its faces are
			ships: the fleet moves a step closer, and on the {FLEET_STEPS}th it lands. The other three are
			the gates of the Trade, the Politics and Science: everyone whose level on that track reaches
			the red die (level 1 on a red 1 or 2, one more number per level) draws that track's progress
			card.
		</p>
		<p class="mt-2">
			Then production: a city on a forest, pasture or mountain takes one resource and one commodity
			(<Resource resource={5} size="sm" /> paper, <Resource resource={6} size="sm" /> cloth,
			<Resource resource={7} size="sm" /> coin); on a hill or field, two resources.
		</p>
	</section>

	<section>
		<h3>The fleet lands</h3>
		<p>
			The fleet is as strong as the number of cities on the island; the island as strong as all the
			active guards together. If the fleet is stronger, the players with the least guard strength
			each lose a city (it becomes a settlement). If the island holds, the strongest player takes a
			<b>Shield</b> (1 point); several tied each draw a progress card instead. Then every guard stands
			down and the fleet sails home.
		</p>
	</section>

	<section>
		<h3>Guards</h3>
		<ul class="space-y-2.5">
			{#each builds as b (b.name)}
				<li class="flex items-start gap-3">
					<span class="flex w-24 shrink-0 flex-wrap gap-1 pt-0.5">
						{#each b.cost as n, r (r)}
							{#each Array(n) as _, i (i)}<Resource resource={r} size="sm" />{/each}
						{/each}
					</span>
					<span><b>{b.name}.</b> {b.note}</span>
				</li>
			{/each}
		</ul>
		<p class="mt-2">
			Militia count 1, veterans 2, champions 3; you have two of each. A guard blocks its corner: no
			one builds there and rivals' roads don't pass. An active guard can <b>move</b> along your
			roads, <b>push</b> a weaker rival guard off its corner, or <b>chase</b> the robber from a hex beside
			it. Acting makes it idle again.
		</p>
	</section>

	<section>
		<h3>City improvements</h3>
		<p>
			Three tracks of five levels. Level <i>n</i> costs <i>n</i> of the track's commodity, and you need
			a city.
		</p>
		<ul class="mt-2 space-y-1.5">
			{#each TRACKS as t (t)}
				<li class="flex items-start gap-2">
					<Resource resource={TRACK_GOOD[t]} size="sm" />
					<span>
						<b>{TRACK_NAMES[t]}.</b> Level 3: <b>{ABILITY[t].name}</b>, {ABILITY[
							t
						].text.toLowerCase()}
					</span>
				</li>
			{/each}
		</ul>
		<p class="mt-2">
			The first to level 4 of a track puts its <b>metropolis</b> on a city (+2 points, and the fleet can't
			take it). Whoever reaches level 5 first takes it over.
		</p>
	</section>

	<section>
		<h3>Progress cards</h3>
		<p>
			Play any number after your roll. You may hold {HELD_LIMIT}; drawing a fifth on someone else's
			turn makes you put one back. Charter and Press are points, shown as soon as they're drawn.
		</p>
		{#each TRACKS as t (t)}
			<h4 class="mt-3 font-semibold">{TRACK_NAMES[t]}</h4>
			<ul class="mt-1 space-y-1">
				{#each PROGRESS_DECK.filter((p) => p.track === t) as p (p.kind)}
					<li>
						<b>{PROGRESS_NAMES[p.kind]}</b> <span class="text-ink-soft">(×{p.count})</span>: {PROGRESS_TEXT[
							p.kind
						]}
					</li>
				{/each}
			</ul>
		{/each}
	</section>

	<section>
		<h3>Points</h3>
		<p>
			As in the base game (settlements 1, cities 2, the longest road 2), plus 2 per metropolis, 1
			per Shield, 1 per point card and 1 for holding the Factor. There are no development cards and
			no strongest watch.
		</p>
	</section>

	<section>
		<h3>Five or six players</h3>
		<p>
			The large island and paired turns, as in the base game, with {ASH_EDITIONS.large.perCommodity}
			of each commodity (not {ASH_EDITIONS.standard.perCommodity}) and {ASH_EDITIONS.large.shields}
			Shields. On a second turn you don't roll and trade only with the bank, but you may do everything
			else: build, use your guards, improve and play progress cards.
		</p>
	</section>
</div>
