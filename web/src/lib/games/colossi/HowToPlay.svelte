<!--
	Colossi's Learn page, in the order a first game asks for it. The spec is
	`crates/games/colossi/RULES.md`; numbers come from `rules.json`.
-->
<script lang="ts">
	import Callout from '#lib/design/rulebook/Callout.svelte';
	import Example from '#lib/design/rulebook/Example.svelte';
	import Rule from '#lib/design/rulebook/Rule.svelte';
	import { useArt } from '#lib/skins/art.js';
	import BuildingCard from './BuildingCard.svelte';
	import { RULES } from './data.js';
	import Kinds from './Kinds.svelte';
	import { paint } from './paint.js';
	import { named } from './reference.js';

	const root = useArt('colossi');
	const [one, two, three] = RULES.victory;
</script>

{#snippet monument(m: number, side: number)}
	<img class="tall" src={paint.monument(m, side, root())} alt="" />
{/snippet}
{#snippet card(name: string)}
	<div class="card"><BuildingCard id={named(name)} /></div>
{/snippet}

<div class="rules">
	<Rule title="The goal" lead="Raise a city and its monument over three ages. Most points wins.">
		{#snippet art()}{@render monument(0, 0)}{/snippet}
		<p>
			You begin with {RULES.startCoins} coins and a monument of your own that makes one good. The players
			to your left and right are your neighbours: you buy from them and you fight them.
		</p>
	</Rule>
	<Rule title="Pick a card" lead="Everyone at once, from a hand of seven.">
		<p>
			When all have chosen, the cards are shown together. Then you hand the rest of your cards to a
			neighbour and get another's: to the <b>left</b> in the first and third ages, to the
			<b>right</b> in the second.
		</p>
		<p>
			After {RULES.picks} picks the last card left is thrown away unseen, and the age ends.
		</p>
	</Rule>
	<Rule title="Use the card" lead="Build it, raise a stage with it, or sell it.">
		{#snippet art()}{@render card("Founder's Tomb")}{/snippet}
		<ul>
			<li><b>Build</b> it: pay what the top corner shows. It stays in your city.</li>
			<li>
				<b>Raise</b> the next stage of your monument: pay what the stage asks, and bury the card under
				it. Nobody sees which card it was.
			</li>
			<li><b>Sell</b> it for {RULES.sale} coins, face down.</li>
		</ul>
		<p class="soft">You can't build two buildings with the same name.</p>
	</Rule>
	<Rule title="Paying" lead="Your buildings make goods every turn. They never run out.">
		{#snippet art()}{@render card('Wooded Ridge')}{/snippet}
		<p>
			A building that shows two goods with a stroke between them makes one <b>or</b> the other each turn.
			Goods aren't kept from one turn to the next.
		</p>
		<p>
			What you lack you may <b>buy from a neighbour</b> who makes it, for 2 coins each. They can't refuse,
			and they still have it themselves. Trade buildings can bring the price down to 1. Goods from trade
			buildings and monuments are never for sale.
		</p>
		<Example>
			<p>
				A building asks for 2 granite. You make one, so you buy one: 2 coins to the neighbour you
				choose.
			</p>
		</Example>
	</Rule>
	<Rule title="Free buildings" lead="Some buildings make a later one free.">
		{#snippet art()}{@render card('Hall of Names')}{/snippet}
		<p>
			The card says which: "Free with Founder's Tomb". If that one stands in your city, you pay
			nothing. You may still pay for it if you want to.
		</p>
		<Callout kind="tip">
			<p>Each card also names the building it makes free later, so you can plan an age ahead.</p>
		</Callout>
	</Rule>
	<Rule title="The kinds of building" lead="The colour tells you what a building is for.">
		<Kinds />
	</Rule>
	<Rule title="Conflicts" lead="At the end of each age, against both neighbours.">
		{#snippet art()}{@render card('Shield Makers')}{/snippet}
		<p>
			Compare strength with each neighbour. The stronger gets {one} point in the first age, {two} in the
			second and {three} in the third. The weaker loses 1. Equal: nothing.
		</p>
		<p>Strength isn't used up: it counts again next age.</p>
	</Rule>
	<Rule title="Your monument" lead="Two or more stages, from the bottom up, whenever you like.">
		{#snippet art()}{@render monument(3, 1)}{/snippet}
		<p>
			Every monument has a day side and a night side with other stages. Raise one stage a turn. You
			needn't raise any.
		</p>
	</Rule>
	<Rule title="Learning" lead="Three signs: stars, numbers and healing.">
		{#snippet art()}{@render card('Night Terrace')}{/snippet}
		<p>
			Each sign scores the number you have times itself: 1, 4, 9, 16. Every set of all three scores
			7 more.
		</p>
		<Example>
			<p>Three stars, one numbers and one healing: 9 + 1 + 1, and 7 for the set. 18 points.</p>
		</Example>
	</Rule>
	<Rule title="The end" lead="After the third age's conflicts, everything is counted.">
		<p>
			Conflicts, 1 point for every 3 coins, your monument, civic buildings, learning, trade and
			guilds. A tie goes to the player with more coins.
		</p>
	</Rule>
</div>

<style>
	.tall {
		width: 9rem;
		border: 2px solid var(--ink);
		border-radius: 0.6rem;
	}
	.card {
		width: 10.5rem;
		height: 14.5rem;
	}
</style>
