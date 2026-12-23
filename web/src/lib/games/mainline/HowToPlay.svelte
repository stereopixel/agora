<!--
	Mainline's Learn page, in the order a first game asks for it. The spec is
	`crates/games/mainline/RULES.md`; numbers come from `rules.json`.
-->
<script lang="ts">
	import Callout from '#lib/design/rulebook/Callout.svelte';
	import Example from '#lib/design/rulebook/Example.svelte';
	import Rule from '#lib/design/rulebook/Rule.svelte';
	import { useArt } from '#lib/skins/art.js';
	import { RULES } from './data.js';
	import Fan from './Fan.svelte';
	import Lengths from './Lengths.svelte';
	import { paint } from './paint.js';

	const root = useArt('mainline');
</script>

<div class="rules">
	<Rule title="The goal" lead="Join cities by rail across Europe. Most points wins.">
		{#snippet art()}<img src={paint.station(1, root())} alt="" class="h-24" />{/snippet}
		<p>
			You score for every route you build, and at the end for your <b>tickets</b>: each names two
			cities. Join them with your own trains and you win its points; fail and you lose them.
		</p>
		<p>You start with {RULES.trains} trains, {RULES.stations} stations and 4 cards.</p>
	</Rule>
	<Rule title="Your first tickets" lead="You are dealt 4 tickets: keep at least 2.">
		<p>
			One of them is a long one, worth 20 or more. Point at a ticket to see its cities on the map.
			What you give back leaves the game, and nobody sees what you keep.
		</p>
	</Rule>
	<Rule title="Take cards" lead="Two a turn: face up, or from the deck.">
		{#snippet art()}<Fan cards={['red', 'green', null]} />{/snippet}
		<p>
			A <b>locomotive</b> stands for any colour. Taking one face up is your whole turn; one from the deck
			counts as a normal card. You may hold as many cards as you like.
		</p>
		<p class="soft">If 3 of the 5 face-up cards are locomotives, all five are replaced.</p>
	</Rule>
	<Rule title="Build a route" lead="Pay one card for each of its spaces, all of one colour.">
		{#snippet art()}<Lengths />{/snippet}
		<p>
			A coloured route wants its own colour, a grey one any single colour. It needn't touch your
			other routes, and it scores at once: long ones far more than short ones.
		</p>
		<Example>
			<p>A green route of 4: play 4 green, or 3 green and a locomotive. It gives 7 points.</p>
		</Example>
		<p class="soft">
			Two routes side by side: nobody builds both, and with 2 or 3 players only one is used.
		</p>
	</Rule>
	<Rule title="Ferries and tunnels" lead="Two kinds of route ask for more.">
		{#snippet art()}<Fan cards={['orange', 'orange', null]} />{/snippet}
		<p>
			A <b>ferry</b> shows locomotives on its spaces: that many of your cards must be locomotives.
		</p>
		<p>
			At a <b>tunnel</b>, lay your cards, then three more turn over from the deck. Each one of your
			colour, and each locomotive, costs one more card. If you can't pay, or won't, you take your
			cards back and your turn is over.
		</p>
		<Callout kind="tip">
			<p>Bring a card or two more than a tunnel needs.</p>
		</Callout>
	</Rule>
	<Rule title="Draw more tickets" lead="Draw 3, keep at least 1.">
		<p>It is your whole turn, and what you keep you must finish, so draw early rather than late.</p>
	</Rule>
	<Rule title="Stations" lead="Borrow a route when someone is in your way.">
		{#snippet art()}<img src={paint.station(4, root())} alt="" class="h-20" />{/snippet}
		<p>
			Build one in any city without a station. At the end it lets you use <b>one</b> route of another
			player into that city for your tickets; the best one is picked for you.
		</p>
		<p>
			The first costs 1 card, the second 2 of one colour, the third 3. Each one you never build is
			worth {RULES.stationPoints} points.
		</p>
	</Rule>
	<Rule title="The end" lead="Someone is down to 2 trains or fewer: one more turn each.">
		<p>
			Then tickets are added or taken away, stations left count {RULES.stationPoints} each, and the
			<b>longest unbroken line</b> of trains earns {RULES.expressPoints}. A tie goes to whoever did
			more tickets.
		</p>
	</Rule>
</div>
