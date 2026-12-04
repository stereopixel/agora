<!-- A job, a module or a card, tapped to read all of it. -->
<script lang="ts">
	import Sheet from '#lib/design/Sheet.svelte';
	import CardFace from './CardFace.svelte';
	import JobCard from './JobCard.svelte';
	import ModuleCard from './ModuleCard.svelte';
	import { KIND_TEXT, crewOf, faceName, job, kindOf, moduleDef } from './data.js';
	import { jobHelp, moduleHelp } from './explain.js';

	export type Reading = { module: number } | { face: number } | { job: number };
	let { reading = $bindable(null) }: { reading: Reading | null } = $props();
	const title = $derived(
		!reading
			? ''
			: 'module' in reading
				? moduleDef(reading.module).name
				: 'job' in reading
					? job(reading.job).name
					: faceName(reading.face)
	);
</script>

{#if reading}
	<Sheet bind:open={() => reading !== null, (v) => (reading = v ? reading : null)} {title}>
		{#if 'module' in reading}
			<div class="mx-auto w-full max-w-xs"><ModuleCard id={reading.module} full /></div>
			<p class="mt-3 text-sm">{moduleHelp(reading.module)}</p>
		{:else if 'job' in reading}
			<div class="mx-auto h-36 w-full max-w-xs"><JobCard id={reading.job} /></div>
			<p class="mt-3 text-sm">{jobHelp(reading.job)}</p>
		{:else}
			<div class="mx-auto w-40">
				<div class="aspect-[5/7]"><CardFace face={reading.face} /></div>
			</div>
			{@const crew = crewOf(reading.face)}
			{@const kind = kindOf(reading.face)}
			<p class="mt-3 text-sm">
				{crew ? `${crew.role}. ${crew.text}` : kind ? KIND_TEXT[kind] : ''}
			</p>
		{/if}
	</Sheet>
{/if}
