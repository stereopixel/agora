<!--
	Taproom's Learn page: each rule short, in the order an evening asks for it, with the cards and dice
	of the game beside it. The spec is `crates/games/taproom/RULES.md`; numbers come from `rules.json`.
-->
<script lang="ts">
	import Rule from '#lib/design/rulebook/Rule.svelte';
	import Callout from '#lib/design/rulebook/Callout.svelte';
	import Example from '#lib/design/rulebook/Example.svelte';
	import CardFace from './CardFace.svelte';
	import Amount from './Amount.svelte';
	import Die from './Die.svelte';
	import { RULES, TURN_TRACK } from './data.js';
	import { paint } from './paint.js';
	import { cssUrl, useArt } from '#lib/skins/art.js';

	const art = useArt('taproom');
</script>

<div class="rules tp-learn" style:--tp-rules-floor={cssUrl(paint.floor(art()))}>
	<Rule title="The goal" lead="{RULES.turns} evenings, then the most points in your deck wins.">
		{#snippet art()}
			<div class="fan">
				<CardFace face={RULES.noble.face} width={54} />
				<CardFace face={RULES.guestBase + 7} width={54} />
			</div>
		{/snippet}
		<p>
			You start with 3 tables and 10 cards: 7 Regulars, a Server, a Table and a Brewer. Guests pay
			<b>Thalers</b>, barrels pour <b>Beer</b>, and both buy better cards. At the end every card you
			own scores the points on it.
		</p>
		<p class="soft">A tie goes to whoever kept the most Thalers and Beer together.</p>
	</Rule>

	<Rule
		title="The guests arrive"
		lead="The Moon gives everyone something, then your deck fills your tables."
	>
		{#snippet art()}
			<div class="fan">
				<CardFace face={RULES.regular2} width={54} />
				<CardFace kind="table" width={54} />
				<CardFace face={RULES.noble.face} width={54} />
			</div>
		{/snippet}
		<p>
			Cards turn up from your deck until every table has a guest. Staff among them work for you
			tonight; a <b>Table</b> card adds a table. When the deck runs out, your used cards are shuffled
			into a new one.
		</p>
		<p>
			Don't like them? A <b>Counter Guest</b> leaves, and you put everything back and draw again.
		</p>
		<Callout kind="careful">
			<p><b>Nobles share one table.</b> Only the one on top takes a die.</p>
		</Callout>
	</Rule>

	<Rule title="Take four dice" lead="Take one from your coaster, pass the rest left, four times.">
		{#snippet art()}
			<div class="dice-row">
				<Die value={6} size={32} seat={0} />
				<Die value={2} size={32} />
				<Die value={5} size={32} />
			</div>
		{/snippet}
		<p>
			Everyone rolls 4 white dice and picks at the same time. Each <b>Server</b> you drew, and the Server
			tile once improved, gives you a die of your own colour first, up to 3.
		</p>
		<p class="soft">Tap a die before you take it: your tavern marks where it would fit.</p>
	</Rule>

	<Rule title="Place them" lead="Everyone places every die before anyone serves.">
		{#snippet art()}
			<div class="dice-row">
				<Die value={4} size={32} boost={1} />
				<Die value={1} size={32} />
				<Die value={5} size={32} />
			</div>
		{/snippet}
		<ul>
			<li>
				<b>A guest</b> takes one die, the number on their card, and pays the Thalers beside it.
			</li>
			<li><b>Cashbox</b> and <b>Barrel</b> take any one die: 1 Thaler, 1 Beer.</li>
			<li>
				<b>Brewer</b> takes any number of 1s and 6s: 1 Beer each, and 1 more per Brewer card drawn.
			</li>
			<li><b>Monk</b> takes any number of 5s: each moves you 1 space along the Monastery.</li>
			<li><b>Barbacks</b> need no die: 1 Beer each when you start serving.</li>
		</ul>
		<Callout kind="careful">
			<p>
				Each <b>Dishwasher</b> lifts one die by 1, and several can lift the same die. A 6 never becomes
				a 1. You can still move a die while you serve, until you collect it.
			</p>
		</Callout>
	</Rule>

	<Rule
		title="Serve and spend"
		lead="One player at a time: collect your dice, then spend in any order."
	>
		{#snippet art()}
			<div class="dice-row">
				<Amount of="thaler" n={6} size={30} />
				<Amount of="beer" n={9} size={30} />
			</div>
		{/snippet}
		<ul>
			<li><b>Tavern cards</b> cost Thalers: as many as you like, one of each kind an evening.</li>
			<li><b>A guest</b> costs Beer: one an evening, and what their card gives happens at once.</li>
			<li>
				<b>Nobles</b> cost Beer: {RULES.nobleCosts.join(', ')} for 1, 2 or 3, besides your one guest.
			</li>
		</ul>
		<p>New cards go on <b>top</b> of your deck, so you draw them the next evening.</p>
		<Callout kind="careful">
			<p>
				<b>Send a guest away</b> removes a Regular or a Guest for good, and only one with no die on their
				table. Never a Noble. If nobody can go, the gift is lost.
			</p>
		</Callout>
	</Rule>

	<Rule
		title="Improve your tavern"
		lead="Every tile you improve also brings a Noble worth {RULES.noble.vp} points."
	>
		{#snippet art()}
			<div class="fan">
				<CardFace kind="dishwasher" width={54} />
				<CardFace face={RULES.noble.face} width={54} />
			</div>
		{/snippet}
		<p>
			The price is on the tile. Cashbox, Barrel, Brewer, Monk, Safe and Beer Storage pay off at
			once, so improve them <b>before</b> you collect the dice on them. More tables, Server and Dishwasher
			start the next evening.
		</p>
		<Example>
			<p>
				You drew a Dishwasher tonight. Give the card back and the Dishwasher tile costs
				<b>6 Thalers</b> instead of <b>9</b>. The Noble still comes.
			</p>
		</Example>
		<p class="soft">Tables, Server and Brewer take their own cards back the same way.</p>
	</Rule>

	<Rule title="Close for tonight" lead="You keep 2 Thalers and 2 Beer. The rest is lost.">
		{#snippet art()}
			<div class="dice-row">
				<Amount of="thaler" n={2} size={28} />
				<Amount of="beer" n={2} size={28} />
			</div>
		{/snippet}
		<ul>
			<li>An improved <b>Safe</b> keeps 5 Thalers, an improved <b>Beer Storage</b> 5 Beer.</li>
			<li>
				On the <b>Monastery</b>, passing a gift is as good as landing on it. After space
				{RULES.monasteryLast} you start again from 0.
			</li>
			<li>A <b>Counter Guest</b> can also move you 1 space while you serve.</li>
			<li>Whoever serves first changes every evening.</li>
		</ul>
	</Rule>

	<details class="extra">
		<summary>What the Moon gives, and fair play</summary>
		<ul>
			{#each TURN_TRACK as t (t.turn)}
				<li><b class="num">Evening {t.turn}:</b> {t.text}.</li>
			{/each}
		</ul>
		<p class="soft">
			<b>Fair play:</b> Nobody can see the order of another player's deck, not even the host. Every card
			is shown as it is placed, and a seat that names a card it doesn't hold is caught and the game stops.
		</p>
	</details>
</div>

<style>
	.tp-learn {
		--rb-pic: var(--tp-rules-floor) center / 240px repeat;
	}
	.fan {
		display: flex;
		align-items: center;
		justify-content: center;
	}
	.fan :global(.card + .card) {
		margin-left: -0.95rem;
		transform: rotate(6deg);
	}
	.dice-row {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.45rem;
	}
	.soft {
		color: var(--ink-soft);
	}
	.extra {
		margin-top: 1rem;
		border: 1px solid var(--line);
		border-radius: 0.65rem;
		background: var(--surface-2);
		padding: 0.65rem 0.9rem;
	}
	.extra summary {
		cursor: pointer;
		font-weight: 700;
		font-size: 0.9375rem;
	}
	.extra ul {
		margin-top: 0.6rem;
	}
</style>
