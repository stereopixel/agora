<!--
	The Eyrie's board: the Edict across the top, then its turn beside the eyrie track, what disgrace
	does, and the lord ruling now with the others.
-->
<script lang="ts">
	import type { EdictAdd, PublicView } from '#lib/engine/briarwood.js';
	import Edict from '../Edict.svelte';
	import { COLUMNS, COLUMN_NAME, LORDS, LORD_NAME, LORD_TEXT, RULES } from '../data.js';
	import type { Guide } from '../faction.js';
	import Space from './Space.svelte';
	import TurnGuide from './TurnGuide.svelte';

	let {
		pub,
		seat,
		guide,
		plan
	}: { pub: PublicView; seat: number; guide: Guide; plan: EdictAdd[] } = $props();
	const s = $derived(pub.eyrie!);
	const WHERE = {
		recruit: 'at an eyrie of its suit',
		move: 'out of a glade of its suit',
		battle: 'in a glade of its suit',
		build: 'in a ruled glade of its suit'
	};
</script>

<section class="bw-paper">
	<h4>The Edict</h4>
	<ul class="mb-1 grid grid-cols-4 gap-1 text-center text-xs leading-tight text-ink-soft">
		{#each COLUMNS as c (c)}<li>
				<!-- the Edict names its columns once it has any -->
				<b class={pub.edict.length ? 'sr-only' : 'block text-ink'}>{COLUMN_NAME[c]}</b>
				{WHERE[c]}
			</li>{/each}
	</ul>
	<Edict
		edict={pub.edict}
		eyrie={s}
		turn={pub.turn?.seat === seat ? pub.turn : null}
		{plan}
		lordLine={false}
	/>
</section>

<div class="cols">
	<section class="bw-paper"><TurnGuide {guide} /></section>
	<div class="flex min-w-0 flex-col gap-3">
		<section class="bw-paper">
			<h4>Eyries</h4>
			<ol class="seven" aria-label="Eyrie track">
				{#each RULES.eyriePoints as points, i (i)}
					<Space
						piece="eyrie"
						{seat}
						{points}
						out={i < s.eyries}
						next={i === s.eyries}
						card={RULES.eyrieDraws.includes(i + 1)}
						label="Eyrie {i + 1}: {points} points at Dusk{i < s.eyries ? ', on the board' : ''}"
					/>
				{/each}
			</ol>
			<p class="mt-1.5 text-center text-xs">
				Dusk scores the last eyrie out. Warriors in supply: <b class="tabular-nums">{s.warriors}</b>
			</p>
		</section>
		<div class="pair">
			<section class="disgrace">
				<h4 class="text-center text-sm font-bold">Disgrace</h4>
				<p class="mb-1 text-center">When an Edict card can’t be carried out:</p>
				<ol class="list-decimal space-y-0.5 pl-4">
					<li>Lose 1 point per Bird card in the Edict.</li>
					<li>Discard it all, except the Stewards.</li>
					<li>Retire the lord, choose another, seat the Stewards.</li>
					<li>Day ends; go to Dusk.</li>
				</ol>
			</section>
			<section class="bw-paper text-xs">
				<h4>Lord</h4>
				<ul class="flex flex-col gap-1">
					{#each LORDS as l (l)}
						{@const ruling = s.lord === l}
						{@const gone = s.spent.includes(l)}
						<li class="lord" class:ruling class:gone>
							<b>{LORD_NAME[l]}</b>
							{#if ruling}<span class="tag">ruling</span>{:else if gone}<span>
									(disgraced)
								</span>{/if}
							<span class="block">
								{LORD_TEXT[l].text} Stewards: {LORD_TEXT[l].stewards
									.map((c) => COLUMN_NAME[c])
									.join(', ')}.
							</span>
						</li>
					{/each}
				</ul>
			</section>
		</div>
	</div>
</div>

<style>
	.cols,
	.pair {
		display: grid;
		gap: 0.75rem;
	}
	@container (min-width: 46rem) {
		.cols {
			grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
		}
		.pair {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
	.seven {
		display: grid;
		grid-template-columns: repeat(7, minmax(0, 1fr));
		gap: 0.25rem;
	}
	.disgrace {
		align-self: start;
		border-radius: 0.6rem;
		border: 2px solid var(--line-strong);
		padding: 0.6rem 0.75rem;
		font-size: 0.75rem;
	}
	.lord {
		border-radius: 0.4rem;
		border: 2px solid transparent;
		padding: 0.1rem 0.35rem;
	}
	.lord.ruling {
		border-color: var(--accent);
		background: var(--surface-2);
	}
	.lord.gone {
		color: var(--ink-soft);
	}
	.tag {
		border-radius: 999px;
		background: var(--ink);
		color: var(--surface);
		padding: 0 0.4rem;
		font-size: 0.62rem;
	}
</style>
