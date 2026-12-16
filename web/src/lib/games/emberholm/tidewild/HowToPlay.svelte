<!--
	The Tidewild expansion for players, its rulebook's Learn page (the spec is
	crates/games/emberholm/TIDEWILD.md): each rule short, with a picture from the game's own painted
	pieces; what is easy to miss in a callout. Like a printed expansion's rulebook it covers only what
	changes: everything else is the base game's rules. Numbers come from the engine's tables.
-->
<script lang="ts">
	import {
		LOOM_CLOTH,
		RAID_COST,
		SCENARIOS,
		SHIP_COST,
		SHIPS,
		STAGE_COST,
		STAGES,
		WALLS
	} from '#lib/engine/tidewild.js';
	import Rule from '#lib/design/rulebook/Rule.svelte';
	import Callout from '#lib/design/rulebook/Callout.svelte';
	import { useArt } from '#lib/skins/art.js';
	import Resource from '../Resource.svelte';
	import { paint, type PlainPart } from '../paint.js';

	const artRoot = useArt('emberholm');
	const sea = $derived(`url('${paint.sea(artRoot())}')`);
	const SEAT = 0;
</script>

{#snippet part(id: PlainPart, cls = 'piece')}
	<img class={cls} src={paint.part(artRoot(), id)} alt="" />
{/snippet}
{#snippet tile(t: 'vein' | 'mist')}
	<img class="tile" src={paint.land(artRoot(), t, 0)} alt="" />
{/snippet}
{#snippet cost(c: number[])}
	<span class="cost">
		{#each c as n, r (r)}
			{#each Array(n) as _, i (i)}<Resource resource={r} size="sm" />{/each}
		{/each}
	</span>
{/snippet}

<div class="rules eh-learn" style:--eh-sea={sea}>
	<Rule
		title="What changes"
		lead="The settlers take to the sea. Each scenario has its own map and points to win."
	>
		{#snippet art()}
			<div class="pair">
				<img class="piece" src={paint.piece(artRoot(), 'ship', SEAT)} alt="" />
				{@render part('corsair', 'piece big')}
			</div>
		{/snippet}
		<p>
			<b>Ships</b> carry your routes over open water to new islands, <b>ember veins</b> yield
			whatever their owner wants, the <b>corsair</b> preys on shipping and in some scenarios the sea
			starts under <b>mist</b>.
		</p>
	</Rule>

	<Rule title="Ships" lead="A route at sea: built like a road, along sides with water.">
		{#snippet art()}
			<img class="piece big" src={paint.piece(artRoot(), 'ship', SEAT)} alt="" />
		{/snippet}
		<p class="row">A ship costs {@render cost(SHIP_COST)} and you have {SHIPS}.</p>
		<ul>
			<li>It goes on a side with sea on at least one side of it: along a coast, or out at sea.</li>
			<li>
				It must touch your settlement or city, or carry on from another of your ships. A settlement
				may go where your ship reaches.
			</li>
			<li>In the opening your free route may be a ship; trailblazers place ships too.</li>
		</ul>
		<Callout kind="careful">
			<p>
				Ships and roads join only at your own settlement or city: a ship can't carry on straight
				from a road.
			</p>
		</Callout>
	</Rule>

	<Rule title="Sailing" lead="Once a turn, after rolling, move one ship.">
		{#snippet art()}
			<div class="pair">
				<img class="piece" src={paint.piece(artRoot(), 'ship', SEAT)} alt="" />
				<img class="piece" src={paint.piece(artRoot(), 'ship', SEAT)} alt="" />
			</div>
		{/snippet}
		<p>
			Only the loose end of a line can sail: a ship with nothing of yours at its far end (no
			building, road, ship or guard). It moves to any side it could be built on.
		</p>
		<ul>
			<li>Not a ship you built this turn.</li>
			<li>Not a ship beside the corsair.</li>
		</ul>
	</Rule>

	<Rule title="Ember veins" lead="Land that yields any resource you like.">
		{#snippet art()}
			{@render tile('vein')}
		{/snippet}
		<p>
			When a vein's number comes up, each settlement on it takes <b>
				one resource of its owner's choice
			</b>, a city two, after everyone else is paid. In the opening, each vein beside your second
			settlement gives you one pick too.
		</p>
	</Rule>

	<Rule title="The corsair" lead="A raider's ship: the robber's twin at sea.">
		{#snippet art()}
			{@render part('corsair', 'piece big')}
		{/snippet}
		<p>
			On a 7 or a knight you move <b>either</b> the robber (to land) or the corsair (to sea). The corsair
			takes a card from someone with a ship beside its hex.
		</p>
		<Callout kind="careful">
			<p>Nobody builds or sails a ship along the corsair's hex, and ships there can't sail away.</p>
		</Callout>
	</Rule>

	<Rule title="Mist" lead="In Fogbound the sea around you starts unseen.">
		{#snippet art()}
			{@render tile('mist')}
		{/snippet}
		<p>
			When your road or ship reaches a corner of a mist hex, it is revealed. Land takes the next
			number and gives you one card of what it yields; sea gives nothing.
		</p>
	</Rule>

	<Rule title="Landfall and the longest route" lead="New islands score; routes cross the sea.">
		{#snippet art()}
			<img class="piece big" src={paint.piece(artRoot(), 'settlement', SEAT)} alt="" />
		{/snippet}
		<p>
			Your first settlement on an island that isn't one of your opening islands scores
			<b>landfall</b> (1 or 2 points, by scenario). The longest road becomes the
			<b>longest route</b>: roads and ships together, switching only at your own building.
		</p>
	</Rule>

	<Rule title="Goal scenarios" lead="The last four add something to win, marked on the map.">
		{#snippet art()}
			<div class="pair">{@render part('loom')}{@render part('keep')}</div>
		{/snippet}
		<ul class="goals">
			<li>
				{@render part('loom', 'mini')}
				<span>
					<b>Weavers' Isles</b>: each loom holds {LOOM_CLOTH} cloth. Its number pays each settlement beside
					it 1 cloth, a city 2, while it lasts. Every 2 cloth is a point.
				</span>
			</li>
			<li>
				{@render part('kin', 'mini')}
				<span>
					<b>Lost Kin</b>: the first ship built or sailed onto a side of a kin's hex brings them
					home: 1 point each.
				</span>
			</li>
			<li>
				{@render part('works-5', 'mini')}
				<span>
					<b>Great Works</b>: with a building beside the works, build your next stage for
					{@render cost(STAGE_COST)} on your turn. Each of {STAGES} stages is a point, the last 2 more.
				</span>
			</li>
			<li>
				{@render part('keep', 'mini')}
				<span>
					<b>Wolf Keeps</b>: each has {WALLS} walls. Once a turn, with a ship beside a keep, raid it for
					{@render cost(RAID_COST)}: a wall falls. The last wall takes the keep, 2 points. Not
					played with Ashfleet.
				</span>
			</li>
		</ul>
	</Rule>

	<Rule title="Scenarios">
		<ul>
			{#each SCENARIOS as s (s.id)}
				<li><b>{s.name}</b>: {s.blurb}</li>
			{/each}
		</ul>
	</Rule>
</div>

<style>
	.eh-learn :global(.art .frame) {
		background: var(--eh-sea) center / 12em repeat;
	}
	.pair {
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
	.tile {
		height: 7em;
		width: auto;
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.4em;
	}
	.cost {
		display: inline-flex;
		gap: 0.15em;
		vertical-align: middle;
	}
	.goals {
		display: grid;
		gap: 0.6em;
	}
	.goals li {
		display: flex;
		align-items: flex-start;
		gap: 0.6em;
	}
	.mini {
		height: 2.6em;
		width: 2.6em;
		object-fit: contain;
		flex: none;
	}
</style>
