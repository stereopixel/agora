<!--
	Hedgerow's Learn page, in the order a first game asks for it. The spec is
	`crates/games/hedgerow/RULES.md`; numbers come from `rules.json`.
-->
<script lang="ts">
	import Callout from '#lib/design/rulebook/Callout.svelte';
	import Example from '#lib/design/rulebook/Example.svelte';
	import Rule from '#lib/design/rulebook/Rule.svelte';
	import { FOODS } from '#lib/engine/hedgerow.js';
	import { RULES } from './data.js';
	import { artRoot } from '#lib/skins/art.js';
	import { paint } from './paint.js';
	import Sample from './Sample.svelte';
	import Sign from './Sign.svelte';
	import Yields from './Yields.svelte';
</script>

<div class="rules">
	<Rule title="The goal" lead="Fill a small reserve with wild birds. Most points wins.">
		{#snippet art()}<Sample name="Kingfisher" />{/snippet}
		<p>
			Birds are worth their own points. So are eggs, stored food and tucked cards, one each, the
			four
			<b>round goals</b> everyone can see, and your secret <b>field study</b>.
		</p>
	</Rule>
	<Rule title="What you start with" lead="Five birds and five foods: keep five of the ten.">
		{#snippet art()}<span class="big">
				{#each FOODS as f (f)}<Sign of={f} named />{/each}
			</span>{/snippet}
		<p>Each bird you keep costs one food. Keep one of your two field studies as well.</p>
		<Callout kind="tip"><p>Keep birds that the food left over can pay for.</p></Callout>
	</Rule>
	<Rule title="Your turn" lead="One action: play a bird, or use a habitat.">
		<p>
			There are four rounds, of {RULES.turns.join(', ')} turns each, so every bird that makes a habitat
			better is worth more the sooner it comes.
		</p>
	</Rule>
	<Rule title="Play a bird" lead="Pay its food, and eggs for a space further along.">
		{#snippet art()}<Sample name="Barn Owl" />{/snippet}
		<p>
			It goes in the next free space of a habitat it lives in. The first space is free, the 2nd and
			3rd take 1 <Sign of="egg" />, the 4th and 5th take 2, from any of your birds.
		</p>
		<p>
			A <b>?</b> is any food. Foods with “or” between them need only one. Two foods of any kind can stand
			in for one you lack.
		</p>
	</Rule>
	<Rule title="Use a habitat" lead="The more birds live there, the more it gives.">
		{#snippet art()}<Yields />{/snippet}
		<ul>
			<li><b>Copse</b>: take dice from the birdfeeder and gain their food.</li>
			<li><b>Meadow</b>: lay eggs on your birds, up to the room each one has.</li>
			<li><b>Mere</b>: draw birds, from the bird tray or unseen from the deck.</li>
		</ul>
		<p>Birds you give up or discard lie face up, for everyone to see.</p>
		<p>
			With 1, 3 or 5 birds you may buy one more: a bird from your hand for a die, a food for an egg,
			an egg for a bird.
		</p>
		<Example>
			<p>
				Three birds live in your Meadow. Using it lays {RULES.yields[1][3]} eggs, one more for a food,
				and then those three birds call.
			</p>
		</Example>
	</Rule>
	<Rule title="What birds do" lead="The first word on a card says when.">
		<ul>
			<li><b>Arrives</b>: once, when you play it.</li>
			<li><b>Calls</b>: each time you use its habitat, from the right to the left.</li>
			<li><b>Watches</b>: when another player does what it says, once between your turns.</li>
		</ul>
		<p>You never have to use one. Stored food and tucked cards stay on the bird to the end.</p>
	</Rule>
	<Rule title="The birdfeeder" lead="Five dice for everyone.">
		{#snippet art()}<span class="big"><Sign of="die" /></span>{/snippet}
		<p>
			A die you take lies beside it until the birdfeeder is empty, then all five are rolled. If all
			its dice show the same, you may roll all five before you take one.
		</p>
	</Rule>
	<Rule title="Round goals" lead="One is counted at the end of each round.">
		<p>
			Whoever has most of what it asks for scores most, then second, then third, and later rounds
			pay more. You need at least one.
		</p>
		<p class="soft">Players level add up the places they fill and share them, rounded down.</p>
	</Rule>
	<Rule title="The end" lead="After four rounds, everything is counted.">
		<p>A tie goes to whoever has more food left.</p>
	</Rule>
	<Rule title="Playing alone" lead="Beat the Twitcher.">
		{#snippet art()}<img src={paint.twitcher(artRoot('hedgerow'))} alt="" class="face" />{/snippet}
		<p>
			After each turn of yours the Twitcher turns up a plan: lay eggs, take food, draw a bird unseen
			or spot one from the bird tray that fits their study. They count in the round goals too.
		</p>
	</Rule>
</div>

<style>
	.face {
		width: 7rem;
		border: 2px solid var(--rule);
		border-radius: 0.6rem;
	}
	.big {
		display: flex;
		font-size: 2rem;
	}
</style>
