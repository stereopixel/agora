<!-- The Woodland Alliance, for players (RULES.md R8). Part of `HowToPlay`. -->
<script lang="ts">
	import Rule from '#lib/design/rulebook/Rule.svelte';
	import Portrait from './Portrait.svelte';
	import { RULES, SUPPORTERS, UNREST } from '../data.js';
</script>

<Rule title="The Woodland Alliance">
	{#snippet art()}<Portrait faction="alliance" />{/snippet}
	<p>
		Starts with nothing on the board, only face-down <b>supporters</b>: cards spent for their suit.
		It starts slowly and grows.
	</p>
	<ul>
		<li>
			<b>Stir unrest</b> (Dawn): your first goes in any glade, each later one beside your unrest.
			Pay supporters of that glade’s suit: as many as the next space of the track asks, and one more
			if another player has three or more warriors there. You score what that space shows (the first
			scores {RULES.unrestPoints[0]}; later ones more). You have {UNREST}.
		</li>
		<li>
			<b>Rise up</b> (start of Dawn, before stirring): in a glade with unrest whose suit still has a
			den in your box, pay two supporters of that suit. Every enemy piece there goes (buildings and
			tokens score), the den is placed, warriors arrive (one per glade with unrest of that suit) and
			one more becomes a <b>captain</b>.
		</li>
		<li>
			<b>Day</b>, any number of times: <b>craft</b> with unrest in glades matching a card’s cost;
			<b>rally</b> a card from your hand into your supporters; <b>drill</b> a captain by spending a card
			matching a den’s glade.
		</li>
		<li>
			<b>Night raids</b> (Dusk), one per captain: move, battle, recruit a warrior at a den, or organise
			(swap a warrior in a glade without unrest for unrest, and score it).
		</li>
	</ul>
	<p>
		With no den on the board you hold at most {SUPPORTERS} supporters. Losing a den discards the supporters
		of its suit and half your captains. Whoever removes your unrest, or moves warriors into it, owes you
		a card matching that glade, or shows their hand. Defending, you deal the
		<b>higher</b> die.
	</p>
</Rule>
