<!--
	Emberholm's player aid: what each piece costs and is worth, the development cards, bonuses,
	bank trades, the 7 and (on the large island) paired turns. The numbers come from the engine's
	tables (`#lib/engine/emberholm.ts`), per island. In Ashfleet (`expansions`) the development cards
	give way to guards, improvements and the progress decks.
-->
<script lang="ts">
	import {
		SCENARIO_NAMES,
		SCENARIO_RULES,
		SHIPS,
		SHIP_COST,
		STAGES,
		type Goal,
		type Scenario
	} from '#lib/engine/tidewild.js';
	import {
		COSTS,
		DEV_NAMES,
		DEV_TEXT,
		EDITIONS,
		HAND_LIMIT,
		RESOURCE_NAMES,
		TERRAIN_NAMES,
		WIN_POINTS,
		YIELDS,
		type Dev,
		type Island,
		type Terrain
	} from '#lib/engine/emberholm.js';
	import Resource from './Resource.svelte';
	import {
		ABILITY,
		ASH_COSTS,
		ASH_EDITIONS,
		ASH_WIN_POINTS,
		FLEET_STEPS,
		HELD_LIMIT,
		PROGRESS_DECK,
		PROGRESS_NAMES,
		TRACK_GOOD,
		TRACK_NAMES,
		TRACKS
	} from '#lib/engine/ashfleet.js';

	let {
		island = 'standard',
		expansions = [],
		scenario = null,
		win = null
	}: {
		island?: Island;
		expansions?: string[];
		/** Tidewild's scenario, when it is on. */
		scenario?: Scenario | null;
		/** The points this table plays to (the engine's, which knows every module's say). */
		win?: number | null;
	} = $props();
	const ed = $derived(EDITIONS[island]);
	const isAsh = $derived(expansions.includes('ashfleet'));
	const isTide = $derived(expansions.includes('tidewild'));
	const winAt = $derived(win ?? (isAsh ? ASH_WIN_POINTS : WIN_POINTS));
	const tideRules = $derived(scenario ? SCENARIO_RULES[scenario] : null);
	/** T14–T17: what a scenario's goal is worth. */
	const GOAL_POINTS: Record<Goal, string> = {
		weavers: 'every 2 cloth from the looms is 1 point',
		kin: 'each kin you bring home is 1 point',
		works: `each stage of the works is 1 point, and finishing all ${STAGES} is 2 more`,
		keeps: 'each keep you take is 2 points'
	};
	const ASH_PIECES = [
		{ m: 'guard', name: 'Guard', note: '1, 2 or 3 strength' },
		{ m: 'promote', name: 'Promotion', note: 'once a turn' },
		{ m: 'activate', name: 'Activation', note: 'acts next turn' },
		{ m: 'palisade', name: 'Palisade', note: '+2 hand limit' }
	] as const;

	/** R1.8, R7.1: each player's supply (rules facts the views don't carry). */
	const PIECES = [
		{ m: 'road', name: 'Road', points: '–', supply: 15 },
		{ m: 'settlement', name: 'Settlement', points: '1', supply: 5 },
		{ m: 'city', name: 'City', points: '2', supply: 4 },
		{ m: 'card', name: 'Development card', points: 'relic 1', supply: null }
	] as const;
	/** R1.7: this island's development deck, in the engine's order. */
	const DECK = $derived((Object.keys(DEV_NAMES) as Dev[]).map((d) => [d, ed.devDeck[d]] as const));
	/** The terrains on this table's board (Tidewild adds veins; sea and mist yield nothing). */
	const TERRAINS = $derived(
		(Object.keys(TERRAIN_NAMES) as Terrain[]).filter(
			(t) => t !== 'sea' && t !== 'mist' && (isTide || t !== 'vein')
		)
	);
</script>

<div class="flex flex-col gap-6 text-sm">
	<section>
		<h3 class="font-semibold">Your turn</h3>
		<ol class="ref-steps mt-2">
			{#if isAsh}
				<li>Roll all three dice: the event die first, then production</li>
			{:else}
				<li>Roll: every hex with the number pays each settlement on it 1 card, each city 2</li>
			{/if}
			<li>Trade and build in any order{isAsh ? '' : '; play at most one development card'}</li>
			<li>End your turn</li>
		</ol>
		{#if isTide && scenario && tideRules}
			<p class="mt-2 text-xs text-ink-soft">
				{SCENARIO_NAMES[scenario]}: first to {winAt}.
			</p>
		{/if}
	</section>

	<section>
		<h3 class="font-semibold">Building costs</h3>
		<table class="ref-table mt-2">
			<thead>
				<tr>
					<th scope="col">Piece</th>
					<th scope="col" class="cost">Costs</th>
					<th scope="col">Points</th>
					<th scope="col">Each has</th>
				</tr>
			</thead>
			<tbody>
				{#each PIECES.filter((p) => !isAsh || p.m !== 'card') as p (p.m)}
					<tr>
						<th scope="row">{p.name}</th>
						<td class="cost">
							<span
								class="flex flex-wrap gap-0.5"
								aria-label={COSTS[p.m]
									.flatMap((n, r) => (n ? [`${n} ${RESOURCE_NAMES[r].toLowerCase()}`] : []))
									.join(', ')}
							>
								{#each COSTS[p.m] as n, r (r)}
									{#each Array(n) as _, i (i)}<Resource resource={r} size="sm" />{/each}
								{/each}
							</span>
						</td>
						<td>{p.points}</td>
						<td>{p.supply ?? '–'}</td>
					</tr>
				{/each}
				{#if isTide}
					<tr>
						<th scope="row">Ship</th>
						<td class="cost">
							<span class="flex flex-wrap gap-0.5">
								{#each SHIP_COST as n, r (r)}
									{#each Array(n) as _, i (i)}<Resource resource={r} size="sm" />{/each}
								{/each}
							</span>
						</td>
						<td>–</td>
						<td>{SHIPS}</td>
					</tr>
				{/if}
				{#if isAsh}
					{#each ASH_PIECES as p (p.m)}
						<tr>
							<th scope="row">{p.name}</th>
							<td class="cost">
								<span class="flex flex-wrap gap-0.5">
									{#each ASH_COSTS[p.m] as n, r (r)}
										{#each Array(n) as _, i (i)}<Resource resource={r} size="sm" />{/each}
									{/each}
								</span>
							</td>
							<td colspan="2" class="text-xs text-ink-soft">{p.note}</td>
						</tr>
					{/each}
				{/if}
			</tbody>
		</table>
		<p class="mt-2 text-xs text-ink-soft">
			A settlement needs your {isTide ? 'road or ship' : 'road'} to reach it and no building on the three
			corners next to it. A city replaces one of your settlements.
		</p>
	</section>

	{#if isAsh}
		<section>
			<h3 class="font-semibold">Improvements</h3>
			<ul class="mt-2 flex flex-col gap-1.5">
				{#each TRACKS as t (t)}
					<li class="flex items-start gap-2">
						<Resource resource={TRACK_GOOD[t]} size="sm" />
						<span>
							<span class="font-medium">{TRACK_NAMES[t]}</span>: level n costs n. Level 3: {ABILITY[
								t
							].name}.
						</span>
					</li>
				{/each}
			</ul>
			<p class="mt-2 text-xs text-ink-soft">
				First to level 4 takes the track's metropolis (+2); first to level 5 takes it over.
			</p>
		</section>

		<section>
			<h3 class="font-semibold">The fleet</h3>
			<ol class="ref-steps mt-2">
				<li>Each ship on the event die moves it a step; it lands on step {FLEET_STEPS}</li>
				<li>Fleet strength: every city on the island. Island strength: every active guard</li>
				<li>Fleet stronger: the weakest defenders each lose a city</li>
				<li>Island holds: the strongest takes a Shield (1 point); ties draw a progress card</li>
				<li>Then every guard stands down</li>
			</ol>
		</section>
	{/if}

	<section>
		<h3 class="font-semibold">Points</h3>
		<ul class="mt-2 flex flex-col gap-1.5">
			<li>
				{#if isTide}
					<span class="font-medium">Longest route</span>, 2 points: the first unbroken run of 5
					roads and ships, switching only at your own settlement or city. Someone else takes it only
					with a longer run.
				{:else}
					<span class="font-medium">Longest road</span>, 2 points: the first unbroken run of 5
					roads. Someone else takes it only with a longer run.
				{/if}
			</li>
			{#if isTide && tideRules}
				<li>
					<span class="font-medium">Landfall</span>, {tideRules.landfall}
					{tideRules.landfall === 1 ? 'point' : 'points'}: your first settlement on each island
					beyond your opening ones.
				</li>
				{#if tideRules.goal}
					<li>
						<span class="font-medium">{SCENARIO_NAMES[scenario as Scenario]}</span>: {GOAL_POINTS[
							tideRules.goal
						]}.
					</li>
				{/if}
			{/if}
			{#if isAsh}
				<li>
					<span class="font-medium">Metropolis</span> 2, <span class="font-medium">Shield</span> 1,
					<span class="font-medium">Charter and Press</span> 1 each, the
					<span class="font-medium">Factor</span> 1 while you hold it.
				</li>
				<li>
					<span class="font-medium">Win</span> with {winAt} points on your own turn.
				</li>
			{:else}
				<li>
					<span class="font-medium">Strongest watch</span>, 2 points: the first to play 3 knights.
					Someone else takes it only by playing more.
				</li>
				<li>
					<span class="font-medium">Win</span> with {winAt} points on your own turn, hidden relics included.
				</li>
			{/if}
		</ul>
	</section>

	{#if isAsh}
		<section>
			<h3 class="font-semibold">Progress cards</h3>
			<p class="mt-1 text-xs text-ink-soft">
				Three decks of 18. Hold at most {HELD_LIMIT}; play any number after your roll.
				{ASH_EDITIONS[island].perCommodity} of each commodity, {ASH_EDITIONS[island].shields} Shields.
			</p>
			<ul class="mt-2 flex flex-col gap-1">
				{#each TRACKS as t (t)}
					<li>
						<span class="font-medium">{TRACK_NAMES[t]}:</span>
						{PROGRESS_DECK.filter((p) => p.track === t)
							.map((p) => PROGRESS_NAMES[p.kind])
							.join(', ')}
					</li>
				{/each}
			</ul>
		</section>
	{:else}
		<section>
			<h3 class="font-semibold">Development cards</h3>
			<table class="ref-table mt-2">
				<tbody>
					{#each DECK as [d, n] (d)}
						<tr>
							<th scope="row" class="align-top">{DEV_NAMES[d]}</th>
							<td class="text-left! text-ink-soft">{DEV_TEXT[d]}</td>
							<td class="align-top">×{n}</td>
						</tr>
					{/each}
				</tbody>
			</table>
			<p class="mt-2 text-xs text-ink-soft">
				One card a turn, not one bought this turn. Relics count without being played.
			</p>
		</section>
	{/if}

	{#if ed.turns === 'paired'}
		<section>
			<h3 class="font-semibold">Paired turns (5–6 players)</h3>
			<ol class="ref-steps mt-2">
				<li>The player on turn rolls, trades and builds as usual</li>
				<li>
					{isAsh
						? 'Then the player three seats on takes a second turn: no roll and no trading with players, but everything else (bank trades, building, guards, improvements, progress cards)'
						: 'Then the player three seats on takes a second turn: no roll and no trading with players, but bank trades, building, buying and one card are fine'}
				</li>
				<li>Then the next player round the table rolls</li>
			</ol>
		</section>
	{/if}

	<section>
		<h3 class="font-semibold">Trading with the bank</h3>
		<ul class="mt-2 flex flex-col gap-1">
			<li><span class="font-semibold tabular-nums">4 : 1</span> any time on your turn</li>
			<li>
				<span class="font-semibold tabular-nums">3 : 1</span> with a building on an open landing
			</li>
			<li>
				<span class="font-semibold tabular-nums">2 : 1</span> in that resource, on its own landing
			</li>
		</ul>
	</section>

	<section>
		<h3 class="font-semibold">When a 7 is rolled</h3>
		<ol class="ref-steps mt-2">
			<li>Nothing yields</li>
			<li>Anyone holding more than {HAND_LIMIT} cards discards half, rounded down</li>
			<li>
				The roller moves the robber{isTide ? ' or the corsair' : ''} and takes a card from someone beside
				it{isAsh ? ' (only once the fleet has landed)' : ''}
			</li>
		</ol>
	</section>

	<section>
		<h3 class="font-semibold">What the land yields</h3>
		<p class="mt-1 text-xs text-ink-soft">
			{ed.hexes} hexes, {ed.perResource} cards of each resource in the bank to start.
		</p>
		<ul class="mt-2 grid grid-cols-1 gap-y-1.5 sm:grid-cols-2 sm:gap-x-4 lg:grid-cols-1">
			{#each TERRAINS as t (t)}
				{@const y = YIELDS[t]}
				<li class="flex items-center gap-2">
					{#if y !== null}<Resource resource={y} size="sm" />{:else}<span class="size-[26px]"
						></span>{/if}
					<span class="min-w-0 flex-1">{TERRAIN_NAMES[t]}</span>
					<span class="text-xs text-ink-soft">
						{y !== null ? RESOURCE_NAMES[y] : t === 'vein' ? 'any, your choice' : 'nothing'}
					</span>
				</li>
			{/each}
		</ul>
	</section>
</div>

<style>
	.cost {
		text-align: left;
	}
</style>
