<!-- A development or progress card's face, with everything it does written on it (`EmberCard`). -->
<script lang="ts">
	import { DEV_NAMES, DEV_TEXT, type Dev } from '#lib/engine/emberholm.js';
	import {
		PROGRESS_NAMES,
		PROGRESS_TEXT,
		TRACK_NAMES,
		type Progress
	} from '#lib/engine/ashfleet.js';
	import { useArt } from '#lib/skins/art.js';
	import EmberCard from './EmberCard.svelte';
	import { paint } from './paint.js';
	import { DEV_ART } from './panel.js';
	import { PROGRESS_TRACK } from './ashfleet/tracks.js';

	let { dev = null, progress = null }: { dev?: Dev | null; progress?: Progress | null } = $props();
	const art = useArt('emberholm');
</script>

{#if dev}
	<EmberCard
		art={paint.card2x(art(), DEV_ART[dev])}
		name={DEV_NAMES[dev]}
		kind={dev === 'relic' ? 'Relic, 1 point' : 'Development card'}
		text={DEV_TEXT[dev]}
		tone="var(--accent)"
	/>
{:else if progress}
	{@const t = PROGRESS_TRACK[progress]}
	<EmberCard
		art={paint.card2x(art(), progress)}
		name={PROGRESS_NAMES[progress]}
		kind="{TRACK_NAMES[t]} card"
		mark={paint.part(art(), `event-${t}`)}
		text={PROGRESS_TEXT[progress]}
		tone="var(--ash-{t})"
	/>
{/if}
