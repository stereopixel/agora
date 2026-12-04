<!-- Driftwake for players, in plain words (the spec is crates/games/driftwake/RULES.md). -->
<script lang="ts">
	import { RULES } from './data.js';
</script>

<div class="rules">
	<section>
		<h3>The goal</h3>
		<p>
			You are free captains taking jobs out on the drift. The first to <b>
				{RULES.winRenown} Renown
			</b>
			at the end of a turn wins; if several get there together, the richest wins (Scrip plus what their
			modules and crew cost).
		</p>
	</section>
	<section>
		<h3>A turn</h3>
		<p>
			Captains take turns. On yours you may pay 1 Scrip once to swap a job on the Board. Then either
			<b>take a job</b> (alone, or with allies after a negotiation) or <b>hold dock</b>: draw two
			ambitions and keep one, take 1 Scrip and swap a job for free. Either way you then <b>buy</b>:
			modules, crew, and once a turn a Yard swap for 1 Scrip. At the end you draw a fresh hand of {RULES.hand}.
		</p>
	</section>
	<section>
		<h3>Negotiating</h3>
		<p>
			Anyone may propose terms: who comes along and how the job's Renown, Scrip, bonus cards and
			peril dice are shared. Every share must be named, and the terms are binding once everyone
			named agrees and the Captain launches. Nobody may show their hand before the dice are rolled.
			Give up twice in a turn and you must go alone or hold dock.
		</p>
	</section>
	<section>
		<h3>Flying the job</h3>
		<p>
			Peril dice are rolled first (faces {RULES.dieFaces.join(', ')}). Each participant starts with
			<b>1 Action</b>; every card played costs one. Reactors give 2 Actions, Thrusters 2 cards,
			Shields block one of your peril, Damage counts toward Damage, crew count as Crew and do what
			they say. The Captain hands the floor from player to player until everyone is done.
		</p>
		<p>
			The job succeeds when every requirement is met; then each share is paid. Success or not, each
			player loses 1 Renown per peril on their dice they did not block. Then everyone who took part
			discards their hand and play area, and allies draw a fresh hand.
		</p>
	</section>
	<section>
		<h3>Ambitions</h3>
		<p>
			Ambitions are secret goals. Claim one at the end of the turn you meet it, Captain or not, for
			1 Renown.
		</p>
	</section>
	<section>
		<h3>Two players, or alone</h3>
		<p>
			With two, a row of <b>hired hands</b> stands by: the Captain may hire them during a job,
			paying from their own share (a crew card costs 1 Renown, any other 1 Scrip plus 1 for each
			already hired this round). Alone, you are always Captain for {RULES.soloRounds} rounds and score
			Renown ×10 plus Scrip and the value of your modules and crew.
		</p>
	</section>
</div>
