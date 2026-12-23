<!--
	The table kit on made-up data: your card, the others' cards, the turn bar with
	its phase track and sprites. What is signed off here is
	what the tables use.
-->
<script lang="ts">
	import PhaseTrack, { type TrackPhase } from '#lib/design/table/PhaseTrack.svelte';
	import SeatTile from '#lib/design/table/SeatTile.svelte';
	import YourCard from '#lib/design/table/YourCard.svelte';
	import TurnBar from '#lib/design/table/TurnBar.svelte';
	import PixelSprite from '#lib/games/PixelSprite.svelte';
	import { ART } from '#lib/games/briarwood/px.js';

	const phases: TrackPhase[] = [
		{ label: 'Dawn', state: 'done' },
		{
			label: 'Day',
			state: 'now',
			steps: [
				{ label: 'Craft', state: 'done' },
				{
					label: 'Carry out the Edict',
					state: 'now',
					parts: [
						{ label: 'Recruit', state: 'done' },
						{ label: 'Move', state: 'now' },
						{ label: 'Battle' },
						{ label: 'Build' }
					]
				}
			]
		},
		{ label: 'Dusk' }
	];
	const OTHERS = [
		{ name: 'Rita', status: 'Battling', mat: { seat: 0, score: 12, scoreLabel: 'of 30' } },
		{ name: 'Bo', status: '', mat: { seat: 2, score: 9, scoreLabel: 'of 30' } }
	].map((o) => ({ ...o, mat: { ...o.mat, stats: [], piles: [], badges: [] } }));
	const FOLK = [
		['cat', 0],
		['eagle', 1],
		['hedgehog', 2],
		['otter', 6]
	] as const;
</script>

<div class="kit zine-table">
	<div class="cols">
		<YourCard
			seat={1}
			turn
			faction="Eyrie Dynasties"
			onfaction={() => {}}
			score={7}
			goal={30}
			portrait={ART.href('head-eagle')}
			stats={[
				{ value: 13, label: 'warriors' },
				{ value: 1, label: 'eyries' },
				{ value: 6, label: 'cards', warn: true }
			]}
		/>
		<div class="rail">
			{#each OTHERS as o (o.name)}
				<SeatTile mat={o.mat} name={o.name} status={o.status} points bot />
			{/each}
		</div>
	</div>

	{#snippet answers()}
		<button class="btn-secondary">Undo</button>
		<button class="btn-primary">Pick a glade</button>
	{/snippet}
	<TurnBar
		tone="turn"
		urgency="open"
		headline="Move from a fox glade"
		hint="Edict, Move column: Night Runners (fox). Tap a ringed glade, then where to go. Next: Battle in a mouse glade."
		{phases}
		action={answers}
	/>
	<TurnBar
		tone="wait"
		seats={[0]}
		headline="Rita is taking their turn"
		hint="Marquise: Day actions."
	/>

	<div class="plate p-3"><PhaseTrack {phases} /></div>

	<div class="plate flex flex-wrap items-end gap-4 p-4">
		{#each FOLK as [id, seat] (id)}
			<PixelSprite art={ART} {id} scale={2} {seat} alt={id} />
		{/each}
		<PixelSprite art={ART} id="sawmill" scale={2} seat={0} alt="sawmill" />
		<PixelSprite art={ART} id="roost" scale={2} seat={1} alt="roost" />
		<PixelSprite art={ART} id="ruin" scale={2} alt="ruin" />
	</div>
</div>

<style>
	.kit {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1rem;
		max-width: 76rem;
		margin: 0 auto;
		padding: 1rem;
	}
	.cols {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1rem;
	}
	@media (min-width: 900px) {
		.cols {
			grid-template-columns: minmax(20rem, 1fr) minmax(20rem, 24rem);
			align-items: start;
		}
	}
	.rail {
		display: grid;
		gap: 0.5rem;
	}
</style>
