<!--
	Taproom for players, in plain words (the spec is crates/games/taproom/RULES.md).
-->
<script lang="ts">
	import { RULES, TURN_TRACK } from './data.js';
</script>

<div class="rules">
	<section>
		<h3>The goal</h3>
		<p>
			You run a tavern for {RULES.turns} evenings. Guests and Nobles who visit pay you, and the money
			buys staff, upgrades and better guests for your deck. After the last evening every card in your
			deck and discard pile scores its points; the most points wins. Nobles are worth 10 each.
		</p>
	</section>

	<section>
		<h3>One evening</h3>
		<ol>
			<li>
				<b>A New evening.</b> The Moon moves along the Turn Track and gives everyone its bonus.
			</li>
			<li>
				<b>B Guests arrive.</b> Everyone turns over their deck one card at a time and places it: a Regular,
				Guest or Noble takes a free table, a Server, Dishwasher, Brewer or Barback goes beside its tile.
				Stop when every table is taken. Nobles all share one table, newest on top.
			</li>
			<li>
				<b>C Servers.</b> One coloured die for every Server you drew, and one for your permanent Server,
				at most three.
			</li>
			<li>
				<b>D Orders.</b> Everyone rolls four white dice on their coaster, takes one, passes the coaster
				left, and repeats until each has four.
			</li>
			<li>
				<b>E Plan.</b> Everyone puts every die on a space at once. A table takes only the number it shows;
				the Cashbox and Barrel take any die; the Brewer takes 1s and 6s; the Monk takes 5s. A Dishwasher
				lifts a die by one (never past a 6).
			</li>
			<li>
				<b>F Serve.</b> In turn, collect your dice for Thalers, Beer and Monk steps, then spend them.
			</li>
			<li><b>G Closing time.</b> What you drew goes to your discard pile.</li>
		</ol>
	</section>

	<section>
		<h3>Spending</h3>
		<ul>
			<li>
				<b>Tavern cards</b> cost {RULES.tavern.map((t) => `${t.kind} ${t.cost}`).join(', ')} Thalers:
				at most one of each type a turn, and they go on top of your deck.
			</li>
			<li>
				<b>Flip a tile</b> to upgrade it and earn a Noble. Cards you drew of the tile's type can be given
				back to make it cheaper.
			</li>
			<li>
				<b>Recruit one Guest</b> a turn with Beer, taking its bonus at once or never.
			</li>
			<li>
				<b>Nobles</b> cost {RULES.nobleCosts.join(' / ')} Beer for 1 / 2 / 3, any time on your turn.
			</li>
			<li>
				<b>Counter Guests</b> redo your draw, or move the Monk one space. Keep two Thalers and two Beer
				overnight (five with a flipped Safe or Beer Storage).
			</li>
		</ul>
	</section>

	<section>
		<h3>The Moon</h3>
		<ul>
			{#each TURN_TRACK as t (t.turn)}<li><b>Evening {t.turn}:</b> {t.text}.</li>{/each}
		</ul>
	</section>

	<section>
		<h3>Fair play</h3>
		<p>
			Nobody can see the order of another player's deck, not even the host. Every card is shown as
			it is placed, and a seat that reports a card it doesn't hold is caught and the game stops.
		</p>
	</section>
</div>
