<!-- Hedgerow's Play page: a turn, what habitats give, when powers work, the signs and the scoring. -->
<script lang="ts">
	import PointCards from '#lib/design/rulebook/PointCards.svelte';
	import StepCards from '#lib/design/rulebook/StepCards.svelte';
	import { RULES } from './data.js';
	import { SCORING, TURN } from './reference.js';
	import Sign from './Sign.svelte';
	import { signName, type Sign as SignId } from './symbols.js';
	import Yields from './Yields.svelte';

	const best = Math.max(...RULES.birds.map((b) => b.points));
	const scoring = SCORING.map((s) => (s.name === 'Birds' ? { ...s, value: `0–${best}` } : s));
	const NESTS: SignId[] = ['nest-ground', 'nest-tussock', 'nest-branch', 'nest-hole', 'nest-odd'];
</script>

<div class="rules">
	<section>
		<h3>Your turn: one of these</h3>
		<StepCards steps={[...TURN]}>
			{#snippet art(i)}<span class="pic"><Sign of={TURN[i].sign} /></span>{/snippet}
		</StepCards>
	</section>
	<section>
		<h3>What a habitat gives</h3>
		<Yields />
		<p>
			<b>+</b>: you may buy one more. A bird from your hand for a die, a food for an egg, an egg for
			a bird.
		</p>
	</section>
	<section>
		<h3>When a bird’s power works</h3>
		<ul>
			<li><b>Arrives</b>: once, when it is played.</li>
			<li><b>Calls</b>: whenever its habitat is used, from the right to the left.</li>
			<li><b>Watches</b>: when another player does it, once between your turns.</li>
		</ul>
	</section>
	<section>
		<h3>Nests</h3>
		<ul class="nests">
			{#each NESTS as n (n)}
				<li>
					<Sign of={n} size={1.8} />
					{signName(n)}{n === 'nest-odd' ? ': counts as every kind' : ''}
				</li>
			{/each}
		</ul>
	</section>
	<section>
		<h3>At the end</h3>
		<PointCards items={scoring} />
	</section>
</div>

<style>
	.pic {
		display: grid;
		min-height: 4.3rem;
		place-items: center;
		font-size: 2.2rem;
	}
	.nests {
		display: flex;
		flex-wrap: wrap;
		gap: 0.3rem 1.2rem;
		list-style: none;
		padding: 0;
	}
</style>
