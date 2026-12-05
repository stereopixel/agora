<!--
	The card over the board for the beat now playing (`beats.ts`): the hazard dice tumbling and
	landing, a contract's result with what each seat got and lost to hazard, a shipPart or crew card got or
	a hand hired, or an objective claimed.
-->
<script lang="ts">
	import BeatCard from '#lib/design/table/BeatCard.svelte';
	import SeatMark from '#lib/design/SeatMark.svelte';
	import type { Beat, Got } from './beats.js';
	import { hazardOf } from './beats.js';
	import { RULES, faceName, contract, shipPartDef } from './data.js';
	import Glyph from './Glyph.svelte';
	import HazardDie from './HazardDie.svelte';

	interface Props {
		beat: Beat;
		ms: number;
		me: number;
		name: (seat: number) => string;
		/** The dice still tumbling. */
		tumbling?: boolean;
	}
	let { beat, ms, me, name, tumbling = false }: Props = $props();
	const who = (s: number) => (s === me ? 'You' : name(s));
	const DID = {
		bought: ['buy', 'buys'],
		took: ['take on', 'takes on'],
		installed: ['install', 'installs'],
		hired: ['hire', 'hires']
	} as const;
	const cardName = (c: Got) =>
		'shipPart' in c
			? shipPartDef(c.shipPart).name
			: 'crew' in c
				? RULES.crew[c.crew].name
				: faceName(c.face);
	const cardText = (c: Got) =>
		'shipPart' in c ? shipPartDef(c.shipPart).text : 'crew' in c ? RULES.crew[c.crew].text : '';
</script>

<BeatCard {ms} width="min(22rem, 100%)">
	{#snippet children(still)}
		{#if beat.kind === 'roll'}
			{@const hazard = hazardOf(beat.dice)}
			<p class="text-sm font-semibold">
				{who(beat.seat)}
				{beat.seat === me ? 'roll' : 'rolls'} hazard
			</p>
			<div class="flex gap-2" class:tumble={tumbling && !still}>
				{#each beat.dice as d, i (i)}
					<span class="die" style:--i={i}>
						<HazardDie face={d} size={40} rolling={tumbling && !still} />
					</span>
				{/each}
			</div>
			<p class="text-sm tabular-nums" class:invisible={tumbling && !still}>
				{hazard === 0 ? 'No hazard' : `${hazard} hazard`}
			</p>
		{:else if beat.kind === 'result'}
			<p class="text-base font-semibold">
				{contract(beat.contract).name}
				<span class={beat.success ? 'ok' : 'bad'}>{beat.success ? 'done' : 'failed'}</span>
			</p>
			{@const rows = beat.rows.filter((r) => r.prestige || r.credits || r.lost)}
			{#if rows.length}
				<ul class="grid w-full gap-1 text-sm">
					{#each rows as r (r.seat)}
						<li class="flex items-center gap-2">
							<SeatMark seat={r.seat} size={10} />
							<span class="min-w-0 flex-1 truncate">{who(r.seat)}</span>
							{#if r.prestige}<span class="flex items-center gap-0.5 tabular-nums">
									+{r.prestige}<Glyph name="prestige" size={14} tone />
								</span>{/if}
							{#if r.credits}<span class="flex items-center gap-0.5 tabular-nums">
									+{r.credits}<Glyph name="credits" size={14} />
								</span>{/if}
							{#if r.lost}<span class="bad flex items-center gap-0.5 tabular-nums">
									−{r.lost}<Glyph name="prestige" size={14} /> hazard
								</span>{/if}
						</li>
					{/each}
				</ul>
			{/if}
		{:else if beat.kind === 'got'}
			<p class="flex items-center gap-1.5 text-sm font-semibold">
				<SeatMark seat={beat.seat} size={10} />
				{who(beat.seat)}
				{DID[beat.how][beat.seat === me ? 0 : 1]}
			</p>
			<p class="text-base font-semibold">{cardName(beat.card)}</p>
			{#if cardText(beat.card)}
				<p class="text-center text-xs text-ink-soft">{cardText(beat.card)}</p>
			{/if}
			{#if beat.cost}
				<p class="bad flex items-center gap-1 text-sm tabular-nums">
					−{beat.cost}<Glyph name="credits" size={14} /> Credits
				</p>
			{/if}
		{:else}
			<p class="flex items-center gap-1.5 text-sm font-semibold">
				<Glyph name="prestige" size={16} tone />
				{who(beat.seat)}
				{beat.seat === me ? 'claim' : 'claims'} an objective
			</p>
			<p class="text-sm">{RULES.objectives[beat.objective]?.name}</p>
		{/if}
	{/snippet}
</BeatCard>

<style>
	.ok {
		color: var(--good);
	}
	.bad {
		color: var(--danger);
	}
	.tumble .die {
		animation: tumble 0.35s ease-in-out infinite alternate;
		animation-delay: calc(var(--i) * 60ms);
	}
	@keyframes tumble {
		from {
			transform: translateY(-4px) rotate(-18deg);
		}
		to {
			transform: translateY(3px) rotate(16deg);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.tumble .die {
			animation: none;
		}
	}
</style>
