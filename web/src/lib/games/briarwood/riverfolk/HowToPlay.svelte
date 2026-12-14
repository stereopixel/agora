<!--
	The Riverfolk Expansion for players, in plain words (the spec is
	crates/games/briarwood/RIVERFOLK.md). Like a printed expansion's rulebook it covers only what
	changes: everything else is the base game's rules.
-->
<script lang="ts">
	import Rule from '#lib/design/rulebook/Rule.svelte';
	import Portrait from '../rules/Portrait.svelte';
</script>

<div class="rules">
	<Rule title="What changes">
		<p>
			Two factions join the woods, the <b>Lizard Cult</b> and the <b>Riverfolk Company</b>, a second
			<b>Vagabond</b> may sit, and a machine, the <b>Mechanical Marquise</b>, can play the Marquise.
			Tables take two to seven seats, and each faction sits once. Everything the base rules say
			still holds.
		</p>
	</Rule>

	<Rule title="The Lizard Cult">
		{#snippet art()}<Portrait faction="cult" />{/snippet}
		<p>
			Every card spent or discarded goes face up into the <b>Lost Souls</b>. At Dawn its commonest
			suit (Birds don't count) becomes the <b>Outcast</b>; if it already was, it turns
			<b>Hated</b>, and everything the Cult plots costs one acolyte less.
		</p>
		<p class="mt-2">
			<b>Conspiracies</b> (Dawn) spend acolytes, only in Outcast glades: <b>Crusade</b> (2) battles
			there, or moves out and battles where it lands; <b>Convert</b> (2) swaps an enemy warrior for
			one of the Cult's; <b>Sanctify</b> (3) swaps an enemy building for a garden.
		</p>
		<p class="mt-2">
			<b>Rituals</b> (Day): reveal any cards from your hand; each allows one ritual. <b>Garden</b>
			puts a garden in a glade you rule that matches the card. <b>Recruit</b> puts a warrior in a
			glade matching it. <b>Score</b> spends the card for the points of that suit's gardens, once a
			suit a turn. <b>Sacrifice</b> turns a Bird into an acolyte. Revealed cards do nothing else.
		</p>
		<p class="mt-2">
			Gardens count as buildings, and the Cult <b>rules every glade where it has one</b>. A warrior
			lost defending becomes an acolyte; a garden lost costs a card at random. Bird cards are never
			wild for the Cult.
		</p>
	</Rule>

	<Rule title="The Riverfolk Company">
		{#snippet art()}<Portrait faction="company" />{/snippet}
		<p>
			Otters who trade. Their warriors move through rivers as if they were paths, and their hand is
			<b>face up</b>. At Dawn, if any trade post is out, they score a point for every two
			<b>funds</b>, and everything in their board's warrior row moves to Funds.
		</p>
		<p class="mt-2">
			In their Day they commit or spend funds to move, battle, craft, draw, recruit at a river or
			<b>establish a trade post</b> (two funds of the glade's ruler, scoring 2). A trade post removed
			takes half the funds with it, for good.
		</p>
		<p class="mt-2">
			At the start of <b>your own Dawn</b> you may buy a service they sell, at the price they set at
			their last Dusk, in warriors from your supply (a Vagabond pays in items). <b>Hand card</b>
			takes a card from their hand, <b>Riverboats</b> make rivers paths for you this turn, and
			<b>Mercenaries</b> make their warriors fight as yours, except against them.
		</p>
	</Rule>

	<Rule title="A second Vagabond">
		{#snippet art()}<Portrait faction="vagabond2" />{/snippet}
		<p>
			Both wander the same quests; each ruin holds two items, and a Vagabond may take only what the
			other has not. Three new characters join: the <b>Vagrant</b> instigates a battle between two
			players in his glade and scores what they lose; the <b>Arbiter</b> may be enlisted by a
			defender in his glade, to take their hits as his items and allies; the <b>Scoundrel</b> burns a
			glade, so nothing is placed or moves in, and may never return to it.
		</p>
	</Rule>

	<Rule title="The Mechanical Marquise">
		{#snippet art()}<Portrait faction="marquise" />{/snippet}
		<p>
			A machine plays the Marquise, as a rival or <b>cooperatively</b>: players win together at 30
			points each, or all lose if it reaches 30 first. Its turn is a face-down
			<b>Schedule of Orders</b>: each Day it turns one card up, battles, moves and recruits where
			its suit says, and builds nothing. Nobody sees what is coming. Dominance cards are replaced by
			spy cards, which do nothing here.
		</p>
	</Rule>
</div>
