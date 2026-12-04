<!--
	The card over the board for the beat now playing (`beats.ts`): the peril dice tumbling and
	landing, a job's result with what each seat got and lost to peril, a module or crew card got or
	a hand hired, or an ambition claimed.
-->
<script lang="ts">
	import BeatCard from '#lib/design/table/BeatCard.svelte';
	import SeatMark from '#lib/design/SeatMark.svelte';
	import type { Beat, Got } from './beats.js';
	import { perilOf } from './beats.js';
	import { RULES, faceName, job, moduleDef } from './data.js';
	import Glyph from './Glyph.svelte';
	import PerilDie from './PerilDie.svelte';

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
		'module' in c
			? moduleDef(c.module).name
			: 'crew' in c
				? RULES.crew[c.crew].name
				: faceName(c.face);
	const cardText = (c: Got) =>
		'module' in c ? moduleDef(c.module).text : 'crew' in c ? RULES.crew[c.crew].text : '';
</script>

<BeatCard {ms} width="min(22rem, 100%)">
	{#snippet children(still)}
		{#if beat.kind === 'roll'}
			{@const peril = perilOf(beat.dice)}
			<p class="text-sm font-semibold">
				{who(beat.seat)}
				{beat.seat === me ? 'roll' : 'rolls'} peril
			</p>
			<div class="flex gap-2" class:tumble={tumbling && !still}>
				{#each beat.dice as d, i (i)}
					<span class="die" style:--i={i}>
						<PerilDie face={d} size={40} rolling={tumbling && !still} />
					</span>
				{/each}
			</div>
			<p class="text-sm tabular-nums" class:invisible={tumbling && !still}>
				{peril === 0 ? 'No peril' : `${peril} peril`}
			</p>
		{:else if beat.kind === 'result'}
			<p class="text-base font-semibold">
				{job(beat.job).name}
				<span class={beat.success ? 'ok' : 'bad'}>{beat.success ? 'done' : 'failed'}</span>
			</p>
			{@const rows = beat.rows.filter((r) => r.renown || r.scrip || r.lost)}
			{#if rows.length}
				<ul class="grid w-full gap-1 text-sm">
					{#each rows as r (r.seat)}
						<li class="flex items-center gap-2">
							<SeatMark seat={r.seat} size={10} />
							<span class="min-w-0 flex-1 truncate">{who(r.seat)}</span>
							{#if r.renown}<span class="flex items-center gap-0.5 tabular-nums">
									+{r.renown}<Glyph name="renown" size={14} tone />
								</span>{/if}
							{#if r.scrip}<span class="flex items-center gap-0.5 tabular-nums">
									+{r.scrip}<Glyph name="scrip" size={14} />
								</span>{/if}
							{#if r.lost}<span class="bad flex items-center gap-0.5 tabular-nums">
									−{r.lost}<Glyph name="renown" size={14} /> peril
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
					−{beat.cost}<Glyph name="scrip" size={14} /> Scrip
				</p>
			{/if}
		{:else}
			<p class="flex items-center gap-1.5 text-sm font-semibold">
				<Glyph name="renown" size={16} tone />
				{who(beat.seat)}
				{beat.seat === me ? 'claim' : 'claims'} an ambition
			</p>
			<p class="text-sm">{RULES.ambitions[beat.ambition]?.name}</p>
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
