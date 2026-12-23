<!--
	Your player card, as the others see it at the table (avatar, name, title, motto, pinned
	achievements), with your headline numbers under a perforation. It stays beside the page, so
	what you edit shows on it at once.
-->
<script lang="ts">
	import Avatar from '#lib/design/Avatar.svelte';
	import Icon from '#lib/design/Icon.svelte';
	import { achievement } from '#lib/profile/achievements.js';
	import type { PublicProfile } from '#lib/profile/clean.js';

	interface Props {
		profile: PublicProfile;
		/** Headline numbers: label and value. */
		numbers: { label: string; value: string | number }[];
		editing: boolean;
		onEdit: () => void;
	}
	let { profile, numbers, editing, onEdit }: Props = $props();
	const pins = $derived(profile.pins.map((p) => achievement(p)).filter((a) => !!a));
</script>

<section class="panel overflow-hidden" aria-labelledby="me-title">
	<div
		class="paper-grain flex items-center gap-4 border-b-2 border-rule bg-kraft p-4 lg:flex-col lg:items-start lg:p-6"
	>
		<Avatar code={profile.avatar} name={profile.name} size={104} label />
		<div class="min-w-0">
			<h1 id="me-title" class="font-brand text-3xl font-extrabold break-words lg:text-4xl">
				{profile.name || 'Player'}
			</h1>
			{#if profile.title}
				<p
					class="stamp mt-2 inline-block -rotate-1 rounded border-2 border-rule bg-ochre-soft px-2 py-0.5 text-ink"
				>
					{profile.title}
				</p>
			{/if}
			{#if profile.motto}<p class="mt-2 text-ink-soft italic">“{profile.motto}”</p>{/if}
		</div>
	</div>
	<div class="grid gap-4 p-4 lg:p-6">
		{#if pins.length}
			<ul class="flex flex-wrap gap-2" aria-label="Pinned achievements">
				{#each pins as a (a.id)}
					<li class="tag h-8 rounded-md"><Icon name={a.icon} size={15} /> {a.name}</li>
				{/each}
			</ul>
		{/if}
		<dl
			class="grid grid-cols-3 gap-2 {pins.length
				? 'border-t-2 border-dashed border-line-strong pt-4'
				: ''}"
		>
			{#each numbers as n (n.label)}
				<div>
					<dd class="font-brand text-2xl font-extrabold tabular-nums">{n.value}</dd>
					<dt class="text-sm text-ink-soft">{n.label}</dt>
				</div>
			{/each}
		</dl>
		<button class="{editing ? 'btn-primary' : 'btn-secondary'} w-full" onclick={onEdit}>
			<Icon name={editing ? 'check' : 'edit'} size={17} />
			{editing ? 'Done' : 'Edit your card'}
		</button>
	</div>
</section>
