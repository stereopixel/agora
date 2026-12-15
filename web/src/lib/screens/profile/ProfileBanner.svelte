<!--
	The top of the profile: who the others see at the table (avatar, name, title, motto, pinned
	achievements) on a night band, with a few headline numbers beside it.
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
	}
	let { profile, numbers }: Props = $props();
	const pins = $derived(profile.pins.map((p) => achievement(p)).filter((a) => !!a));
</script>

<section
	class="banner relative overflow-hidden rounded-3xl bg-night text-on-night"
	aria-labelledby="me-title"
>
	<div class="relative flex flex-col gap-6 p-5 sm:p-8 md:flex-row md:items-end">
		<div class="flex min-w-0 flex-1 items-center gap-4 sm:gap-6">
			<span class="frame shrink-0">
				<Avatar code={profile.avatar} name={profile.name} size={96} label />
			</span>
			<div class="min-w-0">
				<h1 id="me-title" class="truncate font-brand text-3xl font-bold sm:text-4xl">
					{profile.name || 'Player'}
				</h1>
				{#if profile.title}
					<p class="mt-1 font-medium text-night-accent">{profile.title}</p>
				{/if}
				{#if profile.motto}<p class="mt-1 text-on-night-soft italic">“{profile.motto}”</p>{/if}
				{#if pins.length}
					<p class="mt-2 flex flex-wrap gap-1.5">
						{#each pins as a (a.id)}
							<span class="pin"><Icon name={a.icon} size={13} />{a.name}</span>
						{/each}
					</p>
				{/if}
			</div>
		</div>
		<dl class="grid shrink-0 grid-cols-3 gap-2 md:w-80">
			{#each numbers as n (n.label)}
				<div class="rounded-2xl bg-night-2 px-3 py-2.5">
					<dt class="text-xs text-on-night-soft">{n.label}</dt>
					<dd class="font-brand text-2xl font-bold tabular-nums">{n.value}</dd>
				</div>
			{/each}
		</dl>
	</div>
</section>

<style>
	.banner {
		background-image:
			radial-gradient(
				120% 140% at 0% 0%,
				color-mix(in oklab, var(--night-accent) 28%, transparent),
				transparent 55%
			),
			radial-gradient(
				80% 120% at 100% 100%,
				color-mix(in oklab, var(--coin) 16%, transparent),
				transparent 60%
			);
	}
	.frame {
		display: grid;
		place-items: center;
		padding: 4px;
		border-radius: 50%;
		background: conic-gradient(from 210deg, var(--night-accent), var(--coin), var(--night-accent));
	}
	.pin {
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
		padding: 0.15rem 0.55rem;
		border-radius: 999px;
		border: 1px solid var(--night-line);
		background: var(--night-2);
		font-size: 0.8125rem;
	}
</style>
