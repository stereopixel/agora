<!-- Driftwake for players, in plain words (the spec is crates/games/driftwake/RULES.md). -->
<script lang="ts">
	import { RULES } from './data.js';
</script>

<div class="rules">
	<section>
		<h3>The goal</h3>
		<p>
			You are free missionLeaders taking contracts out on the drift. The first to <b>
				{RULES.winPrestige} Prestige
			</b>
			at the end of a turn wins; if several get there together, the richest wins (Credits plus what their
			shipParts and crew cost).
		</p>
	</section>
	<section>
		<h3>A turn</h3>
		<p>
			Mission Leaders take turns. On yours you may pay 1 Credits once to swap a contract on the
			Dispatch. Then either
			<b>take a contract</b> (alone, or with allies after a negotiation) or <b>stay at base</b>:
			draw two objectives and keep one, take 1 Credits and swap a contract for free. Either way you
			then <b>buy</b>: shipParts, crew, and once a turn a Armory swap for 1 Credits. At the end you
			draw a fresh hand of {RULES.hand}.
		</p>
	</section>
	<section>
		<h3>Negotiating</h3>
		<p>
			Anyone may propose terms: who comes along and how the contract's Prestige, Credits, bonus
			cards and hazard dice are shared. Every share must be named, and the terms are binding once
			everyone named agrees and the Mission Leader launches. Nobody may show their hand before the
			dice are rolled. Give up twice in a turn and you must go alone or stay at base.
		</p>
	</section>
	<section>
		<h3>Flying the contract</h3>
		<p>
			Hazard dice are rolled first (faces {RULES.dieFaces.join(', ')}). Each participant starts with
			<b>1 Action</b>; every card played costs one. Reactors give 2 Actions, Thrusters 2 cards,
			Shields block one of your hazard, Damage counts toward Damage, crew count as Crew and do what
			they say. The Mission Leader hands the floor from player to player until everyone is done.
		</p>
		<p>
			The contract succeeds when every requirement is met; then each share is paid. Success or not,
			each player loses 1 Prestige per hazard on their dice they did not block. Then everyone who
			took part discards their hand and play area, and allies draw a fresh hand.
		</p>
	</section>
	<section>
		<h3>Objectives</h3>
		<p>
			Objectives are secret goals. Claim one at the end of the turn you meet it, Mission Leader or
			not, for 1 Prestige.
		</p>
	</section>
	<section>
		<h3>Two players, or alone</h3>
		<p>
			With two, a row of <b>hired hands</b> stands by: the Mission Leader may hire them during a
			contract, paying from their own share (a crew card costs 1 Prestige, any other 1 Credits plus
			1 for each already hired this round). Alone, you are always Mission Leader for {RULES.soloRounds}
			rounds and score Prestige ×10 plus Credits and the value of your shipParts and crew.
		</p>
	</section>
</div>
