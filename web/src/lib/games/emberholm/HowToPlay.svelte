<!--
	Emberholm for players, the Learn page of its rulebook (the spec is
	crates/games/emberholm/RULES.md): each rule short, with a picture from the game; what is easy to
	miss in a callout, a worked example where it helps. Numbers come from the engine's tables.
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
	import Rule from '#lib/design/rulebook/Rule.svelte';
	import Callout from '#lib/design/rulebook/Callout.svelte';
	import Example from '#lib/design/rulebook/Example.svelte';
	import { useArt } from '#lib/skins/art.js';
	import HexThumb from './HexThumb.svelte';
	import Resource from './Resource.svelte';
	import { paint } from './paint.js';

	const { standard, large } = EDITIONS;
	const artRoot = useArt('emberholm');
	const sea = $derived(`url('${paint.sea(artRoot())}')`);
	/** R1.3: the base island's terrains and what each yields. */
	const terrains = (Object.keys(TERRAIN_NAMES) as Terrain[]).filter((t) => standard.terrains[t]);
	/** R1.7: each island's development deck. */
	const devs = (Object.keys(DEV_NAMES) as Dev[]).map(
		(d) => [d, standard.devDeck[d], large.devDeck[d]] as const
	);
	const DEV_ART: Record<Dev, string> = {
		knight: 'knight',
		trailblazers: 'trailblazers',
		harvest: 'harvest',
		corner: 'market',
		relic: 'relic'
	};
	const cost = (c: readonly number[]) =>
		c
			.map((n, r) => (n ? `${n} ${RESOURCE_NAMES[r].toLowerCase()}` : ''))
			.filter(Boolean)
			.join(', ');
</script>

{#snippet card(name: string)}
	<img class="card" src={paint.card(artRoot(), name)} alt="" />
{/snippet}

<div class="rules eh-learn" style:--eh-sea={sea}>
	<Rule title="The goal" lead="Settle the island and be first to {WIN_POINTS} points.">
		{#snippet art()}
			<HexThumb terrain="hills" token={6} buildings={[{ corner: 1, seat: 0, city: true }]} />
		{/snippet}
		<p>
			Build settlements where the land meets, collect what it yields when the dice name it, trade
			for what you lack, and grow settlements into cities. You win the moment you have
			<b>{WIN_POINTS} points on your own turn</b>.
		</p>
		<ul>
			<li><b>Settlement</b> 1 point, <b>city</b> 2.</li>
			<li><b>Longest road</b> and <b>strongest watch</b>: 2 each while you hold them.</li>
			<li><b>Relic</b> cards: 1 each, kept hidden until you win.</li>
		</ul>
	</Rule>

	<Rule title="The island" lead="Each terrain yields one resource when its number is rolled.">
		{#snippet art()}
			<div class="pair">
				<HexThumb terrain="forest" token={5} size="4.6em" />
				<HexThumb terrain="mountain" token={8} size="4.6em" />
			</div>
		{/snippet}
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
			The dots under a number show how often it comes up. <b>6 and 8</b>, in red, come up most; 2
			and 12 least. The island is shuffled every game.
		</p>
	</Rule>

	<Rule title="Setting up" lead="Two free settlements, each with a road.">
		{#snippet art()}
			<HexThumb
				terrain="fields"
				token={9}
				buildings={[{ corner: 1, seat: 1 }]}
				roads={[{ side: 1, seat: 1 }]}
			/>
		{/snippet}
		<p>
			In turn order everyone places a settlement and a road touching it. Then in <b>reverse</b> order
			everyone places a second pair. Your second settlement gives you one card from each hex around it.
		</p>
		<Callout kind="careful">
			<p>
				<b>Distance rule:</b> no settlement or city may stand on a corner next to another one, yours included.
			</p>
		</Callout>
	</Rule>

	<Rule title="Roll" lead="Every hex with the number pays everyone beside it.">
		{#snippet art()}
			<HexThumb
				terrain="pasture"
				token={8}
				buildings={[
					{ corner: 1, seat: 0 },
					{ corner: 3, seat: 2, city: true }
				]}
			/>
		{/snippet}
		<p>
			Each settlement on a corner of that hex takes <b>1 card</b> of its resource, each city
			<b>2</b>. That goes for everyone, not just you.
		</p>
		<Example>
			<p>
				An 8 is rolled. Your settlement on the 8 pasture takes 1 wool; a rival's city on the same
				hex takes 2.
			</p>
		</Example>
	</Rule>

	<Rule title="A 7: the robber" lead="Nothing pays, and the robber moves.">
		{#snippet art()}<HexThumb terrain="desert" robber />{/snippet}
		<ol>
			<li>Everyone holding more than {HAND_LIMIT} cards discards half, rounded down.</li>
			<li>You move the robber to another hex. That hex pays nothing until it moves again.</li>
			<li>You take one random card from a rival with a building on that hex.</li>
		</ol>
	</Rule>

	<Rule title="Build" lead="Pay the cards to the bank and place the piece.">
		{#snippet art()}
			<HexThumb
				terrain="forest"
				hex={1}
				buildings={[{ corner: 1, seat: 3 }]}
				roads={[
					{ side: 0, seat: 3 },
					{ side: 1, seat: 3 }
				]}
			/>
		{/snippet}
		<ul>
			<li><b>Road</b> ({cost(COSTS.road)}): next to your road or building.</li>
			<li>
				<b>Settlement</b> ({cost(COSTS.settlement)}): on a corner your road reaches, keeping the
				distance rule.
			</li>
			<li><b>City</b> ({cost(COSTS.city)}): replaces one of your settlements.</li>
			<li><b>Development card</b> ({cost(COSTS.card)}): drawn secretly.</li>
		</ul>
		<p class="soft">You have 5 settlements, 4 cities and 15 roads.</p>
	</Rule>

	<Rule title="Trade" lead="On your turn, with anyone; on theirs, with them.">
		{#snippet art()}
			<div class="fan">{@render card('wool')}{@render card('ore')}</div>
		{/snippet}
		<p>
			Offer cards for cards to one player or to everyone, and pick who gets it. Both sides must give
			something.
		</p>
		<p>
			<b>With the bank</b>, on your turn: 4 of one resource for 1 of any other, 3 : 1 from a
			building on an open harbour, 2 : 1 on a resource's own harbour.
		</p>
	</Rule>

	<Rule title="Development cards" lead="One a turn, never the turn you bought it.">
		{#snippet art()}
			<div class="fan">{@render card('knight')}{@render card('relic')}</div>
		{/snippet}
		<ul>
			{#each devs as [d, n3, n5] (d)}
				<li class="dev">
					<img class="mini" src={paint.card(artRoot(), DEV_ART[d])} alt="" />
					<span>
						<b>{DEV_NAMES[d]}</b>
						<span class="soft">×{n3}{n5 !== n3 ? ` (${n5} with 5–6)` : ''}</span>: {DEV_TEXT[d]}
					</span>
				</li>
			{/each}
		</ul>
		<Callout kind="careful">
			<p>You may play one before you roll: a knight to move the robber off your hex first.</p>
		</Callout>
	</Rule>

	<Rule title="Bonuses" lead="2 points each, while you hold them.">
		{#snippet art()}
			<HexThumb terrain="fields" roads={[0, 1, 2, 3, 4].map((side) => ({ side, seat: 2 }))} />
		{/snippet}
		<p>
			<b>Longest road:</b> the first unbroken run of 5 roads. Someone else takes it only with a longer
			run; a rival's settlement on your run cuts it in two.
		</p>
		<p>
			<b>Strongest watch:</b> the first to play 3 knights. Someone else takes it only by playing more.
		</p>
	</Rule>

	<Rule title="Five or six players" lead="A larger island, and turns in pairs.">
		<p>
			{large.hexes} hexes and {large.landings.length} harbours. After each turn, the player three seats
			on takes a quick <b>second turn</b>: no roll and no trading with players, but they may trade
			with the bank, build and play a card.
		</p>
	</Rule>

	<Rule title="Tips for a first game">
		<ul>
			<li>Settle on numbers with many dots, and on different numbers.</li>
			<li>Lumber and brick matter most early; ore and grain later, for cities.</li>
			<li>Keep {HAND_LIMIT} cards or fewer when you can: a 7 halves a big hand.</li>
		</ul>
	</Rule>
</div>

<style>
	.eh-learn :global(.art .frame) {
		background: var(--eh-sea) center / 12em repeat;
	}
	.pair,
	.fan {
		display: flex;
		gap: 0.3em;
		justify-content: center;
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
	.terrains {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(12em, 1fr));
		gap: 0.4em 1em;
		margin-bottom: 0.6em;
	}
	.terrains li,
	.dev {
		display: flex;
		align-items: center;
		gap: 0.6em;
	}
	.blank {
		width: 26px;
		height: 26px;
		flex-shrink: 0;
	}
	.mini {
		height: 2.6em;
		aspect-ratio: 2 / 3;
		border-radius: 0.2em;
		flex-shrink: 0;
	}
	.soft {
		color: var(--ink-soft);
	}
</style>
