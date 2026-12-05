<!-- Points and followers for everyone, and what is on the board: each claimed feature's worth. -->
<script lang="ts">
	import SeatMark from '#lib/design/SeatMark.svelte';
	import type { Feature } from '#lib/engine/marchwall.js';
	import { featureLine } from './table.logic.js';

	interface Props {
		seats: { name: string; score: number; supply: number }[];
		/** Null once the game is over: everything has been scored. */
		features: Feature[] | null;
		me: number;
		/** Show a feature on the board. */
		onshow: (f: Feature) => void;
		shown: Feature | null;
	}
	let { seats, features, me, onshow, shown }: Props = $props();
	const held = $derived(features?.filter((f) => f.holders.length) ?? []);
	const same = (a: Feature, b: Feature | null) =>
		!!b && JSON.stringify(a.members) === JSON.stringify(b.members);
</script>

<table class="w-full text-sm text-ink tabular-nums">
	<thead class="text-left text-ink-soft">
		<tr>
			<th class="py-1 font-medium">Player</th>
			<th class="py-1 text-right font-medium">Followers left</th>
			<th class="py-1 text-right font-medium">Points</th>
		</tr>
	</thead>
	<tbody>
		{#each seats as s, i (i)}
			<tr class="border-t border-line">
				<td class="py-2">
					<span class="flex items-center gap-2">
						<SeatMark seat={i} />{i === me ? 'You' : s.name}
					</span>
				</td>
				<td class="py-2 text-right">{s.supply}</td>
				<td class="py-2 text-right font-semibold">{s.score}</td>
			</tr>
		{/each}
	</tbody>
</table>

{#if features}
	<h3 class="mt-4 mb-1 text-sm font-semibold text-ink">Claimed on the board</h3>
{/if}
{#if features && !held.length}
	<p class="text-sm text-ink-soft">No followers are out.</p>
{:else if held.length}
	<ul class="space-y-1.5">
		{#each held as f (JSON.stringify(f.members[0]))}
			<li>
				<button
					class="flex w-full items-start gap-2 rounded-lg border border-line p-2 text-left text-sm text-ink"
					class:bg-surface-2={same(f, shown)}
					aria-pressed={same(f, shown)}
					onclick={() => onshow(f)}
				>
					<span class="mt-1 flex gap-0.5">
						{#each f.holders as h, n (n)}<SeatMark seat={h} />{/each}
					</span>
					<span class="min-w-0 flex-1">{featureLine(f)}</span>
				</button>
			</li>
		{/each}
	</ul>
{/if}
