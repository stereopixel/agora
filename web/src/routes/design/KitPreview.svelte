<!--
	The M16 table kit on made-up data: seat panels (yours, full; others, compact), track rows, the
	turn bar with its phase track, a two-faced card and pixel sprites. What is signed off here is
	what the tables use.
-->
<script lang="ts">
	import FlipCard from '#lib/design/FlipCard.svelte';
	import PhaseTrack, { type TrackPhase } from '#lib/design/table/PhaseTrack.svelte';
	import SeatPanel from '#lib/design/table/SeatPanel.svelte';
	import TrackRow from '#lib/design/table/TrackRow.svelte';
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
	const FOLK = [
		['cat', 0],
		['eagle', 1],
		['hedgehog', 2],
		['otter', 6]
	] as const;
	let face = $state<'front' | 'back'>('front');
</script>

<div class="kit">
	<div class="cols">
		<SeatPanel
			seat={1}
			name="You"
			you
			turn
			faction="Eyrie Dynasties"
			onfaction={() => (face = 'front')}
			score={7}
			goal={30}
			portrait={ART.href('head-eagle')}
			stats={[
				{ value: 13, of: 20, label: 'warriors' },
				{ value: 1, of: 7, label: 'eyries' },
				{ value: 2, label: 'cards' },
				{ value: 0, label: 'items' }
			]}
		>
			<TrackRow
				label="Eyries score"
				cells={[0, '+1', '+2', '+3', '+4', '+4', '+5']}
				used={1}
				colour="var(--seat-1)"
				onColour="var(--on-seat-1)"
				usedWord="placed"
			/>
		</SeatPanel>
		<div class="rail">
			<SeatPanel
				compact
				seat={0}
				name="Rita"
				faction="Marquise de Cat"
				onfaction={() => {}}
				score={12}
				goal={30}
				portrait={ART.href('head-cat')}
				stats={[
					{ value: 14, label: 'warriors' },
					{ value: 3, label: 'cards' },
					{ value: 2, label: 'timber' },
					{ value: 1, label: 'item' }
				]}
				last="built a mill in glade 2 (+1)"
			>
				<TrackRow
					label="Mills"
					cells={[0, 1, 2, 3, 3, 4]}
					used={2}
					colour="var(--seat-0)"
					onColour="var(--on-seat-0)"
					usedWord="built"
				/>
				<TrackRow
					label="Workshops"
					cells={[0, 2, 2, 3, 4, 5]}
					used={1}
					colour="var(--seat-0)"
					onColour="var(--on-seat-0)"
					usedWord="built"
				/>
			</SeatPanel>
			<SeatPanel
				compact
				seat={2}
				name="Bo"
				faction="Woodland Alliance"
				onfaction={() => {}}
				score={9}
				goal={30}
				portrait={ART.href('head-hedgehog')}
				stats={[
					{ value: 4, label: 'supporters' },
					{ value: 3, of: 10, label: 'unrest' },
					{ value: 1, of: 3, label: 'dens' }
				]}
				last="stirred unrest in glade 9 (+1)"
			/>
			<SeatPanel
				compact
				seat={6}
				name="Lena"
				bot
				online={false}
				faction="Vagabond · Thief"
				score={5}
				goal={30}
				portrait={ART.href('head-otter')}
				stats={[
					{ value: 6, label: 'items' },
					{ value: 2, label: 'damaged' },
					{ value: 4, label: 'cards' }
				]}
			/>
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

	<div class="plate p-3"><PhaseTrack {phases} variant="tabs" /></div>

	<FlipCard
		bind:face
		title="Eyrie Dynasties"
		subtitle="Eagles of an old house who rule by Edict"
		cloth="var(--bw-eagles)"
		onCloth="var(--bw-on-cloth)"
	>
		{#snippet crest()}<PixelSprite art={ART} id="head-eagle" scale={2} />{/snippet}
		{#snippet front()}
			<h3 class="font-display text-lg">Abilities</h3>
			<p><b>Old right.</b> You rule a glade where you tie for most warriors and buildings.</p>
			<p><b>Scorn for coin.</b> Crafting an item scores 1 point, whatever the card says.</p>
			<h3 class="mt-2 font-display text-lg">Day</h3>
			<ol class="list-decimal pl-5">
				<li>Craft cards using eyries in matching glades.</li>
				<li><b>Carry out the Edict</b>, left column first.</li>
			</ol>
		{/snippet}
		{#snippet back()}
			<h3 class="font-display text-lg">Playing the Eyrie</h3>
			<p class="text-on-paper-soft">
				Build eyries to score each Dusk. Each turn adds to the Edict, and failing it costs you.
			</p>
			<h3 class="mt-2 font-display text-lg">Setup</h3>
			<ol class="list-decimal pl-5">
				<li>An eyrie and six warriors in the corner opposite the Marquise’s keep.</li>
				<li>Choose a leader; tuck their two Vizier cards into the Edict.</li>
			</ol>
		{/snippet}
	</FlipCard>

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
