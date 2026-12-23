<!-- What a story's scene shows large over the island: the dice, a city level, the fleet, a card. -->
<script lang="ts">
	import ImproveOverlay from './ashfleet/ImproveOverlay.svelte';
	import LandingOverlay from './ashfleet/LandingOverlay.svelte';
	import PlayedCard from './PlayedCard.svelte';
	import RollOverlay from './RollOverlay.svelte';
	import type { Scene } from './story.js';

	interface Props {
		scene: Scene;
		me: number;
		/** "You" or their name; and their name alone. */
		who: (seat: number) => string;
		name: (seat: number) => string;
		pace: number;
	}
	let { scene, me, who, name, pace }: Props = $props();
</script>

{#if scene.kind === 'roll'}
	<RollOverlay
		dice={scene.dice}
		face={scene.face}
		seat={scene.seat}
		who="{who(scene.seat)} rolled"
		ms={scene.ms}
		{pace}
	/>
{:else if scene.kind === 'improve'}
	<ImproveOverlay
		seat={scene.seat}
		who="{who(scene.seat)} {scene.seat === me ? 'improve' : 'improves'} a city"
		track={scene.track}
		level={scene.level}
		ms={scene.ms}
		{pace}
	/>
{:else if scene.kind === 'landing'}
	<LandingOverlay landing={scene.landing} shield={scene.shield} ms={scene.ms} {pace} {me} {name} />
{:else if scene.kind === 'card'}
	<PlayedCard
		dev={scene.dev}
		progress={scene.progress}
		seat={scene.seat}
		who="{who(scene.seat)} played"
		ms={scene.ms}
		{pace}
	/>
{/if}
