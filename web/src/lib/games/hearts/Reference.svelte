<!--
	Hearts' player aid: what scores, the passing cycle (this hand highlighted) and the leads.
-->
<script lang="ts">
	import type { PassDirection } from '#lib/engine/hearts.js';

	interface Props {
		/** This hand's pass, highlighted (absent before the first deal). */
		pass?: PassDirection | null;
		/** Where the game ends. */
		target: number;
	}
	let { pass = null, target }: Props = $props();

	/** R3.1, in order. */
	const CYCLE: [PassDirection, string][] = [
		['left', 'Left'],
		['right', 'Right'],
		['across', 'Across'],
		['hold', 'None']
	];
</script>

<div class="flex flex-col gap-6 text-sm">
	<section>
		<h3 class="font-semibold">Points</h3>
		<table class="ref-table mt-2">
			<tbody>
				<tr><th scope="row">Each heart</th><td>1</td></tr>
				<tr><th scope="row">Queen of spades</th><td>13</td></tr>
				<tr>
					<th scope="row">Take all 26 points</th>
					<td>0 for you, 26 for everyone else</td>
				</tr>
			</tbody>
		</table>
		<p class="mt-2 text-xs text-ink-soft">
			The game ends once someone reaches {target}. The lowest score wins.
		</p>
	</section>

	<section>
		<h3 class="font-semibold">Passing three cards</h3>
		<table class="ref-table mt-2">
			<thead>
				<tr>
					<th scope="col">Hand</th>
					{#each CYCLE as [d], i (d)}<th scope="col" class:now={d === pass}>{i + 1}</th>{/each}
				</tr>
			</thead>
			<tbody>
				<tr>
					<th scope="row">Pass</th>
					{#each CYCLE as [d, label] (d)}
						<td class:now={d === pass} aria-current={d === pass ? 'step' : undefined}>{label}</td>
					{/each}
				</tr>
			</tbody>
		</table>
		<p class="mt-2 text-xs text-ink-soft">Then the cycle starts again.</p>
	</section>

	<section>
		<h3 class="font-semibold">Playing</h3>
		<ol class="ref-steps mt-2">
			<li>The 2 of clubs leads the first trick</li>
			<li>Follow the suit led if you can; the highest card of that suit takes the trick</li>
			<li>No hearts or queen of spades on the first trick, unless that's all you hold</li>
			<li>Hearts can't be led until one has been played, unless you hold only hearts</li>
		</ol>
	</section>
</div>
