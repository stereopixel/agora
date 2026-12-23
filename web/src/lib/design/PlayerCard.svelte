<!--
	A player's card, opened by tapping them at the table or in the lobby: their avatar, name,
	title, motto and pinned achievements. Pins are what that player's browser claims (there's no
	server to vouch), and it says so. Mottos hide when Settings or a mute says so.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import Avatar from './Avatar.svelte';
	import Icon from './Icon.svelte';
	import SeatMark, { SHAPE_NAMES } from './SeatMark.svelte';
	import Sheet from './Sheet.svelte';
	import { achievement } from '#lib/profile/achievements.js';
	import type { PublicProfile } from '#lib/profile/profile.svelte.js';
	import { prefs } from '#lib/prefs.svelte.js';

	interface Props {
		open: boolean;
		seat: number;
		profile: PublicProfile;
		bot?: boolean;
		you?: boolean;
		/** Their talk is hidden on this screen (mottos too). */
		muted?: boolean;
		/** Actions under the card (hide their talk, remove…). */
		actions?: Snippet;
	}
	let {
		open = $bindable(),
		seat,
		profile,
		bot = false,
		you = false,
		muted = false,
		actions
	}: Props = $props();

	const showMotto = $derived(profile.motto && !(muted || (prefs.hideMottos && !you)));
	const pins = $derived(profile.pins.map((p) => achievement(p)).filter((a) => !!a));
</script>

<Sheet bind:open title={you ? 'You' : profile.name}>
	<div class="card" style="--c: var(--seat-{seat % 8})">
		<div class="flex items-center gap-4 p-4">
			<span class="halo">
				<Avatar code={bot ? null : profile.avatar} name={profile.name} size={88} label />
			</span>
			<div class="min-w-0">
				<p class="truncate text-2xl font-semibold">{profile.name}</p>
				<p class="mt-1 flex flex-wrap items-center gap-1.5">
					{#if bot}<span class="tag"><Icon name="bot" size={14} /> Bot</span>{/if}
					{#if profile.title && !bot}<span class="tag bg-accent-soft text-accent">
							{profile.title}
						</span>{/if}
					<span class="tag">
						<SeatMark {seat} size={12} /> Seat {seat + 1}{prefs.seatShapes
							? ` · ${SHAPE_NAMES[seat % 8]}`
							: ''}
					</span>
				</p>
			</div>
		</div>
		{#if showMotto}
			<p class="motto mx-4 mb-4">“{profile.motto}”</p>
		{/if}
	</div>

	{#if pins.length && !bot}
		<p class="label mt-5">Pinned</p>
		<ul class="mt-2 grid gap-2">
			{#each pins as a (a.id)}
				<li class="flex items-center gap-3">
					<span class="medal"><Icon name={a.icon} size={18} /></span>
					<span class="min-w-0">
						<span class="block font-bold">{a.name}</span>
						<span class="block text-sm text-ink-soft">{a.how}</span>
					</span>
				</li>
			{/each}
		</ul>
		{#if !you}
			<p class="mt-3 text-xs text-ink-soft">Earned in their own browser: shown as they claim it.</p>
		{/if}
	{/if}

	{#if actions}
		<div class="mt-5 grid gap-2">{@render actions()}</div>
	{/if}
</Sheet>

<style>
	.card {
		border: 2px solid var(--rule);
		border-radius: 0.5rem;
		background: color-mix(in srgb, var(--c) 10%, var(--surface));
		overflow: hidden;
	}
	.halo {
		display: grid;
		place-items: center;
		border-radius: 50%;
		background: var(--c);
		padding: 4px;
		flex-shrink: 0;
	}
	.motto {
		font-size: 1.05rem;
		font-style: italic;
		color: var(--ink-soft);
	}
	.medal {
		display: grid;
		place-items: center;
		flex-shrink: 0;
		width: 2.4rem;
		height: 2.4rem;
		border: 2px solid var(--rule);
		border-radius: 0.375rem;
		background: var(--ochre-soft);
		color: var(--ink);
	}
</style>
