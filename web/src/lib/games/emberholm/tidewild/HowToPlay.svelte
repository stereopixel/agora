<!--
	The Tidewild expansion for players, in plain words (the spec is
	crates/games/emberholm/TIDEWILD.md). Like a printed expansion's rulebook it covers only what
	changes: everything else is the base game's rules.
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
	import Resource from '../Resource.svelte';
</script>

<div class="rules">
	<section>
		<h3>What changes</h3>
		<p>
			The settlers take to the sea. <b>Ships</b> carry your routes over open water to new islands,
			<b>ember veins</b> yield whatever their owner wants, the <b>corsair</b> preys on shipping and
			in some scenarios the sea starts under <b>mist</b>. You play a <b>scenario</b>: its own map,
			for 3–4 or for 5–6 players, and its own points to win.
		</p>
	</section>

	<section>
		<h3>Ships</h3>
		<p class="flex flex-wrap items-center gap-1.5">
			A ship costs
			{#each SHIP_COST as n, r (r)}
				{#each Array(n) as _, i (i)}<Resource resource={r} size="sm" />{/each}
			{/each}
			and you have {SHIPS}.
		</p>
		<ul class="mt-2 space-y-1">
			<li>
				A ship goes on a side with sea on at least one side of it: along a coast, or out at sea.
			</li>
			<li>
				It must touch one of your settlements or cities, or carry on from another of your ships. A
				line of ships and a line of roads join only at your own settlement or city.
			</li>
			<li>A settlement may go where your ship reaches, as well as your road.</li>
			<li>
				Once a turn you may sail the loose end of a line (a ship with nothing of yours at its far
				end: no building, road, ship or guard) to another side it could be built on. Not one you
				built this turn, and not one beside the corsair.
			</li>
			<li>
				In the opening your settlement's route may be a ship, and trailblazers place ships too.
			</li>
		</ul>
	</section>

	<section>
		<h3>Ember veins, the corsair, mist</h3>
		<p>
			When a vein's number comes up, each settlement on it takes <b>
				one resource of its owner's choice
			</b>, a city two. In the opening, each vein beside your second settlement gives you one pick
			too.
		</p>
		<p class="mt-2">
			On a 7 or a knight you move the robber (on land) <b>or the corsair</b> (at sea). The corsair robs
			someone with a ship beside it. Nobody builds or sails a ship along its hex, and ships there can't
			sail away.
		</p>
		<p class="mt-2">
			A road or ship that reaches a corner of a <b>mist</b> hex reveals it. Land takes a number and gives
			you one card of what it yields; sea gives nothing.
		</p>
	</section>

	<section>
		<h3>Landfall and the longest route</h3>
		<p>
			Your first settlement on an island that isn't one of your opening islands scores
			<b>landfall</b>. The longest road becomes the <b>longest route</b>: roads and ships together,
			changing from one to the other only at your own settlement or city.
		</p>
	</section>

	{#snippet cost(c: number[])}
		{#each c as n, r (r)}
			{#each Array(n) as _, i (i)}<Resource resource={r} size="sm" />{/each}
		{/each}
	{/snippet}

	<section>
		<h3>Goal scenarios</h3>
		<p>The last four scenarios add something to play for, marked on the map.</p>
		<ul class="mt-2 space-y-1">
			<li>
				<b>Weavers' Isles</b>: each loom holds {LOOM_CLOTH} cloth. When a loom's number comes up, each
				settlement beside it takes 1 cloth and each city 2, while it lasts. Every 2 cloth is a point.
			</li>
			<li>
				<b>Lost Kin</b>: kin wait on sea hexes. The first ship built or sailed onto a side of their
				hex takes them home: 1 point each.
			</li>
			<li class="flex flex-wrap items-center gap-1.5">
				<b>Great Works</b>: with a settlement or city beside the works, build your next stage for
				{@render cost(STAGE_COST)}
				on your turn. Each of your {STAGES} stages is a point, and the last 2 more.
			</li>
			<li class="flex flex-wrap items-center gap-1.5">
				<b>Wolf Keeps</b>: each keep has {WALLS} walls. Once a turn, with a ship beside a keep, raid it
				for
				{@render cost(RAID_COST)}: a wall falls. Whoever brings down the last takes the keep, 2
				points. Not played with Ashfleet.
			</li>
		</ul>
	</section>

	<section>
		<h3>Scenarios</h3>
		<ul class="mt-1 space-y-1">
			{#each SCENARIOS as s (s.id)}
				<li>
					<b>{s.name}</b>: {s.blurb}
				</li>
			{/each}
		</ul>
	</section>
</div>
