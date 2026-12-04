<!--
	Tidewild and Ashfleet together, for players (TIDEWILD.md TA1–TA7): only what changes when both
	are on. Everything else is each expansion's own rules, and the base game's under them.
-->
<script lang="ts">
	import { SCENARIOS, SCENARIO_RULES } from '#lib/engine/tidewild.js';
</script>

<div class="rules">
	<section>
		<h3>Both at once</h3>
		<p>
			Play every rule of Ashfleet and of Tidewild together. Where they meet, these rules decide.
		</p>
	</section>

	<section>
		<h3>Points to win</h3>
		<ul class="mt-1 space-y-1">
			{#each SCENARIOS as s (s.id)}
				<li>
					<b>{s.name}</b>: {SCENARIO_RULES[s.id].ashfleetOk
						? `first to ${SCENARIO_RULES[s.id].winWithAshfleet}.`
						: 'not played with Ashfleet.'}
				</li>
			{/each}
		</ul>
	</section>

	<section>
		<h3>Production</h3>
		<p>
			Ember veins give resources, never commodities: a settlement picks one, a city two. The picks
			come after the rest of production. A Cistern still pays you if the rest of production gave you
			nothing, even when a vein gives you a pick.
		</p>
	</section>

	<section>
		<h3>Guards at sea</h3>
		<p>
			Raise a guard on a corner joined to your roads <b>or your ships</b>, and move it along both.
			Guards are raised beside land, but may sail along your ships to a corner of open water, where
			they stand on your ship; that ship can't sail off. A rival's guard blocks your ships the way
			it blocks your roads.
		</p>
	</section>

	<section>
		<h3>The robber and the corsair</h3>
		<p>
			Until the fleet has landed once, neither moves: a 7 moves nothing. After that a 7 moves either
			one, and a ready guard on a corner of either one's hex may chase it.
		</p>
	</section>

	<section>
		<h3>Progress cards</h3>
		<ul>
			<li><b>Pathfinders</b> gives two free routes: roads or ships.</li>
			<li><b>Envoy</b> removes an open road or ship; your own goes back down as the same kind.</li>
			<li><b>Plot</b> reaches a guard on a corner joined to your roads or ships.</li>
			<li>The <b>Factor</b> goes on a land hex that yields a resource, not on a vein.</li>
		</ul>
	</section>

	<section>
		<h3>The opening and the fleet</h3>
		<p>
			Your second opening placement is a city, as in Ashfleet, and either placement may take a ship
			instead of a road. The fleet lands on every island alike: it counts all your cities and all
			your active guards.
		</p>
	</section>
</div>
