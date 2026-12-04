<!-- Briarwood for players, in plain words (the spec is crates/games/briarwood/RULES.md). -->
<script lang="ts">
	import RisingRules from './rules/RisingRules.svelte';
	import WandererRules from './rules/WandererRules.svelte';
	import { COLUMN_NAME, LORDS, LORD_NAME, LORD_TEXT, RULES, SUITS, SUIT_NAME } from './data.js';
	import SuitGlyph from './SuitGlyph.svelte';
</script>

<div class="rules">
	<section>
		<h3>The goal</h3>
		<p>
			Very different powers fight over the twelve glades of Briarwood. The first to
			<b>{RULES.winPoints} points</b> wins at once. Each faction scores its own way, and each plays by
			its own rules.
		</p>
		<p>
			With three or more players there is a second way: with {RULES.dominancePoints} points or more, you
			may play a <b>dominance</b> card in your Day. You stop scoring, and you win if at the start of your
			Dawn you rule three glades of its suit, or, for a Bird card, two opposite corners. A discarded dominance
			card lies beside the board, and anyone may take it in their Day by spending a card of its suit.
		</p>
	</section>
	<section>
		<h3>The woods</h3>
		<p>
			Glades are linked by paths and come in three suits: Fox, Rabbit and Mouse. Cards have those
			suits too, plus <b>Bird</b>, which is wild. You <b>rule</b> a glade where you have more warriors
			and buildings than anyone else; the Eyrie Dynasties also rules where it is tied. A move takes warriors
			along one path, and you must rule where they start or where they go.
		</p>
	</section>
	<section>
		<h3>Reading the woods</h3>
		<p class="flex flex-wrap gap-x-3 gap-y-1">
			{#each SUITS as s (s)}
				<span class="inline-flex items-center gap-1">
					<SuitGlyph suit={s} size={20} />{SUIT_NAME[s]}
				</span>
			{/each}
		</p>
		<p>
			A glade’s ring and badge show its suit; the number under it is its name. A flag in a player’s
			colour shows who rules it. Figures with a count are warriors. Dashed spaces are empty building
			slots, and a ruin fills one until it is gone. Tap a glade to read all of it. On the player
			mats, hover or hold a number to read what it counts.
		</p>
	</section>
	<section>
		<h3>Words</h3>
		<p>
			A <b>crafting piece</b> is the building (or token) your faction crafts with: a card’s cost
			shows the suits of the glades those pieces must stand in, and each works once a turn. An
			<b>ambush</b> card says “Ambush” at its foot and is only played in a battle. <b>Timber</b> is
			what the Marquise pays to build. The <b>Edict</b> is the Eyrie’s growing list of orders.
		</p>
	</section>
	<section>
		<h3>Reading a card</h3>
		<p>
			The symbol at the top left is the card’s own suit; the symbols at the top right are what
			crafting it <b>costs</b>: unused crafting pieces of yours in glades of those suits. They can
			differ. The foot says what it is:
		</p>
		<ul>
			<li><b>An item and points:</b> take the item, score, discard the card.</li>
			<li><b>Keep:</b> it stays in front of you and its power is yours.</li>
			<li><b>Wrath:</b> remove every enemy piece in glades of its suit, once.</li>
			<li><b>Ambush:</b> never crafted; played when you are attacked.</li>
			<li><b>Dominance:</b> never crafted; a different way to win.</li>
		</ul>
		<p>
			Tap a card in your hand to read it. If you can’t craft it now, the sheet says why. When the
			deck runs out, the discards are shuffled into a new one: the game doesn’t end.
		</p>
	</section>
	<section>
		<h3>Setting up</h3>
		<p>
			Each player picks a faction; with two players that is the Marquise or the Eyrie, and there are
			no dominance cards. The Marquise puts its dam in a corner glade, then a mill, a workshop and a
			lodge in that glade or ones a path away, and a warrior in every glade but the opposite corner.
			The Eyrie starts in a corner with an eyrie and six warriors and chooses a lord. Your faction’s
			button on your side of the table opens its full board, with its turn step by step.
		</p>
	</section>
	<section>
		<h3>A turn</h3>
		<p>
			<b>Dawn</b> is your faction's upkeep. In <b>Day</b> you first <b>craft</b> (cards cost pieces
			of yours in glades of the right suits: items score points, other cards keep working for you),
			then take your faction's actions. At <b>Dusk</b> you draw and keep at most
			{RULES.handLimit} cards (the Eyrie scores first).
		</p>
	</section>
	<section>
		<h3>Battle</h3>
		<p>
			Attack an enemy in a glade where you have warriors. The defender may spring an
			<b>ambush</b> card matching the glade (two hits before anything else). Then two dice: the attacker
			deals the higher, the defender the lower, each capped by their warriors there. A defender with no
			warriors there takes one extra hit, and some lords and cards add hits too: extra hits are not capped.
			Each building or token you remove scores a point; warriors alone don’t. The side taking hits loses
			all its warriors there before any building or token.
		</p>
	</section>
	<section>
		<h3>The Marquise de Cat</h3>
		<p>
			Starts everywhere, with a dam in its corner; nobody else may place pieces in the dam's glade.
			Mills make <b>timber</b> each Dawn (you choose which when timber runs short). In Day it crafts
			at workshops, then takes <b>three actions</b> (plus one per Bird card spent): march (up to two moves),
			battle, recruit at every lodge, build, or work overtime for timber. Each new building costs more
			timber and scores more. When its warriors fall, you may spend a card matching the glade to send
			them to the dam instead.
		</p>
	</section>
	<section>
		<h3>The Eyrie Dynasties</h3>
		<p>
			Starts in one corner with a lord. Every Dawn it adds one or two cards to its <b>Edict</b>, in
			any of four columns: recruit, move, battle, build. Cards stay there turn after turn. In Day it
			crafts first, with its eyries, then must carry out every card, left to right, each in a glade
			of its suit (Bird: any glade):
		</p>
		<ul>
			<li><b>Recruit:</b> a warrior from your supply at an eyrie.</li>
			<li><b>Move:</b> move warriors out of that glade; you must rule it or where they go.</li>
			<li><b>Battle:</b> attack an enemy where you have warriors.</li>
			<li><b>Build:</b> an eyrie in a glade you rule that has a free slot and none yet.</li>
		</ul>
		<p>
			If a card can’t be carried out, even in part (no warriors left to recruit, say), you fall into
			<b>disgrace</b>: lose a point for each Bird card on the Edict (your score stops at 0), discard
			the Edict, choose a new lord, and your Day ends.
		</p>
		<p>
			A lord gives a power and places two <b>Stewards</b>, which are Bird cards that come back with
			each new lord:
		</p>
		<ul>
			{#each LORDS as l (l)}
				<li>
					<b>{LORD_NAME[l]}:</b>
					{LORD_TEXT[l].text} Stewards in {LORD_TEXT[l].stewards
						.map((c) => COLUMN_NAME[c])
						.join(' and ')}.
				</li>
			{/each}
		</ul>
		<p>
			At Dusk it scores for the eyries it has on the board: with 1 to {RULES.eyriePoints.length}
			of them, {RULES.eyriePoints.join(', ')} points. It rules a glade even when tied there, and crafting
			an item scores it only 1 point.
		</p>
	</section>
	<RisingRules />
	<WandererRules />
	<section>
		<h3>On your word</h3>
		<p>
			A card handed to the Alliance or given as aid, and “I have none that match”, are taken on
			trust. Every such card is shown when the game ends; a false claim loses the game.
		</p>
	</section>
</div>
