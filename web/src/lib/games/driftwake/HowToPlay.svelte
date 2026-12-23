<!--
	Driftwake's Learn page (M16 rulebook): short rules paired with painted pictures from the game,
	easy-to-miss rules in `Callout`, worked math in `Example`, and solo/duel details in `<details>`.
	Verified against `crates/games/driftwake/RULES.md` and `rules.json`.
-->
<script lang="ts">
	import Rule from '#lib/design/rulebook/Rule.svelte';
	import Callout from '#lib/design/rulebook/Callout.svelte';
	import Example from '#lib/design/rulebook/Example.svelte';
	import CardFace from './CardFace.svelte';
	import HazardDie from './HazardDie.svelte';
	import { CREW_BASE, RULES } from './data.js';
	import { paint } from './paint.js';
	import { cssUrl, useArt } from '#lib/skins/art.js';

	const art = useArt('driftwake');
</script>

<div class="rules dw-learn" style:--dw-deck={cssUrl(paint.deck(art()))}>
	<Rule
		title="The goal"
		lead="Lead a freelance starship crew and be first to {RULES.winPrestige} Prestige at the end of a turn."
	>
		{#snippet art()}
			<div class="row">
				<img src={paint.shipPawn(0)} alt="" class="tok" />
				<img src={paint.prestige()} alt="" class="tok" />
			</div>
		{/snippet}
		<p>
			Everyone starts with {RULES.startCredits} Credits, 4 empty ship part sockets, 2 secret objectives,
			and a 10-card deck (3 Reactor, 2 Thruster, 2 Shield, 2 Damage 1, 1 Miss). On your turn you are the
			<b>Mission Leader</b>.
		</p>
		<p class="soft">
			Prestige may pass {RULES.winPrestige} mid-turn—only the total at turn end counts. Ties go to highest
			<b>net worth</b> (Credits + costs of installed ship parts and owned crew).
		</p>
	</Rule>

	<Rule
		title="1. Plan and share"
		lead="Pick a contract to fly alone or with allies, or stay at base."
	>
		{#snippet art()}
			<img src={paint.contract('bounty')} alt="" class="banner" />
		{/snippet}
		<p>
			Once per turn you may pay 1 Credit to swap a face-up contract. Then either take a contract
			<b>alone</b>, <b>negotiate</b> terms with allies (at most twice per turn), or
			<b>stay at base</b> (draw 2 objectives and keep 1, take 1 Credit, optional free contract swap, then
			go straight to the Armory).
		</p>
		<Callout kind="careful">
			<p>
				<b>Terms are binding:</b> every Prestige, Credit, bonus card and hazard die printed on the
				contract must go to someone (you may never trade Credits, Prestige, or cards you already
				own; an ally may join for no reward). Promises about what cards you hold are <em>not</em> binding—and
				you may never show your hand before dice are rolled.
			</p>
		</Callout>
	</Rule>

	<Rule
		title="2. The mission"
		lead="Roll your hazard dice, then play cards in order to meet every requirement."
	>
		{#snippet art()}
			<div class="fan">
				<div class="mini-card"><CardFace face={0} picture /></div>
				<div class="mini-card"><CardFace face={1} picture /></div>
				<div class="mini-card"><CardFace face={2} picture /></div>
			</div>
		{/snippet}
		<ul>
			<li><b>Reactor:</b> +2 Actions (counts as 1 Reactor).</li>
			<li><b>Thruster:</b> draw 2 cards (counts as 1 Thruster).</li>
			<li><b>Shield:</b> blocks 1 of your own hazard (counts as 1 Shield).</li>
			<li><b>Damage 1 / 2 / 3:</b> counts as that much Damage. <b>Miss:</b> nothing on its own.</li>
			<li><b>Crew:</b> counts as 1 Crew and triggers its special ability.</li>
		</ul>
		<Example>
			<p>
				Every participant starts with <b>1 Action</b>. Play a Reactor (0 Actions left → +2 = 2
				Actions), then a Thruster (+2 cards, 1 Action left), then a Shield (blocks 1 hazard).
			</p>
		</Example>
		<Callout kind="tip">
			<p>
				Card effects (+Actions, draws, Shields) help <b>only the player who played them</b>—Shields
				never block an ally's hazard. Installed <b>ship parts</b> work on every contract you join
				(Mission Leader or ally) and cost no Action unless they say <em>as 1 Action</em>. Played
				cards stay on the table until clean-up.
			</p>
		</Callout>
	</Rule>

	<Rule
		title="Hazard & Rewards"
		lead="Meet all requirements to collect your share; unblocked hazard always costs Prestige."
	>
		{#snippet art()}
			<div class="row">
				<HazardDie face={2} size={32} />
				<img src={paint.bonus()} alt="" class="tok" />
			</div>
		{/snippet}
		<p>
			Whether the contract succeeds or fails, every participant loses <b>1 Prestige</b> per
			unblocked hazard pip on their own dice (never below 0). Failing has no other penalty. On
			success, each takes their agreed Prestige, Credits, and <b>bonus cards</b> (choose the Ship Part
			or Crew deck, draw from the top, and keep it or put it under its deck).
		</p>
		<p class="soft">
			At clean-up, every participant discards all played cards and leftover hand cards. Allies
			immediately draw a fresh hand of {RULES.hand} cards; the Mission Leader moves on to the Armory.
		</p>
	</Rule>

	<Rule
		title="3. Buying & Claiming"
		lead="Only the Mission Leader shops in the Armory; anyone may claim met objectives."
	>
		{#snippet art()}
			<div class="row">
				<img src={paint.maker('marrow')} alt="" class="tok" />
				<div class="mini-card"><CardFace face={CREW_BASE + 2} picture /></div>
			</div>
		{/snippet}
		<p>
			Buy any number of face-up ship parts (4 sockets; a 5th replaces an existing one, leaving its
			added cards in your deck) and crew (goes to your discard pile). Ship parts add their listed
			action cards from the supply to your discard pile. Once per turn you may pay 1 Credit to swap
			one Armory slot.
		</p>
		<p class="soft">
			At turn end, the Mission Leader discards and draws a fresh hand of {RULES.hand} cards, then anyone
			who met a secret objective this turn claims it for <b>+1 Prestige</b> (unaffected by hazard). Unclaimed
			objectives must be met again.
		</p>
	</Rule>

	<details class="extra">
		<summary>Two-player Hired Hands, Solo mode &amp; Fair play</summary>
		<ul>
			<li>
				<b>Two players:</b> a row of 5 Hired Hands sits beside the Armory. During the mission, the Mission
				Leader may hire them out of their own contract share (nothing owed if the contract fails): 1 Prestige
				for crew (triggers its ability), or 1+ Credits for action cards (count toward requirements only—no
				Actions, draws, or blocking).
			</li>
			<li>
				<b>Solo ({RULES.soloRounds} rounds):</b> fly alone with Hired Hands. Final score is Prestige ×10
				+ Credits + costs of installed ship parts and crew.
			</li>
		</ul>
		<p class="soft">
			<b>Fair play:</b> Hands and draw piles are encrypted; nobody sees another player's cards. Hands
			are shown at contract clean-up so start-of-contract claims are verified.
		</p>
	</details>
</div>

<style>
	.dw-learn {
		--rb-pic: var(--dw-deck) center / 220px repeat;
	}
	.banner {
		width: 6.4rem;
		height: 3.8rem;
		border-radius: 0.4rem;
		object-fit: cover;
		box-shadow: 0 2px 6px rgb(0 0 0 / 0.45);
	}
	.tok {
		height: 2.75rem;
		width: auto;
		object-fit: contain;
		filter: drop-shadow(0 2px 4px rgb(0 0 0 / 0.45));
	}
	.row {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
	}
	.fan {
		display: flex;
		align-items: center;
		justify-content: center;
	}
	.mini-card {
		width: 3.4rem;
		height: 4.6rem;
	}
	.fan .mini-card + .mini-card {
		margin-left: -0.75rem;
		transform: rotate(6deg);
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
