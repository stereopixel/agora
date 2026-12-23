<!-- Colossi's Play page: what a card can do, how an age runs, the kinds of building and what scores. -->
<script lang="ts">
	import PointCards from '#lib/design/rulebook/PointCards.svelte';
	import StepCards from '#lib/design/rulebook/StepCards.svelte';
	import { useArt } from '#lib/skins/art.js';
	import { paint } from './paint.js';
	import Kinds from './Kinds.svelte';
	import { DEEDS, named, SCORING } from './reference.js';

	const root = useArt('colossi');
	const steps = DEEDS.map(([title, text]) => ({ title, text }));
	const pics = $derived([
		paint.building(named('Festival Ground'), root()),
		paint.monument(0, 0, root()),
		paint.back(1, root())
	]);
</script>

<div class="rules">
	<section>
		<h3>Everyone picks one card at once, and does one thing with it</h3>
		<StepCards {steps}>
			{#snippet art(i)}<img src={pics[i]} alt="" />{/snippet}
		</StepCards>
	</section>
	<section>
		<h3>An age</h3>
		<ul>
			<li>Seven cards each. After each pick the rest go to a neighbour: left, right, then left.</li>
			<li>Six picks; the last card left is thrown away.</li>
			<li>Then your strength is compared with each neighbour's.</li>
		</ul>
	</section>
	<section>
		<h3>Paying</h3>
		<ul>
			<li>Your buildings make their goods every turn; they are never used up.</li>
			<li>
				A good you don't make: buy it from a neighbour who does, for 2 coins, or 1 with the right
				trade building.
			</li>
			<li>A building is free if the one named on it stands in your city.</li>
			<li>Never two buildings of the same name.</li>
		</ul>
	</section>
	<section>
		<h3>The kinds of building</h3>
		<Kinds />
	</section>
	<section>
		<h3>At the end</h3>
		<PointCards items={SCORING} />
	</section>
</div>

<style>
	img {
		width: 5.2rem;
		height: 6.9rem;
		border: 2px solid var(--ink);
		border-radius: 0.5rem;
		object-fit: cover;
	}
</style>
