<!--
	Marchwall's quick reference, the Play page of its rulebook: the turn, its step lit as in the
	turn bar, and what each feature scores. The rules themselves are the Learn page (HowToPlay).
-->
<script lang="ts">
	import type { TrackPhase } from '#lib/design/table/PhaseTrack.svelte';

	interface Props {
		/** Where the turn is (`turnTrack`); empty outside play. */
		track?: TrackPhase[];
	}
	let { track = [] }: Props = $props();
	const STEPS = ['Place a tile', 'Send a follower', 'Score'];
	const WHAT = [
		'Every side must match what it touches: road to road, town to town, field to field. Turn it as you like.',
		'Onto the tile you just placed: a town, road, priory or field with no follower anywhere along it yet. Or keep them home.',
		'Whatever your tile finished scores now, and its followers come home.'
	];
	const POINTS = [
		['Town', '2 a tile, +2 a banner', '1 a tile, +1 a banner'],
		['Road', '1 a tile', '1 a tile'],
		['Priory', '9', '1 + each tile round it'],
		['Field', 'never', '3 per finished town it touches']
	];
</script>

<div class="rules">
	<section>
		<h3>Your turn</h3>
		<ol class="plain steps">
			{#each WHAT as text, i (i)}
				{@const step = track[i]}
				<li class:now={step?.state === 'now'} class:done={step?.state === 'done'}>
					<b>{i + 1}. {step?.label ?? STEPS[i]}</b>
					{#if step?.state === 'now'}<span class="tag">now</span>{/if}
					<p>{text}</p>
				</li>
			{/each}
		</ol>
	</section>
	<section>
		<h3>Points</h3>
		<table>
			<thead>
				<tr><th></th><th class="text">When finished</th><th class="text">At the end</th></tr>
			</thead>
			<tbody>
				{#each POINTS as [what, done, end] (what)}
					<tr><th>{what}</th><td class="text">{done}</td><td class="text">{end}</td></tr>
				{/each}
			</tbody>
		</table>
		<p class="example">
			Most followers on a feature take all its points; in a tie, everyone tied takes them all.
		</p>
	</section>
</div>

<style>
	.steps {
		list-style: none;
		padding-left: 0;
	}
	.steps li {
		border-left: 4px solid var(--line-strong);
		padding-left: 0.75em;
	}
	.steps li.now {
		border-color: var(--accent);
	}
	.steps li.done b {
		color: var(--good);
	}
	.steps p {
		color: var(--ink-soft);
	}
	.tag {
		margin-left: 0.4em;
		border-radius: 0.3em;
		background: var(--accent);
		padding: 0.05em 0.45em;
		font-size: 0.8em;
		font-weight: 700;
		color: var(--accent-ink);
	}
</style>
