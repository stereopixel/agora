<!--
	Taproom's Learn page (M16 rulebook): each rule short with pictures from the game, easy-to-miss
	rules in `Callout`, worked math in `Example`, and the full Moon table in `<details>`.
	Verified against `crates/games/taproom/RULES.md` and `rules.json`.
-->
<script lang="ts">
	import Rule from '#lib/design/rulebook/Rule.svelte';
	import Callout from '#lib/design/rulebook/Callout.svelte';
	import Example from '#lib/design/rulebook/Example.svelte';
	import CardFace from './CardFace.svelte';
	import Chip from './Chip.svelte';
	import Die from './Die.svelte';
	import { RULES, TURN_TRACK } from './data.js';
	import { paint } from './paint.js';
	import { cssUrl, useArt } from '#lib/skins/art.js';

	const art = useArt('taproom');
</script>

<div class="rules tp-learn" style:--tp-rules-floor={cssUrl(paint.floor(art()))}>
	<Rule
		title="The goal"
		lead="Run the best tavern over {RULES.turns} evenings and score the most points."
	>
		{#snippet art()}
			<div class="fan">
				<CardFace face={RULES.noble.face} width={54} />
				<CardFace face={RULES.guestBase + 7} width={54} />
			</div>
		{/snippet}
		<p>
			Each player starts with 3 tables and a 10-card deck: 7 Regulars (three “1”s, four “2”s), 1
			Server, 1 Table and 1 Brewer. Over {RULES.turns} evenings, earn <b>Thalers</b> and
			<b>Beer</b> to upgrade your tavern and recruit better cards.
		</p>
		<p class="soft">
			After evening {RULES.turns}, add the points on every card in your deck and discard pile. Ties
			go to the most stored Thalers + Beer, then are shared.
		</p>
	</Rule>

	<Rule
		title="Bonus & Draw"
		lead="Move the Moon for the evening bonus, then fill every table from your deck."
	>
		{#snippet art()}
			<div class="fan">
				<CardFace face={RULES.regular2} width={52} />
				<CardFace kind="table" width={52} />
				<CardFace face={RULES.noble.face} width={52} />
			</div>
		{/snippet}
		<p>
			First, everyone takes the current evening's Moon bonus. Then everyone flips cards from their
			deck at once until every table is occupied. Regulars, Guests and Nobles take free tables left
			to right; Tavern cards go beside their tiles—a drawn <b>Table</b> adds a seat this turn.
		</p>
		<p>
			When your deck runs out, shuffle your discard pile into a new deck. Bought or earned cards go
			face down on <b>top</b> of your deck so you draw them next evening.
		</p>
		<Callout kind="careful">
			<p>
				<b>Nobles share one table:</b> every extra Noble stacks on top of the first, and only the topmost
				Noble takes a die.
			</p>
		</Callout>
	</Rule>

	<Rule title="Roll & coaster draft" lead="Roll coloured Server dice, then draft four white dice.">
		{#snippet art()}
			<div class="dice-row">
				<Die value={6} seat={0} size={32} />
				<Die value={2} size={32} />
				<Die value={5} size={32} />
			</div>
		{/snippet}
		<p>
			Roll 1 coloured die per Server drawn plus 1 if your Server tile is upgraded (max 3). Then
			everyone rolls 4 white dice on their coaster, picks 1, and passes the coaster left until
			everyone holds 4 white dice.
		</p>
	</Rule>

	<Rule title="Plan your dice" lead="Everyone places all dice at once before anyone serves.">
		{#snippet art()}
			<div class="dice-row">
				<Die value={4} size={32} boost={1} />
				<Die value={1} size={32} />
				<Die value={5} size={32} />
			</div>
		{/snippet}
		<ul>
			<li><b>Tables (1x):</b> need the exact die shown; pay that many Thalers.</li>
			<li><b>Cashbox &amp; Barrel (1x):</b> take any die (1 Thaler / 1 Beer; upgraded 3 / 2).</li>
			<li>
				<b>Brewer (…):</b> any number of 1s or 6s; each pays 1 Beer (upgraded 2) + 1 per Brewer drawn.
			</li>
			<li><b>Monk (…):</b> any number of 5s; each moves 1 Monastery space (upgraded 2).</li>
			<li><b>Barbacks (no die):</b> each Barback card drawn gives 1 Beer when your turn starts.</li>
		</ul>
		<Callout kind="careful">
			<p>
				<b>Dishwashers</b> lift any die by +1 pip each (stackable), but a <b>6 never wraps to 1</b>.
				You may still move a placed die in Serve before collecting it, as long as no 1x space is
				used twice.
			</p>
		</Callout>
	</Rule>

	<Rule
		title="Serve & spend"
		lead="In turn order, collect dice and spend Thalers and Beer in any order."
	>
		{#snippet art()}
			<div class="dice-row">
				<Chip kind="thaler" n={6} size={30} />
				<Chip kind="beer" n={9} size={30} />
			</div>
		{/snippet}
		<ul>
			<li>
				<b>Tavern cards (Thalers):</b> buy any number, at most 1 of each type per turn, on top of your
				deck.
			</li>
			<li>
				<b>Recruit a Guest (Beer):</b> at most 1 Guest per turn from the display or 3-Beer pile (when
				that pile empties, a 5th display card is dealt). Take its bonus immediately or lose it.
			</li>
			<li>
				<b>Recruit Nobles (Beer):</b> 9 / 14 / 18 Beer for 1 / 2 / 3 Nobles any time on your turn (separate
				from your 1-Guest limit).
			</li>
		</ul>
		<Callout kind="careful">
			<p>
				<b>Service Denied:</b> remove a Regular or Guest at one of your tables that holds no die (you
				may serve it first; never a Noble; the table is not refilled). If none is eligible, the bonus
				is lost.
			</p>
		</Callout>
	</Rule>

	<Rule
		title="Upgrades & Special Offers"
		lead="Flip a tile for Thalers to improve it and earn a 10 VP Noble."
	>
		{#snippet art()}
			<div class="fan">
				<CardFace kind="dishwasher" width={52} />
				<CardFace face={RULES.noble.face} width={52} />
			</div>
		{/snippet}
		<p>
			Returning matching Tavern cards you drew this turn cuts the upgrade cost of Tables, Server,
			Dishwasher or Brewer (never below 0; patrons on a returned Table card stay for this turn).
			Tables, Server and Dishwasher upgrades apply from next turn; all others apply at once.
		</p>
		<p class="soft">
			Every paid upgrade puts a 10 VP Noble on top of your deck. Evening 8's free Moon upgrade gives
			no Noble.
		</p>
		<Example>
			<p>
				You drew 1 Dishwasher card this turn. Return it to the supply to drop the Dishwasher tile
				upgrade from <b>9</b> to <b>6 Thalers</b>—and still place a <b>10 VP Noble</b> on top of your
				deck.
			</p>
		</Example>
	</Rule>

	<Rule
		title="Monastery, Counter Guests & Closing Time"
		lead="Bonuses trigger as you pass them; unspent goods cap at 2 (or 5)."
	>
		{#snippet art()}
			<div class="dice-row">
				<Chip kind="thaler" n={2} size={28} />
				<Chip kind="beer" n={2} size={28} />
			</div>
		{/snippet}
		<ul>
			<li>
				<b>Monastery:</b> passing or landing on a bonus space gives it now; stepping past 22 wraps to
				0.
			</li>
			<li>
				<b>Counter Guests:</b> spend one to redo Draw (discard everything drawn and draw again), or to
				move 1 Monastery space during Serve.
			</li>
			<li>
				<b>Closing time:</b> keep up to 2 Thalers and 2 Beer overnight (5 with upgraded Safe / Beer Storage).
				All cards drawn this turn go to your discard pile, and the Beer Mug passes clockwise.
			</li>
		</ul>
	</Rule>

	<details class="extra">
		<summary>The Moon (all {RULES.turns} evening bonuses) &amp; Fair play</summary>
		<ul>
			{#each TURN_TRACK as t (t.turn)}
				<li><b class="num">Evening {t.turn}:</b> {t.text}.</li>
			{/each}
		</ul>
		<p class="soft">
			<b>Fair play:</b> Nobody can see the order of another player's deck, not even the host. Every card
			is shown as it is placed, and a seat that reports a card it doesn't hold is caught and the game
			stops.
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
