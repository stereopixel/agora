<!-- Mainline's Play page: a turn, what routes score, the special routes and the end, at a glance. -->
<script lang="ts">
	import PointCards from '#lib/design/rulebook/PointCards.svelte';
	import StepCards from '#lib/design/rulebook/StepCards.svelte';
	import { useArt } from '#lib/skins/art.js';
	import { paint } from './paint.js';
	import Lengths from './Lengths.svelte';
	import { SCORING, TURN } from './reference.js';
	import TrainCard from './TrainCard.svelte';

	const root = useArt('mainline');
	const steps = TURN.map(([title, text]) => ({ title, text }));
</script>

<div class="rules">
	<section>
		<h3>Your turn: one of these</h3>
		<StepCards {steps}>
			{#snippet art(i)}
				<span class="pic">
					{#if i === 0}<TrainCard colour="blue" />
					{:else if i === 1}<img src={paint.train(1, root())} alt="" />
					{:else if i === 2}<b class="ticket">Paris – Wien<br />8</b>
					{:else}<img class="tall" src={paint.station(1, root())} alt="" />{/if}
				</span>
			{/snippet}
		</StepCards>
	</section>
	<section>
		<h3>A route scores by its length</h3>
		<Lengths />
	</section>
	<section>
		<h3>Special routes</h3>
		<ul>
			<li><b>Grey</b>: any one colour.</li>
			<li>
				<b>Ferry</b> (a locomotive on its spaces): that many of your cards must be locomotives.
			</li>
			<li>
				<b>Tunnel</b> (sleepers down both sides): three cards turn over. Each one in your colour, and
				each locomotive, costs one more card.
			</li>
			<li><b>Double</b>: nobody builds both. With 2 or 3 players only one of them is used.</li>
		</ul>
	</section>
	<section>
		<h3>At the end</h3>
		<PointCards items={SCORING} />
		<p>When someone ends a turn with 2 trains or fewer, everyone gets one more turn.</p>
	</section>
</div>

<style>
	.pic {
		display: grid;
		width: 6.4rem;
		min-height: 4.3rem;
		place-items: center;
	}
	img {
		width: 100%;
	}
	.tall {
		width: 3.6rem;
	}
	.ticket {
		width: 100%;
		border: 2px solid var(--ink);
		border-radius: 0.5rem;
		background: var(--surface-2);
		padding: 0.5rem;
		text-align: center;
		font-size: 0.85rem;
	}
</style>
