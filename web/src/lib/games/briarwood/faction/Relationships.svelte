<!--
	The Vagabond's relationships: a column for each step from Wary to Allied, the Aids it takes to
	move up and what that scores, each faction's marker where it stands, and the Hostile box.
-->
<script lang="ts">
	import { seatVar } from '#lib/design/table/seats.js';
	import type { Faction, PublicView, Standing } from '#lib/engine/briarwood.js';
	import { tooltip } from '#lib/design/tooltip.js';
	import { FACTION_SHORT, RULES, STANDING_NAME } from '../data.js';
	import { standingHelp } from '../explain.js';

	let { pub }: { pub: PublicView } = $props();
	const w = $derived(pub.vagabond!);
	const STEPS: Standing[] = ['wary', 'friendlyOne', 'friendlyTwo', 'allied'];
	const IDX: Partial<Record<Faction, number>> = { marquise: 0, eyrie: 1, alliance: 2 };
	const others = $derived(
		pub.players.flatMap((p, seat) => {
			const i = p.faction ? IDX[p.faction] : undefined;
			return i === undefined ? [] : [{ seat, f: p.faction!, at: w.standing[i], aided: w.aided[i] }];
		})
	);
</script>

{#snippet marker(o: (typeof others)[number])}
	{@const step = STEPS.indexOf(o.at)}
	<li class="marker" style:--c={seatVar(o.seat)} {@attach tooltip(standingHelp(o.at, o.aided))}>
		{FACTION_SHORT[o.f]}
		{#if o.aided && step >= 0 && step < 3}<span>{o.aided}/{RULES.aidCost[step]}</span>{/if}
	</li>
{/snippet}

<ol class="steps">
	{#each STEPS as s, i (s)}
		<li class="step">
			<span class="text-[0.65rem] text-ink-soft">
				{i ? `${RULES.aidCost[i - 1]} Aid · +${RULES.aidPoints[i - 1]}` : 'start'}
			</span>
			<b>{STANDING_NAME[s]}</b>
			<ul class="flex w-full flex-col gap-1">
				{#each others.filter((o) => o.at === s) as o (o.seat)}{@render marker(o)}{/each}
			</ul>
		</li>
	{/each}
</ol>
<p class="mt-1">
	<b>Allied:</b> each Aid scores {RULES.allyAidPoints}; their warriors may move and fight with you.
</p>
<div class="hostile">
	<b>Hostile</b>
	<ul class="flex flex-wrap gap-1">
		{#each others.filter((o) => o.at === 'hostile') as o (o.seat)}{@render marker(o)}{/each}
	</ul>
	<p>
		Entering their warriors costs an extra boots. Removing their pieces in battle scores 1 more.
	</p>
</div>

<style>
	.steps {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 0.25rem;
	}
	.step {
		display: flex;
		min-height: 5.5rem;
		flex-direction: column;
		align-items: center;
		gap: 0.2rem;
		border-radius: 0.5rem;
		background: var(--surface-2);
		padding: 0.25rem;
		text-align: center;
	}
	.marker {
		border-radius: 999px;
		border: 3px solid var(--c);
		background: var(--bw-card);
		color: var(--bw-card-ink);
		padding: 0 0.25rem;
		font-size: 0.65rem;
		font-weight: 700;
		line-height: 1.3rem;
	}
	.hostile {
		margin-top: 0.35rem;
		display: flex;
		flex-direction: column;
		gap: 0.2rem;
		border-radius: 0.5rem;
		border: 2px solid var(--danger);
		padding: 0.3rem 0.5rem;
	}
</style>
