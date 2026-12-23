<!-- The rules pages: the expansions in play first, then the base game. -->
<script lang="ts">
	import AshHowToPlay from './ashfleet/HowToPlay.svelte';
	import HowToPlay from './HowToPlay.svelte';
	import TideHowToPlay from './tidewild/HowToPlay.svelte';
	import TideWithAsh from './tidewild/WithAshfleet.svelte';

	let { ash, tide }: { ash: boolean; tide: boolean } = $props();
</script>

{#if tide && ash}
	<TideWithAsh />
	<h2 class="mt-10 mb-4 font-brand text-2xl font-extrabold">Tidewild</h2>
{/if}
{#if tide}<TideHowToPlay />{/if}
{#if ash}
	{#if tide}<h2 class="mt-10 mb-4 font-brand text-2xl font-extrabold">Ashfleet</h2>{/if}
	<AshHowToPlay />
{/if}
{#if ash || tide}<h2 class="mt-10 mb-4 font-brand text-2xl font-extrabold">The base game</h2>{/if}
<HowToPlay />
