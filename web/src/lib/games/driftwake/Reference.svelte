<!--
	Driftwake's Play page (M16 rulebook): show first, read second. The turn as `StepCards` (with
	the live phase lit from `track.ts`), what scores as `PointCards`, then the engine's action
	card, hazard die, hired hand, solo rank, ship part, crew and objective tables.
-->
<script lang="ts">
	import StepCards, { type Step } from '#lib/design/rulebook/StepCards.svelte';
	import PointCards from '#lib/design/rulebook/PointCards.svelte';
	import type { PhaseName } from '#lib/engine/driftwake.js';
	import CardFace from './CardFace.svelte';
	import Glyph from './Glyph.svelte';
	import HazardDie from './HazardDie.svelte';
	import { CREW_BASE, KINDS, KIND_NAME, KIND_TEXT, MAKER_NAME, RULES, reqOfKind } from './data.js';
	import { paint } from './paint.js';
	import { cssUrl, useArt } from '#lib/skins/art.js';
	import { PLAY_STEPS, SCORE_POINTS, type ScorePic } from './reference.js';
	import { turnTrack } from './track.js';

	const art = useArt('driftwake');

	interface Props {
		phase?: PhaseName;
	}
	let { phase }: Props = $props();

	const track = $derived(phase ? turnTrack(phase) : []);
	const steps = $derived<Step[]>(
		PLAY_STEPS.map(([title, text], i) => ({
			title,
			text,
			state: track[i]?.state
		}))
	);

	const count = (list: [string, number][], k: string) => list.find(([x]) => x === k)?.[1] ?? 0;
	const sortedShipParts = [...RULES.shipParts].sort(
		(a, b) => a.cost - b.cost || a.name.localeCompare(b.name)
	);
	const sortedCrew = [...RULES.crew].sort(
		(a, b) => a.cost - b.cost || a.name.localeCompare(b.name)
	);
	const faces = RULES.dieFaces.join(', ');
</script>

{#snippet scoreArt(pic: ScorePic)}
	{#if pic === 'prestige'}
		<img src={paint.prestige()} alt="" class="tok-big" />
	{:else if pic === 'objective'}
		<img src={paint.leader()} alt="" class="tok-big" />
	{:else if pic === 'hazard'}
		<div class="row">
			<HazardDie face={2} size={32} />
			<HazardDie face={1} size={32} />
		</div>
	{:else}
		<div class="row">
			<img src={paint.credits()} alt="" class="tok-md" />
			<img src={paint.maker('halcyon')} alt="" class="tok-md" />
		</div>
	{/if}
{/snippet}

<div class="rules dw-rules" style:--dw-deck={cssUrl(paint.deck(art()))}>
	<section>
		<h3>One turn</h3>
		<StepCards {steps}>
			{#snippet art(i)}
				{#if i === 0}
					<img src={paint.contract('haul')} alt="" class="banner-pic" />
				{:else if i === 1}
					<div class="row">
						<img src={paint.shipPawn(0)} alt="" class="tok-md" />
						<img src={paint.shipPawn(1)} alt="" class="tok-md" />
					</div>
				{:else if i === 2}
					<div class="fan">
						<div class="mini-card"><CardFace face={0} /></div>
						<div class="mini-card"><CardFace face={1} /></div>
					</div>
				{:else if i === 3}
					<div class="row">
						<img src={paint.maker('kestrel')} alt="" class="tok-md" />
						<div class="mini-card"><CardFace face={CREW_BASE} /></div>
					</div>
				{:else}
					<img src={paint.prestige()} alt="" class="tok-big" />
				{/if}
			{/snippet}
		</StepCards>
	</section>

	<section>
		<h3>What scores</h3>
		<PointCards items={SCORE_POINTS}>
			{#snippet art(i)}
				{@render scoreArt(SCORE_POINTS[i].pic)}
			{/snippet}
		</PointCards>
	</section>

	<section>
		<h3>Action cards</h3>
		<table class="ref-table mt-2">
			<thead>
				<tr><th>Card</th><th>Does</th><th>Start</th><th>Supply</th></tr>
			</thead>
			<tbody>
				{#each KINDS as k (k)}
					<tr>
						<th scope="row">
							<span class="flex items-center gap-1.5">
								<Glyph name={reqOfKind(k) ?? 'miss'} size={14} tone />{KIND_NAME[k]}
							</span>
						</th>
						<td>{KIND_TEXT[k]}</td>
						<td class="num">{count(RULES.startDeck, k)}</td>
						<td class="num">{count(RULES.supply, k)}</td>
					</tr>
				{/each}
			</tbody>
		</table>
		<p class="mt-1 text-xs text-ink-soft">
			Every card played costs 1 Action; you start each contract with 1. Card effects apply only to
			the player who played them, and ship parts work whether you lead or join as an ally. You start
			with
			{RULES.startCredits} Credits and draw up to {RULES.hand} cards ({RULES.wideHand} with Wide Rack).
		</p>
	</section>

	<section>
		<h3>Hazard dice</h3>
		<p class="mt-1">
			Faces <span class="num">{faces}</span>. Each hazard not blocked by a Shield (or negated) costs
			its holder 1 Prestige, success or not.
		</p>
	</section>

	{#if RULES.mercDeck.length}
		<section>
			<h3>Hired hands (two players, solo)</h3>
			<p class="mt-1">
				Only the Mission Leader hires, paying from their share of the contract (nothing if it
				fails): a crew card costs 1 Prestige and triggers its ability; an action card costs 1 Credit
				plus 1 for each hired hand already used this round and counts toward requirements only (no
				Actions, draws, or blocking). Hired hands take no Action.
			</p>
		</section>
	{/if}

	<section>
		<h3>Solo ranks</h3>
		<table class="ref-table mt-2">
			<tbody>
				{#each RULES.soloRanks as [rank, at] (rank)}
					<tr><th scope="row">{rank}</th><td class="num">{at}+</td></tr>
				{/each}
			</tbody>
		</table>
		<p class="mt-1 text-xs text-ink-soft">
			Score after {RULES.soloRounds} rounds: Prestige ×10, plus Credits and the cost of your ship parts
			and crew.
		</p>
	</section>

	<section>
		<h3>Ship Parts</h3>
		<ul class="ref-list mt-2">
			{#each sortedShipParts as m (m.id)}
				<li>
					<b>{m.name}</b>
					<span class="text-ink-soft">
						· {MAKER_NAME[m.maker]} · {m.cost}{#if m.adds.length}
							· Adds {m.adds.map((k) => KIND_NAME[k]).join(', ')}{/if}
					</span><br />{m.text}
				</li>
			{/each}
		</ul>
	</section>

	<section>
		<h3>Crew</h3>
		<ul class="ref-list mt-2">
			{#each sortedCrew as c (c.id)}
				<li>
					<b>{c.name}</b>
					<span class="text-ink-soft">· {c.role} · {MAKER_NAME[c.maker]} · {c.cost}</span><br
					/>{c.text}
				</li>
			{/each}
		</ul>
	</section>

	<section>
		<h3>Objectives</h3>
		<ul class="ref-list mt-2">
			{#each RULES.objectives as a (a.id)}
				<li><b>{a.name}</b>: {a.text}</li>
			{/each}
		</ul>
	</section>
</div>

<style>
	.dw-rules {
		--rb-pic: var(--dw-deck) center / 220px repeat;
		max-width: 58em;
	}
	.banner-pic {
		width: 6.4rem;
		height: 3.8rem;
		border-radius: 0.4rem;
		object-fit: cover;
		box-shadow: 0 2px 6px rgb(0 0 0 / 0.45);
	}
	.tok-big {
		height: 3.4rem;
		width: auto;
		object-fit: contain;
		filter: drop-shadow(0 2px 4px rgb(0 0 0 / 0.45));
	}
	.tok-md {
		height: 2.4rem;
		width: auto;
		object-fit: contain;
		filter: drop-shadow(0 2px 4px rgb(0 0 0 / 0.45));
	}
	.row {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.45rem;
	}
	.fan {
		display: flex;
		align-items: center;
		justify-content: center;
	}
	.mini-card {
		width: 3rem;
	}
	.fan .mini-card + .mini-card {
		margin-left: -0.75rem;
		transform: rotate(7deg);
	}
	.ref-list {
		display: grid;
		gap: 0.5rem;
	}
</style>
