<!--
	Taproom's Play page: show first, read second. The evening as `StepCards` (with
	the live phase lit from `track.ts`), what scores as `PointCards`, then visual cost, tile upgrade
	& Monastery milestone tables. Numbers come from `rules.json`.
-->
<script lang="ts">
	import StepCards, { type Step } from '#lib/design/rulebook/StepCards.svelte';
	import PointCards from '#lib/design/rulebook/PointCards.svelte';
	import { KIND_NAME, TILE_NAME, type PhaseName } from '#lib/engine/taproom.js';
	import CardFace from './CardFace.svelte';
	import Amount from './Amount.svelte';
	import Die from './Die.svelte';
	import { RULES, STAFF_TEXT, TILE_TEXT, bonusText } from './data.js';
	import { paint } from './paint.js';
	import { PLAY_STEPS, SCORE_POINTS, type ScorePic } from './reference.js';
	import { eveningTrack } from './track.js';
	import { cssUrl, useArt } from '#lib/skins/art.js';

	const art = useArt('taproom');

	interface Props {
		phase?: PhaseName;
	}
	let { phase }: Props = $props();

	const track = $derived(phase ? eveningTrack(phase) : []);
	const steps = $derived<Step[]>(
		PLAY_STEPS.map(([title, text], i) => ({
			title,
			text,
			state: track[i]?.state
		}))
	);
</script>

{#snippet scoreArt(pic: ScorePic)}
	{#if pic === 'noble'}
		<CardFace face={RULES.noble.face} width={60} />
	{:else if pic === 'guest'}
		<CardFace face={RULES.guestBase + 3} width={60} />
	{:else if pic === 'table'}
		<div class="fan">
			<CardFace kind="table" width={50} />
			<CardFace kind="brewer" width={50} />
		</div>
	{:else if pic === 'server'}
		<div class="fan">
			<CardFace kind="server" width={50} />
			<CardFace kind="dishwasher" width={50} />
		</div>
	{:else}
		<div class="fan">
			<CardFace face={RULES.regular2} width={50} />
			<CardFace kind="barback" width={50} />
		</div>
	{/if}
{/snippet}

<div class="rules tp-rules" style:--tp-rules-floor={cssUrl(paint.floor(art()))}>
	<section>
		<h3>One evening</h3>
		<StepCards {steps}>
			{#snippet art(i)}
				{#if i === 0}
					<img class="moon-art" src={paint.moon()} alt="" />
				{:else if i === 1}
					<div class="fan">
						<CardFace face={RULES.regular2} width={74} />
						<CardFace face={RULES.noble.face} width={74} />
					</div>
				{:else if i === 2}
					<div class="dice-row">
						<Die value={2} size={34} />
						<Die value={5} size={34} />
						<Die value={6} seat={0} size={34} />
					</div>
				{:else if i === 3}
					<div class="dice-row">
						<Die value={4} size={34} boost={1} />
						<Die value={1} size={34} />
					</div>
				{:else}
					<div class="dice-row">
						<Amount of="thaler" n={4} size={30} />
						<Amount of="beer" n={3} size={30} />
					</div>
				{/if}
			{/snippet}
		</StepCards>
		<p class="note">
			After <b>{RULES.turns} evenings</b>, every card you own scores its points. A tie goes to the
			most Thalers and Beer kept.
		</p>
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
		<h3>Tavern cards</h3>
		<table class="ref-table">
			<thead>
				<tr>
					<th scope="col">Card</th>
					<th scope="col">Cost</th>
					<th scope="col">Points</th>
					<th scope="col">When drawn</th>
				</tr>
			</thead>
			<tbody>
				{#each RULES.tavern as t (t.kind)}
					<tr>
						<th scope="row">{KIND_NAME[t.kind]}</th>
						<td class="num"><Amount of="thaler" n={t.cost} size={22} /></td>
						<td class="num"><Amount of="point" n={t.vp} size={22} /></td>
						<td>{STAFF_TEXT[t.kind]}</td>
					</tr>
				{/each}
			</tbody>
		</table>
		<p class="soft">One of each kind an evening. They go on top of your deck.</p>
	</section>

	<section>
		<h3>Improve a tile</h3>
		<p class="soft">Each one you pay for also puts a Noble worth 10 points on top of your deck.</p>
		<table class="ref-table">
			<thead>
				<tr>
					<th scope="col">Tile</th>
					<th scope="col">Cost</th>
					<th scope="col">Then it</th>
					<th scope="col">Cheaper by</th>
				</tr>
			</thead>
			<tbody>
				{#each RULES.tiles as t (t.tile)}
					<tr>
						<th scope="row">{TILE_NAME[t.tile]}</th>
						<td class="num"><Amount of="thaler" n={t.cost} size={22} /></td>
						<td>{TILE_TEXT[t.tile].better}</td>
						<td>
							{#if t.discount}
								<span class="num">−{t.discount.each}</span> for each {KIND_NAME[t.discount.kind]} card
								drawn and given back
							{:else}
								<span class="soft">—</span>
							{/if}
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</section>

	<section>
		<h3>Nobles, Counter Guests and the Monastery</h3>
		<p>
			<b>Nobles</b>, while you serve:
			{#each RULES.nobleCosts as c, i (i)}
				{#if i > 0}
					·
				{/if}<b class="num">{i + 1}</b> for <b class="num">{c}</b> Beer
			{/each}
		</p>
		<p>
			<b>Counter Guests:</b> one leaves to draw your guests again, or to move 1 Monastery space.
			<b>Overnight</b> you keep 2 Thalers and 2 Beer, 5 with the Safe or Beer Storage improved.
		</p>
		<ul class="plain milestones">
			{#each RULES.monastery as b, n (n)}
				{#if b.type !== 'none'}
					<li><b class="num">{n}</b> <span>{bonusText(b)}</span></li>
				{/if}
			{/each}
		</ul>
	</section>
</div>

<style>
	.tp-rules {
		--rb-pic: var(--tp-rules-floor) center / 240px repeat;
		max-width: 58em;
	}
	.moon-art {
		height: 5.5rem;
		width: auto;
		filter: drop-shadow(0 2px 4px rgb(0 0 0 / 0.45));
	}
	.fan {
		display: flex;
		align-items: center;
		justify-content: center;
	}
	.fan :global(.card + .card) {
		margin-left: -0.6rem;
		transform: rotate(7deg);
	}
	.dice-row {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.4rem;
	}
	.note,
	.soft {
		margin-top: 0.5rem;
		font-size: 0.875rem;
		color: var(--ink-soft);
	}
	.milestones {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(11rem, 1fr));
		gap: 0.4rem;
		margin-top: 0.6rem;
	}
	.milestones li {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.35rem 0.6rem;
		border-radius: 0.5rem;
		background: var(--surface-2);
		font-size: 0.875rem;
	}
	.milestones b {
		min-width: 1.5rem;
		text-align: center;
		border-radius: 0.35rem;
		background: var(--surface);
		padding: 0.1rem 0.25rem;
	}
</style>
