<!--
	Emberholm's rules for players, in plain words: everything a first game needs, in the order a
	table meets it (the spec is crates/games/emberholm/RULES.md). The numbers come from the
	engine's tables (`#lib/engine/emberholm.ts`), so they can't drift from the game.
-->
<script lang="ts">
	import {
		COSTS,
		DEV_NAMES,
		DEV_TEXT,
		EDITIONS,
		HAND_LIMIT,
		RESOURCE_NAMES,
		TERRAIN_NAMES,
		WIN_POINTS,
		YIELDS,
		type Dev,
		type Terrain
	} from '#lib/engine/emberholm.js';
	import CornerFigure from './CornerFigure.svelte';
	import Resource from './Resource.svelte';

	const { standard, large } = EDITIONS;
	const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

	/** R1.3: the base island's terrains, with what each yields and how many each island has. */
	const terrains = (Object.keys(TERRAIN_NAMES) as Terrain[]).filter((t) => standard.terrains[t]);

	const builds = [
		{
			name: 'Road',
			cost: COSTS.road,
			note: 'On an empty side touching your settlement or city, or the end of one of your roads. A road can’t carry on through a corner where a rival has built.'
		},
		{
			name: 'Settlement',
			cost: COSTS.settlement,
			note: '1 point. On an empty corner one of your roads reaches, keeping the distance rule: none of the three corners next to it may hold a settlement or city, yours included.'
		},
		{
			name: 'City',
			cost: COSTS.city,
			note: '2 points. Replaces one of your settlements, which goes back to your supply. A city takes two cards where a settlement takes one.'
		},
		{
			name: 'Development card',
			cost: COSTS.card,
			note: 'Drawn from the top of the deck and kept secret. When the deck runs out, no more can be bought.'
		}
	];
	/** R1.7: each island's development deck. */
	const devs = (Object.keys(DEV_NAMES) as Dev[]).map(
		(d) => [d, standard.devDeck[d], large.devDeck[d]] as const
	);
</script>

<div class="rules">
	<section>
		<h3>The goal</h3>
		<p>
			You are settlers on a volcanic island. Build settlements where the land meets, gather what the
			land yields when the dice name it, trade for what you lack, and grow settlements into cities.
			The first player with <b>{WIN_POINTS} points on their own turn</b> wins.
		</p>
		<ul>
			<li><b>Settlement</b>: 1 point. <b>City</b>: 2 points.</li>
			<li><b>Longest road</b>: 2 points while you hold it (see “Bonuses”).</li>
			<li><b>Strongest watch</b>: 2 points while you hold it.</li>
			<li><b>Relic</b> development cards: 1 point each, kept hidden.</li>
		</ul>
		<p>Everyone starts with two settlements, so 2 points.</p>
	</section>

	<section>
		<h3>The island</h3>
		<p>
			The island is made of hexes, laid out at random each game ({standard.hexes} for 3–4 players,
			{large.hexes} for 5–6). Each terrain yields one resource:
		</p>
		<ul class="plain terrains">
			{#each terrains as t (t)}
				{@const y = YIELDS[t]}
				<li>
					{#if y !== null}<Resource resource={y} size="sm" />{:else}<span class="blank"></span>{/if}
					<span>
						<b>{TERRAIN_NAMES[t]}</b> → {y !== null ? RESOURCE_NAMES[y].toLowerCase() : 'nothing'}
					</span>
				</li>
			{/each}
		</ul>
		<p>
			Every hex but the desert carries a <b>number</b> from 2 to 12 (never 7). The dots under it
			show how often two dice roll it: 6 and 8, in red, come up most and are never next to each
			other; 2 and 12 come up least. The <b>robber</b> starts on the desert.
		</p>
		<p>
			Along the coast are <b>landings</b>: build beside one to trade with the bank more cheaply (see
			“Trading”).
		</p>
		<CornerFigure />
		<p>
			Each player has <b>5 settlements, 4 cities and 15 roads</b>, and can never build more than
			that. Resource cards nobody holds are the <b>bank</b>, face up; your hand is hidden.
		</p>
	</section>

	<section>
		<h3>Setting up</h3>
		<ol>
			<li>A first player is chosen at random.</li>
			<li>
				In turn order, everyone places a <b>settlement and a road</b> touching it, for free.
			</li>
			<li>
				Then in <b>reverse</b> order (the last player goes twice in a row) everyone places a second settlement
				and road. The distance rule applies, but these don’t need to connect to anything.
			</li>
			<li>
				Your <b>second</b> settlement gives you one card for each hex around it that yields something.
			</li>
		</ol>
		<p>The first player then takes the first turn.</p>
	</section>

	<section>
		<h3>Your turn</h3>
		<ol>
			<li>
				<b>Roll the two dice.</b> Every hex with that number yields: each settlement on its corners takes
				one card of its resource, each city two. That goes for everyone, not just you. The hex under the
				robber yields nothing.
			</li>
			<li>
				<b>Trade and build</b>, in any order and as often as you like: trade with players and with
				the bank, build, buy development cards, and play one development card.
			</li>
			<li><b>End your turn.</b> Play passes to the left.</li>
		</ol>
		<p>
			You may also play a development card <b>before</b> you roll: a knight, say, to move the robber off
			one of your hexes first.
		</p>
		<p>
			<b>Running out.</b> If the bank can’t pay everyone a resource, nobody gets that resource this roll,
			unless only one player is owed it: they take what is left.
		</p>
	</section>

	<section>
		<h3>Rolling a 7</h3>
		<ol>
			<li>Nothing yields.</li>
			<li>
				Everyone holding more than {HAND_LIMIT} cards discards <b>half</b>, rounded down (9 cards:
				discard 4). Each chooses their own, all at once.
			</li>
			<li>
				The roller moves the <b>robber</b> to any other hex. It stops that hex yielding until it moves
				again.
			</li>
			<li>
				The roller takes one <b>random</b> card from a rival with a settlement or city on that hex (choosing
				whom, if several). If nobody is there, nobody is robbed.
			</li>
		</ol>
	</section>

	<section>
		<h3>Building</h3>
		<p>Pay the cards to the bank and place the piece.</p>
		<ul class="plain builds">
			{#each builds as b (b.name)}
				<li>
					<span class="cost">
						{#each b.cost as n, r (r)}
							{#each Array(n) as _, i (i)}<Resource resource={r} size="sm" />{/each}
						{/each}
					</span>
					<span><b>{b.name}.</b> {b.note}</span>
				</li>
			{/each}
		</ul>
		<p>
			Out of settlements? Turn one into a city: the settlement comes back and can be built again.
		</p>
	</section>

	<section>
		<h3>Trading</h3>
		<p>
			<b>With players.</b> Only the player whose turn it is trades with the others; the others never trade
			among themselves. Cards go for cards: both sides give something, never a gift, and never the same
			resource on both sides.
		</p>
		<ul>
			<li>Offer a trade to one player: they accept or decline, and you can withdraw it.</li>
			<li>
				Or offer it <b>to anyone</b> (“one lumber for one brick, who wants it?”): everyone who would take
				it says so, and you choose who gets it.
			</li>
			<li>On someone else’s turn you can offer trades to them. Every offer ends with the turn.</li>
		</ul>
		<p><b>With the bank</b>, on your turn only:</p>
		<ul>
			<li><b>4 : 1</b> four of one resource for one of any other, always.</li>
			<li><b>3 : 1</b> with a settlement or city on an open landing.</li>
			<li>
				<b>2 : 1</b> with a settlement or city on a resource’s own landing, for that resource only.
			</li>
		</ul>
	</section>

	<section>
		<h3>Development cards</h3>
		<p>
			You may play <b>one</b> per turn, at any time in your turn (even before you roll), but not one you
			bought this turn. Cards are never traded.
		</p>
		<ul class="devs">
			{#each devs as [d, n3, n5] (d)}
				<li>
					<b>{DEV_NAMES[d]}</b>
					<span class="count">×{n3}{n5 !== n3 ? ` (×${n5} with 5–6 players)` : ''}</span>:
					{DEV_TEXT[d]}
				</li>
			{/each}
		</ul>
		<p>
			A <b>relic</b> isn’t played: it counts for you while hidden, and is shown when you win with it,
			even on the turn you bought it.
		</p>
	</section>

	<section>
		<h3>Bonuses</h3>
		<p>
			<b>Longest road</b> (2 points): the first player with an unbroken run of <b>5 roads</b>
			takes it. A run may not use a side twice and stops at a corner where a rival has built, so a rival’s
			settlement can cut your run in two. Someone else takes the bonus only with a
			<b>longer</b> run. If your run is cut and you no longer have the longest, it goes to whoever now
			has the longest run of 5 or more; if two or more tie, it is set aside until one player alone has
			the longest.
		</p>
		<p>
			<b>Strongest watch</b> (2 points): the first player to have played <b>3 knights</b> takes it. Someone
			else takes it only by having played more.
		</p>
	</section>

	<section>
		<h3>Winning</h3>
		<p>
			You win the moment you have <b>{WIN_POINTS} or more points on your own turn</b>, counting
			relics you reveal to do it. Reaching {WIN_POINTS} on someone else’s turn (a bonus can change hands
			then) doesn’t win until your own turn comes. At the end every card is shown and the others are ranked
			by points.
		</p>
	</section>

	<section>
		<h3>Five or six players</h3>
		<p>
			With {large.seats[0]} or {large.seats[1]} players the island is larger: {large.hexes} hexes,
			{large.terrains.desert} deserts, {large.landings.length} landings, {large.perResource} cards of
			each resource and {sum(Object.values(large.devDeck))} development cards (3–4 players:
			{standard.perResource} of each and {sum(Object.values(standard.devDeck))} cards).
		</p>
		<p>
			Turns go in <b>pairs</b>. After a player’s turn, the player <b>three seats on</b> takes a second
			turn: they don’t roll (the roll stands) and they can’t trade with other players, but they may trade
			with the bank, build, buy and play a card. Then the next player round the table rolls. A second
			turn is your own turn: you can win on it. A card bought on one of your turns can be played on any
			later one.
		</p>
	</section>

	<section>
		<h3>A few tips for a first game</h3>
		<ul>
			<li>
				Place your first settlements on numbers that come up often (lots of dots), and on different
				numbers, so most rolls pay you something.
			</li>
			<li>Lumber and brick build roads and settlements: you need them most early on.</li>
			<li>
				Cities double what a settlement takes; ore and grain build them, so they matter more as the
				game goes on.
			</li>
			<li>Keep your hand at {HAND_LIMIT} cards or fewer when you can: a 7 halves a big hand.</li>
			<li>Trade often, and offer trades on other players’ turns too.</li>
		</ul>
	</section>

	<section>
		<h3>What stays secret</h3>
		<p>
			Hands are hidden by cryptography, not just by the screen. Everyone sees the cards that come
			from the bank. A card taken by the robber is seen only by the taker, and the robbed hand is
			shuffled first. Corner the market only finds out, card by card, whether each hidden card is
			the resource named: nothing else about a hand is shown.
		</p>
	</section>
</div>

<style>
	.terrains {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(13em, 1fr));
		gap: 0.4em 1em;
	}
	.terrains li,
	.builds li {
		display: flex;
		align-items: center;
		gap: 0.6em;
	}
	.blank {
		width: 26px;
		height: 26px;
		flex-shrink: 0;
	}
	.builds {
		display: grid;
		gap: 0.75em;
		margin-top: 0.5em;
	}
	.builds li {
		align-items: flex-start;
	}
	.cost {
		display: flex;
		flex-wrap: wrap;
		gap: 0.2em;
		width: 8.5em;
		flex-shrink: 0;
		padding-top: 0.1em;
	}
	.count {
		color: var(--ink-soft);
		font-variant-numeric: tabular-nums;
	}
	@media (max-width: 30rem) {
		.builds li {
			flex-direction: column;
			gap: 0.3em;
		}
		.cost {
			width: auto;
		}
	}
</style>
