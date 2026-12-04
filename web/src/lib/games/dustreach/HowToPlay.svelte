<!-- Dustreach for players, in plain words (the spec is crates/games/dustreach/RULES.md). -->
<script lang="ts">
	import { RULES } from './data.js';
</script>

<div class="rules">
	<section>
		<h3>The goal</h3>
		<p>
			Something old is waking under Dustreach. You have until the time track runs out ({RULES.trackEnd})
			to score more than the <b>Sleepers</b>: lay track from your Port, mine, farm and arm yourself.
			Lose your Port and the game ends at once, and everything is scored as it stands.
		</p>
	</section>
	<section>
		<h3>Time, not turns</h3>
		<p>
			Every action moves your disc forward on the time track; whoever is <b>furthest back</b> acts
			next. Cheap actions let you act again sooner. Each action needs a cube from your HQ; use the
			same box again and it costs a gold per cube already there. <b>Retrieve cubes</b> when HQ is empty.
		</p>
	</section>
	<section>
		<h3>Actions</h3>
		<p>
			<b>Railway</b> (coal + iron, two tracks, from your Port outward), <b>Mine</b> a connected hex,
			<b>Farm</b> (corn on the flats, cattle in hills, sheep in the outback), <b>Buy</b> units,
			<b>Recruit</b> a help card, <b>Trade</b> coal and iron for gold, or <b>Attack</b> a Sleeper.
		</p>
	</section>
	<section>
		<h3>The Sleepers</h3>
		<p>
			Once everyone has passed space {RULES.sleeperStart} the Sleepers step along the track. On lit spaces
			a Revelation shakes things up; every step, two Old One cards are drawn and each Sleeper kind circled
			on them walks one hex toward the nearest Port or farm, blighting farms it enters. Tiles start face
			down; attacking flips one. A Sleeper that reaches a Port fights your Barracks; if it survives, the
			Port falls.
		</p>
	</section>
	<section>
		<h3>Fights</h3>
		<p>
			Each fight starts with 3 Sanity. Draw an Old One card: your unit kinds on its row hurt the
			Sleepers, and you place the damage cubes it deals on your stacks (never an Airship). Between
			cards you may withdraw your Airships, the rest, or everything. Risen heal when a fight ends.
		</p>
	</section>
	<section>
		<h3>Scoring</h3>
		<p>
			Un-blighted farms 2, phosphate 3, slain Sleepers' points and card bonuses. The Sleepers score
			their remaining tiles (double for any never revealed) plus 1 per blighted farm. They win ties,
			and any lost Port.
		</p>
	</section>
</div>
