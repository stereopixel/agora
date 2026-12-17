<!-- Briarwood's player aid: tracks, turn steps and battle, from the engine's tables. -->
<script lang="ts">
	import StepCards, { type Step } from '#lib/design/rulebook/StepCards.svelte';
	import type { TrackPhase } from '#lib/design/table/PhaseTrack.svelte';
	import PixelSprite from '#lib/games/PixelSprite.svelte';
	import { useArt } from '#lib/skins/art.js';
	import {
		CHARACTER,
		CHARACTERS,
		COLUMN_NAME,
		ITEM_LIMIT,
		LORDS,
		LORD_NAME,
		LORD_TEXT,
		RULES,
		STANDING_NAME,
		WORKS,
		WORKS_NAME
	} from './data.js';
	import { ART } from './px.js';
	import { paint } from './board/woodsArt.js';

	/** The turn bar's phases on a turn being played (`turnTrack`); empty otherwise. */
	let { track = [], seat = 0 }: { track?: TrackPhase[]; seat?: number } = $props();
	const art = useArt('briarwood');
	const ground = $derived(`url('${paint.tile(art(), 'ground')}') center / 9em repeat`);

	const TURN: [string, string][] = [
		['Dawn', 'Your faction’s upkeep.'],
		['Day', 'Craft, then take your faction’s actions.'],
		['Dusk', `Score, draw, then discard down to ${RULES.handLimit}.`]
	];
	const turn = $derived<Step[]>(
		TURN.map(([title, text], i) => {
			const t = track.length === 3 ? track[i] : undefined;
			return {
				title,
				text,
				state: t?.state === 'now' ? 'now' : t?.state === 'done' ? 'done' : undefined
			};
		})
	);
	const BATTLE: Step[] = [
		{
			title: 'Ambush',
			text: 'The defender may ambush (two hits at once); the attacker may foil it.'
		},
		{
			title: 'Roll',
			text: 'Two dice (0–3): the attacker deals the higher, the defender the lower.'
		},
		{
			title: 'Hits',
			text: 'Capped by your warriors there; a defender with none takes one more.'
		},
		{
			title: 'Losses',
			text: 'Warriors go first, then buildings and tokens; each of those removed scores 1.'
		}
	];
	const TURN_PIC = ['timber', 'cat', 'card-fox'];
	const BATTLE_PIC = ['emblem-ambush', 'item-sword', 'cat', 'sawmill'];
</script>

{#snippet pic(id: string)}
	<PixelSprite art={ART} {id} {seat} fit={id.startsWith('card') ? 140 : 100} />
{/snippet}

<div class="rules flex flex-col gap-6 text-sm" style:--rb-pic={ground}>
	<section>
		<h3 class="font-semibold">Every turn</h3>
		<StepCards steps={turn}>
			{#snippet art(i)}{@render pic(TURN_PIC[i])}{/snippet}
		</StepCards>
		<p class="text-xs text-ink-soft">First to {RULES.winPoints} points wins at once.</p>
		<p class="mt-1 text-xs text-ink-soft">
			Dominance (three or more players, {RULES.dominancePoints}+ points): stop scoring; win by
			ruling three glades of the card's suit, or two opposite corners for a Bird card, at the start
			of your Dawn.
		</p>
	</section>
	<section>
		<h3 class="font-semibold">Battle</h3>
		<StepCards steps={BATTLE}>
			{#snippet art(i)}{@render pic(BATTLE_PIC[i])}{/snippet}
		</StepCards>
	</section>
	<section>
		<h3 class="font-semibold">Marquise: building tracks</h3>
		<table class="ref-table mt-2">
			<thead>
				<tr>
					<th>Building</th>{#each RULES.worksCost as _, i (i)}<th>{i + 1}</th>{/each}
				</tr>
			</thead>
			<tbody>
				<tr>
					<th scope="row">Timber</th>
					{#each RULES.worksCost as c, i (i)}<td>{c}</td>{/each}
				</tr>
				{#each WORKS as w, k (w)}
					<tr>
						<th scope="row">{WORKS_NAME[w]} points</th>
						{#each RULES.worksPoints[k] as p, i (i)}<td>{p}</td>{/each}
					</tr>
				{/each}
			</tbody>
		</table>
		<p class="mt-1 text-xs text-ink-soft">
			Lodges {RULES.lodgeDraws.join(' and ')} on the board each add a card at Dusk.
		</p>
	</section>
	<section>
		<h3 class="font-semibold">Eyrie: eyries</h3>
		<table class="ref-table mt-2">
			<thead>
				<tr>
					<th>On the board</th>{#each RULES.eyriePoints as _, i (i)}<th>{i + 1}</th>{/each}
				</tr>
			</thead>
			<tbody>
				<tr>
					<th scope="row">Dusk points</th>
					{#each RULES.eyriePoints as p, i (i)}<td>{p}</td>{/each}
				</tr>
			</tbody>
		</table>
		<p class="mt-1 text-xs text-ink-soft">
			Eyries {RULES.eyrieDraws.join(' and ')} on the board each add a card at Dusk.
		</p>
	</section>
	<section>
		<h3 class="font-semibold">Lords</h3>
		<table class="ref-table mt-2">
			<thead><tr><th>Lord</th><th>Stewards</th><th>Also</th></tr></thead>
			<tbody>
				{#each LORDS as l (l)}
					<tr>
						<th scope="row">{LORD_NAME[l]}</th>
						<td>{LORD_TEXT[l].stewards.map((c) => COLUMN_NAME[c]).join(', ')}</td>
						<td>{LORD_TEXT[l].text}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</section>
	<section>
		<h3 class="font-semibold">Alliance: unrest</h3>
		<table class="ref-table mt-2">
			<thead>
				<tr>
					<th>Token</th>{#each RULES.unrestCost as _, i (i)}<th>{i + 1}</th>{/each}
				</tr>
			</thead>
			<tbody>
				<tr>
					<th scope="row">Supporters</th>
					{#each RULES.unrestCost as c, i (i)}<td>{c}</td>{/each}
				</tr>
				<tr>
					<th scope="row">Points</th>
					{#each RULES.unrestPoints as p, i (i)}<td>{p}</td>{/each}
				</tr>
			</tbody>
		</table>
		<p class="mt-1 text-xs text-ink-soft">
			One more supporter where another player has three or more warriors. Each den adds a card at
			Dusk; with none out the supporters hold five. The Alliance defends with the higher die.
		</p>
	</section>
	<section>
		<h3 class="font-semibold">Vagabond: friends</h3>
		<table class="ref-table mt-2">
			<thead><tr><th>Moving up from</th><th>Aids in one turn</th><th>Points</th></tr></thead>
			<tbody>
				{#each RULES.aidCost as c, i (i)}
					<tr>
						<th scope="row">
							{STANDING_NAME[(['wary', 'friendlyOne', 'friendlyTwo'] as const)[i]]}
						</th>
						<td>{c}</td>
						<td>{RULES.aidPoints[i]}</td>
					</tr>
				{/each}
			</tbody>
		</table>
		<p class="mt-1 text-xs text-ink-soft">
			Aiding an ally scores {RULES.allyAidPoints}. Removing a faction's warriors makes it hostile;
			after that, each of its pieces removed in battle on your turn scores 1.
		</p>
	</section>
	<section>
		<h3 class="font-semibold">Vagabond: actions</h3>
		<table class="ref-table mt-2">
			<thead><tr><th>Action</th><th>Exhaust</th></tr></thead>
			<tbody>
				<tr><th scope="row">Move</th><td>boots (one more into hostile ground)</td></tr>
				<tr><th scope="row">Battle</th><td>sword</td></tr>
				<tr><th scope="row">Explore a ruin (+1)</th><td>torch</td></tr>
				<tr><th scope="row">Aid</th><td>any item, and give a matching card</td></tr>
				<tr><th scope="row">Quest</th><td>the quest's two items</td></tr>
				<tr><th scope="row">Strike</th><td>crossbow</td></tr>
				<tr><th scope="row">Repair</th><td>hammer</td></tr>
				<tr><th scope="row">Craft</th><td>a hammer for each icon</td></tr>
			</tbody>
		</table>
		<ul class="mt-1 text-xs text-ink-soft">
			{#each CHARACTERS as c (c)}
				<li><b>{CHARACTER[c].name}, {CHARACTER[c].special}:</b> {CHARACTER[c].text}</li>
			{/each}
		</ul>
		<p class="mt-1 text-xs text-ink-soft">
			Dawn turns up 3 items, and 2 more for each ready kettle on its track. Dusk draws a card, and
			one for each coin; each bag on its track holds 2 more items than {ITEM_LIMIT}.
		</p>
	</section>
</div>
