<!--
	The card over the board for the beat now playing (`beats.ts`, M16): hazard dice rolled through
	shared `DiceRoll` (`--dw-hazard`), contract result with painted Prestige/Credits tokens,
	purchased/installed/hired card, or claimed objective.
-->
<script lang="ts">
	import BeatCard from '#lib/design/table/BeatCard.svelte';
	import SeatMark from '#lib/design/SeatMark.svelte';
	import DiceRoll from '#lib/fx/DiceRoll.svelte';
	import type { Beat, Got } from './beats.js';
	import { hazardOf } from './beats.js';
	import { RULES, faceName, contract, shipPartDef } from './data.js';
	import { paint } from './paint.js';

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
			<DiceRoll
				dice={beat.dice.map((value) => ({ value, seat: null, token: '--dw-hazard' }))}
				faces="root"
				{still}
				sound={false}
			/>
			<p class="text-sm num" class:invisible={tumbling && !still}>
				{hazard === 0 ? 'No hazard' : `${hazard} hazard`}
			</p>
		{:else if beat.kind === 'result'}
			<p class="text-base font-bold">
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
							{#if r.prestige}
								<span class="flex items-center gap-0.5 num">
									+{r.prestige}<img src={paint.prestige()} alt="" class="size-4 object-contain" />
								</span>
							{/if}
							{#if r.credits}
								<span class="flex items-center gap-0.5 num">
									+{r.credits}<img src={paint.credits()} alt="" class="size-4 object-contain" />
								</span>
							{/if}
							{#if r.lost}
								<span class="bad flex items-center gap-0.5 num">
									−{r.lost}<img src={paint.prestige()} alt="" class="size-4 object-contain" /> hazard
								</span>
							{/if}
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
			<p class="text-base font-bold">{cardName(beat.card)}</p>
			{#if cardText(beat.card)}
				<p class="text-center text-xs text-ink-soft">{cardText(beat.card)}</p>
			{/if}
			{#if beat.cost}
				<p class="bad flex items-center gap-1 text-sm num">
					−{beat.cost}<img src={paint.credits()} alt="" class="size-4 object-contain" /> Credits
				</p>
			{/if}
		{:else}
			<p class="flex items-center gap-1.5 text-sm font-semibold">
				<img src={paint.prestige()} alt="" class="size-4 object-contain" />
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
</style>
