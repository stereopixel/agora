<!--
	The Underworld Expansion for players, in plain words (the spec is
	crates/games/briarwood/UNDERWORLD.md). Like a printed expansion's rulebook it covers only what
	changes: everything else is the base game's rules.
-->
<script lang="ts">
	import Rule from '#lib/design/rulebook/Rule.svelte';
	import Portrait from '../rules/Portrait.svelte';
</script>

<div class="rules">
	<Rule title="What changes">
		<p>
			Two factions dig and plot their way in, the <b>Underground Duchy</b> and the
			<b>Corvid Conspiracy</b>, and two new maps join the standard and frost boards: the
			<b>Lake</b> and the <b>Mountain</b>. With the Riverfolk too there are nine factions, but a
			table seats at most eight, so one always sits out. Everything the base rules say still holds.
		</p>
	</Rule>

	<Rule title="The Underground Duchy">
		{#snippet art()}<Portrait faction="duchy" />{/snippet}
		<p>
			Moles with nine <b>ministers</b>. They always rule the <b>Burrow</b>, a glade beside the map
			that only they may enter, from any glade with a <b>tunnel</b>. At Dawn one warrior joins the
			Burrow, plus one for each warrior icon their citadels show.
		</p>
		<p class="mt-2">
			Their Day has three steps. <b>Assembly</b>: two of build (reveal a card for a citadel or
			market in a matching glade you rule), recruit in the Burrow, move, battle, or <b>dig</b>
			(spend a card for a tunnel in a matching glade, then bring up to four warriors from the Burrow there).
			<b>Parliament</b>: each swayed minister acts once. <b>Sway</b>, once: reveal two cards for a
			squire, three for a noble, four for a lord, each needing its own glade of its suit with one of
			your pieces. You score the crown's points.
		</p>
		<p class="mt-2">
			Squires: Foremole builds anywhere you rule, Captain battles, Marshal moves. Nobles: Brigadier
			moves or battles twice, Banker spends cards of a suit for a point each, Mayor takes a swayed
			noble's or squire's action. Lords score: Duchess of Mud 2 with all three tunnels out, Baron of
			Dirt 1 per market, Earl of Stone 1 per citadel.
		</p>
		<p class="mt-2">
			<b>Price of Failure</b>: when any Duchy buildings are removed, their highest swayed minister
			goes home, its crown with it, and they discard a card at random. A fourth tunnel takes one off
			the map. Revealed Birds are discarded at Dusk; the rest return to hand.
		</p>
	</Rule>

	<Rule title="The Corvid Conspiracy">
		{#snippet art()}<Portrait faction="corvid" />{/snippet}
		<p>
			Crows with eight <b>plot tokens</b>, two each of bomb, snare, extortion and raid, face down.
			Only the Corvids know which is which. They move whoever rules (<b>Nimble</b>), and as
			defenders with a face-down plot in the glade they deal an extra hit (<b>Embedded Agents</b>).
		</p>
		<p class="mt-2">
			At Dawn they craft with plots, then <b>flip</b> plots in glades with their warriors, scoring a
			point for each face-up plot on the map, and then <b>recruit</b> once with a card. In their Day
			they take three actions: move, battle, <b>plot</b> (give up a warrior, and one more for each
			plot already placed this turn, from a glade with no plot, to put a face-down plot there) or
			<b>trick</b> (swap two plots). At Dusk they may <b>exert</b> for one more action instead of drawing.
		</p>
		<p class="mt-2">
			<b>Bomb</b> removes every enemy piece there when flipped. <b>Snare</b>, face up, bars enemy
			pieces from entering or leaving. <b>Extortion</b> takes a card from each enemy there, and
			draws a card at Dusk while face up. <b>Raid</b>, when removed, puts a warrior in each
			next-door glade.
		</p>
		<p class="mt-2">
			<b>Exposure</b>: on your own turn, with a piece in a glade with a face-down plot, show a card
			matching the glade and name the plot. Right: it is removed and you score a point. Wrong: the
			Corvids take the card.
		</p>
	</Rule>

	<Rule title="The Lake and the Mountain">
		<p>
			On the <b>Lake</b>, the shore glades touch the lake, and the <b>Ferry</b> starts in one. Once a
			turn, a move from the Ferry's glade may go to any other shore glade, and the Ferry goes with it;
			the one who moves draws a card.
		</p>
		<p class="mt-2">
			On the <b>Mountain</b>, six paths start <b>closed</b>: they join nothing, though they still
			divide forests. Once a Day, with a piece at either end, spend a card to open one for good and
			score a point. Whoever rules the <b>Pass</b> at the end of their turn scores a point.
		</p>
	</Rule>
</div>
