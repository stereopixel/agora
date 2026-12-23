<!--
	Emberholm's quick reference, the Play page of its rulebook: the turn as three picture cards (its
	step lit as in the turn bar), what scores, then what each piece costs, the bank's rates and the
	7. The lists come from `reference.ts`, the numbers from the engine's tables. The rules themselves
	are the Learn page (HowToPlay). With Ashfleet (`ash`) the turn rolls three dice and the fleet gets
	a section; with Tidewild (`tide`, its scenario) ships, landfall and its goal join the lists and
	the sea gets a section (`tidewild/TidePlay.svelte`).
-->
<script lang="ts">
	import type { TrackPhase } from '#lib/design/table/PhaseTrack.svelte';
	import StepCards, { type Step } from '#lib/design/rulebook/StepCards.svelte';
	import PointCards from '#lib/design/rulebook/PointCards.svelte';
	import { HAND_LIMIT, WIN_POINTS } from '#lib/engine/emberholm.js';
	import { ASH_WIN_POINTS, FLEET_STEPS } from '#lib/engine/ashfleet.js';
	import type { Scenario } from '#lib/engine/tidewild.js';
	import { useArt } from '#lib/skins/art.js';
	import HexThumb from './HexThumb.svelte';
	import PayCards from './PayCards.svelte';
	import TidePlay from './tidewild/TidePlay.svelte';
	import { paint } from './paint.js';
	import { ASH_STEPS, STEPS, buildsFor, pointsFor, type Pic } from './reference.js';

	interface Props {
		/** The turn bar's steps on your turn (`stepsOf`); empty otherwise. */
		track?: TrackPhase[];
		seat?: number;
		/** Ashfleet is on. */
		ash?: boolean;
		/** Tidewild's scenario, when it is on. */
		tide?: Scenario | null;
		/** The points to win at this table (a scenario sets its own). */
		win?: number | null;
	}
	let { track = [], seat = 0, ash = false, tide = null, win = null }: Props = $props();
	const artRoot = useArt('emberholm');
	const sea = $derived(`url('${paint.sea(artRoot())}')`);

	const steps = $derived<Step[]>(
		(ash ? ASH_STEPS : STEPS).map(([title, text], i) => {
			const t = track.length === 3 ? track[i] : undefined;
			return { title, text, state: t?.state };
		})
	);
	const points = $derived(pointsFor(ash, tide));
	const builds = $derived(buildsFor(ash, tide));
	const winAt = $derived(win ?? (ash ? ASH_WIN_POINTS : WIN_POINTS));
	/** Each goal's spot on the board. */
	const GOAL_PART = { weavers: 'loom', kin: 'kin', works: 'works-5', keeps: 'keep' } as const;
</script>

{#snippet card(name: string)}
	<img class="card" src={paint.card(artRoot(), name)} alt="" />
{/snippet}

{#snippet pic(p: Pic)}
	{#if p === 'settlement'}
		<HexThumb terrain="pasture" buildings={[{ corner: 1, seat }]} size="6.6em" />
	{:else if p === 'city'}
		<HexThumb terrain="hills" buildings={[{ corner: 1, seat, city: true }]} size="6.6em" />
	{:else if p === 'road'}
		<HexThumb
			terrain="forest"
			roads={[0, 1, 2, 3, 4].map((side) => ({ side, seat }))}
			size="6.6em"
		/>
	{:else if p === 'metro'}
		<img class="piece" src={paint.piece(artRoot(), 'metro-politics', seat)} alt="" />
	{:else if p === 'shield' || p === 'factor'}
		<img class="piece" src={paint.part(artRoot(), p)} alt="" />
	{:else if p === 'knight' || p === 'relic'}
		{@render card(p)}
	{:else if p === 'landfall'}
		<img class="piece" src={paint.piece(artRoot(), 'ship', seat)} alt="" />
	{:else}
		<img class="piece" src={paint.part(artRoot(), GOAL_PART[p])} alt="" />
	{/if}
{/snippet}

<div class="rules eh-rules" style:--eh-sea={sea}>
	<section>
		<h3>Your turn</h3>
		<StepCards {steps}>
			{#snippet art(i)}
				{#if i === 0 && ash}
					<div class="faces">
						<img src={paint.part(artRoot(), 'event-ship')} alt="" />
						<img src={paint.part(artRoot(), 'event-trade')} alt="" />
						<img src={paint.part(artRoot(), 'event-science')} alt="" />
					</div>
				{:else if i === 0}
					<HexThumb terrain="fields" token={8} buildings={[{ corner: 1, seat }]} size="8.6em" />
					<span class="gain num">+1</span>
				{:else if i === 1 && ash}
					<div class="fan">
						{@render card('paper')}{@render card('convoy')}{@render card('cloth')}
					</div>
				{:else if i === 1}
					<div class="fan">
						{@render card('lumber')}{@render card('brick')}{@render card('knight')}
					</div>
				{:else}
					<HexThumb
						terrain="forest"
						hex={1}
						buildings={[{ corner: 1, seat }]}
						roads={[{ side: 0, seat }]}
						size="8.6em"
					/>
				{/if}
			{/snippet}
		</StepCards>
		<p class="note">
			First to <b>{winAt} points on their own turn</b> wins.
		</p>
	</section>

	<section>
		<h3>Points</h3>
		<PointCards items={points}>
			{#snippet art(i)}
				{@render pic(points[i].pic)}
			{/snippet}
		</PointCards>
	</section>

	{#if ash}
		<section>
			<h3>The fleet</h3>
			<img class="lane" src={paint.fleetLane(artRoot())} alt="" />
			<ul>
				<li>Each ship on the event die moves it a step; on the {FLEET_STEPS}th it lands</li>
				<li>Fleet strength: every city on the island. Island strength: every active guard</li>
				<li>
					Fleet stronger: the weakest defenders each lose a city. Island holds: the strongest takes
					a Shield
				</li>
			</ul>
		</section>
	{/if}

	{#if tide}<TidePlay scenario={tide} {seat} />{/if}

	<section>
		<h3>Building costs</h3>
		<ul class="plain builds">
			{#each builds as b (b.name)}
				<li>
					<span><b>{b.name}</b><span class="soft">{b.note}</span></span>
					<!-- the same cards as in Build, all of them yours -->
					<PayCards cost={b.cost} have={b.cost} />
				</li>
			{/each}
		</ul>
	</section>

	<section>
		<h3>Trading with the bank</h3>
		<ul>
			<li><b>4 : 1</b> always</li>
			<li><b>3 : 1</b> from a building on an open harbour</li>
			<li><b>2 : 1</b> for that harbour's resource</li>
			{#if ash}<li>Commodities: <b>4 : 1</b>, or <b>3 : 1</b> on an open harbour</li>{/if}
		</ul>
	</section>

	<section>
		<h3>Rolling a 7</h3>
		<ul>
			<li>Nothing pays</li>
			<li>Over {HAND_LIMIT} cards: discard half</li>
			<li>
				Move the robber{tide ? ' or the corsair' : ''}, steal a card from someone beside it{ash
					? ' (with Ashfleet, only once the fleet has landed)'
					: ''}
			</li>
		</ul>
	</section>
</div>

<style>
	.eh-rules {
		--rb-pic: var(--eh-sea) center / 12em repeat;
		max-width: 58em;
	}
	.eh-rules :global(.pic) {
		position: relative;
	}
	.gain {
		position: absolute;
		top: 0.4em;
		right: 0.6em;
		font-size: 1.4em;
		color: var(--on-plate);
		text-shadow: 0 2px 4px rgb(0 0 0 / 0.8);
	}
	.card {
		height: 6.2em;
		aspect-ratio: 2 / 3;
		border-radius: 0.35em;
		box-shadow: 0 2px 6px rgb(0 0 0 / 0.4);
	}
	.fan {
		display: flex;
	}
	.fan .card:nth-child(1) {
		transform: rotate(-8deg) translateX(0.6em);
	}
	.fan .card:nth-child(3) {
		transform: rotate(8deg) translateX(-0.6em);
	}
	.fan .card:nth-child(2) {
		position: relative;
		z-index: 1;
	}
	.faces {
		display: flex;
		gap: 0.3em;
	}
	.faces img {
		width: 3em;
		height: 3em;
	}
	.piece {
		height: 5em;
		width: auto;
	}
	.lane {
		width: 100%;
		max-width: 36em;
		border-radius: 0.4em;
		margin-bottom: 0.6em;
	}
	.note {
		margin-top: 0.85em;
		color: var(--ink-soft);
	}
	.builds {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 19em), 1fr));
		gap: 0.6em;
	}
	.builds li {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75em;
		padding: 0.5em 0.7em;
		border: 2px solid var(--ink);
		border-radius: 0.6em;
	}
	.soft {
		display: block;
		font-size: 0.88em;
		color: var(--ink-soft);
	}
</style>
