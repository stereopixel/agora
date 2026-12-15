<!--
	Marchwall's quick reference, the Play page of its rulebook: the turn as three picture cards, its
	step lit as in the turn bar, and what each feature scores as four. The rules themselves are the
	Learn page (HowToPlay).
-->
<script lang="ts">
	import type { TrackPhase } from '#lib/design/table/PhaseTrack.svelte';
	import StepCards, { type Step } from '#lib/design/rulebook/StepCards.svelte';
	import PointCards, { type Points } from '#lib/design/rulebook/PointCards.svelte';
	import TileThumb from './TileThumb.svelte';
	import { layoutOf } from './rulebook.js';
	import { useArt } from '#lib/skins/art.js';
	import { landHref } from './px.js';

	interface Props {
		/** Where the turn is (`turnTrack`); empty outside play. */
		track?: TrackPhase[];
		/** Whose follower stands in the pictures. */
		seat?: number;
	}
	let { track = [], seat = 0 }: Props = $props();

	const STEPS = [
		['Place a tile', 'Every side must match what it touches. Turn it to fit.'],
		['Send a follower', 'Onto a road, town, priory or field of that tile, if no one is on it yet.'],
		['Score', 'Whatever your tile finished scores now, and its followers come home.']
	];
	const steps = $derived<Step[]>(
		STEPS.map(([title, text], i) => {
			const s = track[i]?.state;
			return {
				title: track[i]?.label ?? title,
				text,
				state: s === 'now' || s === 'done' ? s : undefined
			};
		})
	);
	const STEP_ART = ['road-bend', 'road-straight', 'town-corner-banner'].map(layoutOf);

	const POINTS: Points[] = [
		{ name: 'Town', value: '2', per: 'a tile, +2 a banner', end: '1 a tile, +1 a banner' },
		{ name: 'Road', value: '1', per: 'a tile', end: '1 a tile' },
		{ name: 'Priory', value: '9', per: 'when surrounded', end: '1 + each tile round it' },
		{ name: 'Field', value: '3', per: 'each finished town it touches', end: 'only then' }
	];
	const POINT_ART = ['town-corner-banner', 'road-straight', 'priory', 'two-towns-opposite'].map(
		layoutOf
	);
	const art = useArt('marchwall');
	const land = $derived(`url('${landHref(art())}')`);
</script>

<div class="rules mw-rules" style:--mw-land={land}>
	<section>
		<h3>Your turn</h3>
		<StepCards {steps}>
			{#snippet art(i)}
				<TileThumb
					layout={STEP_ART[i]}
					standing
					size="9.5em"
					follower={i === 1 ? seat : undefined}
				/>
				{#if i === 2}<span class="gain num">+6</span>{/if}
			{/snippet}
		</StepCards>
	</section>
	<section>
		<h3>Points</h3>
		<PointCards items={POINTS}>
			{#snippet art(i)}
				<TileThumb layout={POINT_ART[i]} standing size="7.5em" />
			{/snippet}
		</PointCards>
		<p class="tie">
			Most followers on a feature take all its points; in a tie, everyone tied takes them all.
		</p>
	</section>
</div>

<style>
	.mw-rules {
		--rb-pic: var(--mw-land) center / 60% repeat;
		max-width: 58em;
	}
	.mw-rules :global(.pic) {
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
	.tie {
		margin-top: 0.85em;
		color: var(--ink-soft);
	}
</style>
