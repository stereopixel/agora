<!--
	Hearts for players, in plain words (the spec is crates/games/hearts/RULES.md).
-->
<script lang="ts">
	interface Props {
		/** The score that ends the game at this table. */
		target?: number;
	}
	let { target = 100 }: Props = $props();
</script>

<div class="rules">
	<section>
		<h3>The goal</h3>
		<p>
			Take as few points as you can. Every heart you win is worth 1 point and the queen of spades
			13. When someone reaches <b>{target}</b> at the end of a hand, the game ends and the
			<b>lowest</b> score wins.
		</p>
	</section>

	<section>
		<h3>Passing</h3>
		<p>
			Each hand, everyone is dealt 13 cards. Before play, everyone picks <b>three cards</b> to pass at
			the same time: to the left in the first hand, then to the right, then across, then nobody passes;
			and round again.
		</p>
		<p class="example">
			Pass the cards you don't want to win tricks with: the queen, king or ace of spades, and high
			hearts.
		</p>
	</section>

	<section>
		<h3>Tricks</h3>
		<ol>
			<li>Whoever holds the <b>2 of clubs</b> leads it to the first trick.</li>
			<li>
				Play goes to the left. You must <b>follow the suit</b> that was led if you can; if you can't,
				play anything.
			</li>
			<li>The highest card of the suit led wins the trick, and its winner leads the next one.</li>
			<li>
				On the first trick nobody may throw a heart or the queen of spades (unless that's all they
				hold).
			</li>
			<li>
				Hearts can't be led until one has been thrown on an earlier trick: hearts are then
				<b>broken</b>.
			</li>
		</ol>
	</section>

	<section>
		<h3>Shooting the moon</h3>
		<p>
			Take <b>every heart and the queen of spades</b> in one hand and the 26 points go to everyone else
			instead: you score nothing for the hand.
		</p>
		<p class="example">It's a gamble: miss one heart and you keep 25 points.</p>
	</section>

	<section>
		<h3>Fair play</h3>
		<p>
			Nobody can see a hand but its own, not even the host. When you can't follow suit, your browser
			promises you hold none of it; showing such a card later proves a revoke, and the game ends
			with that player caught.
		</p>
	</section>
</div>
