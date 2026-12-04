<!--
	The player, in three tabs:
	- You: who the others see at the table (avatar, name, title, motto, pinned achievements) and
	  the avatar builder.
	- Looks: the skins for every game (`Looks`).
	- Record: what this browser remembers (stats, recent games, achievements) and its data.
	It all lives in this browser; export and import move it to another one. Pure view: the route
	wires it to the profile store and history.
-->
<script lang="ts" module>
	export type ProfileTab = 'you' | 'looks' | 'record';
</script>

<script lang="ts">
	import AppHeader from '#lib/design/AppHeader.svelte';
	import Avatar from '#lib/design/Avatar.svelte';
	import Icon from '#lib/design/Icon.svelte';
	import ModeTag from '#lib/design/ModeTag.svelte';
	import Segmented from '#lib/design/Segmented.svelte';
	import SiteFooter from '#lib/design/SiteFooter.svelte';
	import type { GameId } from '#lib/engine/index.js';
	import {
		AVATAR_COUNTS,
		EMBLEMS,
		PALETTES,
		PATTERNS,
		SHAPES,
		TRIMS,
		encodeAvatar,
		parseAvatar,
		randomAvatar,
		type AvatarParts
	} from '#lib/profile/avatar.js';
	import { ACHIEVEMENTS, achievement, titlesFor } from '#lib/profile/achievements.js';
	import { statsFor, type HistoryEntry } from '#lib/profile/history.js';
	import { MAX_MOTTO, MAX_NAME, MAX_PINS, type PublicProfile } from '#lib/profile/clean.js';
	import Looks from './Looks.svelte';

	interface Props {
		profile: PublicProfile;
		games: { id: GameId; name: string; expansions?: { id: string; name: string }[] }[];
		history: HistoryEntry[];
		/** Achievement ids this browser holds. */
		earned: string[];
		tab?: ProfileTab;
		onTab?: (tab: ProfileTab) => void;
		/** The game the Looks tab opens on. */
		lookGame?: GameId;
		/** Items this browser's account owns, and where to buy more (null while sales are off). */
		owned?: string[];
		store?: string | null;
		onChange: (change: Partial<PublicProfile>) => void;
		onExport?: () => void;
		onImport?: (file: File) => void;
		onClear?: () => void;
		home?: string;
	}
	let {
		profile,
		games,
		history,
		earned,
		tab = $bindable('you'),
		onTab,
		lookGame,
		owned = [],
		store = null,
		onChange,
		onExport,
		onImport,
		onClear,
		home = '/'
	}: Props = $props();

	const parts = $derived(
		parseAvatar(profile.avatar) ?? { shape: 0, palette: 0, pattern: 0, emblem: 0, trim: 0 }
	);
	const rows: { key: keyof AvatarParts; label: string; names: string[] }[] = [
		{ key: 'emblem', label: 'Emblem', names: EMBLEMS.map((e) => e.name) },
		{ key: 'palette', label: 'Colour', names: PALETTES.map((p) => p.name) },
		{ key: 'shape', label: 'Shape', names: SHAPES.map((s) => s.name) },
		{ key: 'pattern', label: 'Pattern', names: PATTERNS },
		{ key: 'trim', label: 'Trim', names: TRIMS }
	];
	let row = $state<keyof AvatarParts>('emblem');
	const active = $derived(rows.find((r) => r.key === row)!);
	const variant = (k: keyof AvatarParts, i: number) => encodeAvatar({ ...parts, [k]: i });

	let name = $state('');
	let motto = $state('');
	$effect.pre(() => {
		name = profile.name;
		motto = profile.motto;
	});

	const titles = $derived(titlesFor(earned));
	const real = $derived(history.filter((h) => !h.practice));
	const stats = $derived(games.map((g) => ({ ...statsFor(history, g.id), name: g.name })));
	const recent = $derived(history.slice(0, 8));
	const gameName = (id: string) => games.find((g) => g.id === id)?.name ?? id;
	/** An expansion's name ("Ashfleet"). */
	const expansionName = (game: string, id: string) =>
		games.find((g) => g.id === game)?.expansions?.find((x) => x.id === id)?.name ?? id;
	const when = (at: number) =>
		new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
	const RESULT = { won: 'Won', placed: 'Placed', left: 'Left early', void: 'No contest' };
	const ordinal = (n: number) => (n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`);
	const pins = $derived(profile.pins.map((p) => achievement(p)).filter((a) => !!a));

	function togglePin(id: string) {
		const next = profile.pins.includes(id)
			? profile.pins.filter((p) => p !== id)
			: [...profile.pins, id].slice(-MAX_PINS);
		onChange({ pins: next });
	}

	let file = $state<HTMLInputElement>();
	let confirmClear = $state(false);
</script>

<AppHeader {home} />

<main class="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-8">
	<!-- who the others see -->
	<section class="flex items-center gap-4 pt-2 sm:gap-5 sm:pt-6" aria-labelledby="me-title">
		<Avatar code={profile.avatar} name={profile.name} size={88} label />
		<div class="min-w-0">
			<h1 id="me-title" class="truncate text-3xl font-semibold sm:text-4xl">
				{profile.name || 'Player'}
			</h1>
			<p class="mt-1.5 flex flex-wrap items-center gap-1.5">
				{#if profile.title}<span class="tag bg-accent-soft text-accent">{profile.title}</span>{/if}
				{#each pins as a (a.id)}
					<span class="tag"><Icon name={a.icon} size={13} />{a.name}</span>
				{/each}
			</p>
			{#if profile.motto}<p class="mt-1.5 text-ink-soft italic">“{profile.motto}”</p>{/if}
		</div>
	</section>

	<Segmented
		class="mt-7 max-w-md"
		kind="tabs"
		label="Profile"
		options={[
			{ value: 'you', label: 'You' },
			{ value: 'looks', label: 'Looks' },
			{ value: 'record', label: 'Record' }
		]}
		bind:value={tab}
		onchange={(v) => onTab?.(v as ProfileTab)}
	/>

	<div class="mt-7" role="tabpanel">
		{#if tab === 'you'}
			<div
				class="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]"
			>
				<section class="panel grid min-w-0 gap-4 p-5" aria-label="Name, title and motto">
					<label class="grid gap-1.5">
						<span class="label">Name</span>
						<input
							class="field"
							maxlength={MAX_NAME}
							autocomplete="nickname"
							bind:value={name}
							onchange={() => onChange({ name })}
							placeholder="What should the table call you?"
						/>
					</label>
					<label class="grid gap-1.5">
						<span class="label">Title</span>
						<select
							class="field"
							value={profile.title}
							onchange={(e) => onChange({ title: e.currentTarget.value })}
						>
							<option value="">No title</option>
							{#each titles as t (t)}<option value={t}>{t}</option>{/each}
						</select>
						<span class="text-sm text-ink-soft">Achievements unlock more titles.</span>
					</label>
					<label class="grid gap-1.5">
						<span class="flex justify-between">
							<span class="label">Motto</span>
							<span class="text-xs text-ink-soft tabular-nums">{motto.length}/{MAX_MOTTO}</span>
						</span>
						<input
							class="field"
							maxlength={MAX_MOTTO}
							bind:value={motto}
							onchange={() => onChange({ motto })}
							placeholder="Never passes the queen"
						/>
					</label>
					<p class="text-sm text-ink-soft">
						The other players see your avatar, name, title, motto and pinned achievements.
					</p>
				</section>

				<section class="panel min-w-0 p-5" aria-labelledby="build-title">
					<div class="flex items-center justify-between gap-3">
						<h2 id="build-title" class="text-lg font-semibold">Avatar</h2>
						<button
							class="btn-secondary btn-sm h-11"
							onclick={() => onChange({ avatar: randomAvatar() })}
						>
							<Icon name="shuffle" size={18} /> Shuffle
						</button>
					</div>
					<Segmented
						class="mt-4"
						options={rows.map((r) => ({ value: r.key, label: r.label }))}
						bind:value={row}
						label="Avatar part"
					/>
					<ul
						class="mt-4 grid grid-cols-[repeat(auto-fill,minmax(4rem,1fr))] gap-1.5"
						aria-label={active.label}
					>
						{#each { length: AVATAR_COUNTS[active.key] } as _, i (i)}
							<li>
								<button
									class="option"
									aria-pressed={parts[active.key] === i}
									aria-label="{active.label}: {active.names[i]}"
									title={active.names[i]}
									onclick={() => onChange({ avatar: variant(active.key, i) })}
								>
									<Avatar code={variant(active.key, i)} size={46} />
								</button>
							</li>
						{/each}
					</ul>
				</section>
			</div>
		{:else if tab === 'looks'}
			<Looks {games} game={lookGame} {owned} {store} />
		{:else}
			<div class="grid grid-cols-1 items-start gap-8 lg:grid-cols-2">
				<div class="min-w-0 space-y-8">
					<section aria-labelledby="stats-title">
						<h2 id="stats-title" class="text-lg font-semibold">Games</h2>
						<p class="mt-1 text-sm text-ink-soft">
							{real.length
								? `${real.length} ${real.length === 1 ? 'game' : 'games'} with other people. Practice games aren’t counted.`
								: 'Finish a game with friends and it shows up here.'}
						</p>
						<ul class="mt-3 grid gap-3 sm:grid-cols-3">
							{#each stats as s (s.game)}
								<li class="panel overflow-hidden">
									<p class="flex items-center gap-2 px-3 pt-3 font-semibold">
										<span class="size-2.5 rounded-full" style="background: var(--game-{s.game})"
										></span>
										{s.name}
									</p>
									<dl class="grid grid-cols-2 gap-x-2 gap-y-2 p-3 text-sm">
										<div>
											<dt class="text-ink-soft">Played</dt>
											<dd class="text-xl font-semibold tabular-nums">{s.played}</dd>
										</div>
										<div>
											<dt class="text-ink-soft">Won</dt>
											<dd class="text-xl font-semibold tabular-nums">{s.won}</dd>
										</div>
										<div>
											<dt class="text-ink-soft">Win rate</dt>
											<dd class="font-medium tabular-nums">
												{s.rate === null ? '—' : `${Math.round(s.rate * 100)}%`}
											</dd>
										</div>
										<div>
											<dt class="text-ink-soft">Best run</dt>
											<dd class="font-medium tabular-nums">{s.bestStreak}</dd>
										</div>
									</dl>
								</li>
							{/each}
						</ul>
					</section>

					{#if recent.length}
						<section aria-labelledby="recent-title">
							<h2 id="recent-title" class="text-lg font-semibold">Recent games</h2>
							<ul class="panel mt-3 divide-y divide-line overflow-hidden">
								{#each recent as h (h.id)}
									{@const me = h.seats[h.me]}
									<li class="flex items-center gap-3 px-4 py-3">
										<span
											class="size-2.5 shrink-0 rounded-full"
											style="background: var(--game-{h.game})"
										></span>
										<span class="min-w-0 flex-1">
											<span class="flex items-center gap-1.5 font-medium">
												{gameName(h.game)}{h.practice ? ' · practice' : ''}
												{#each h.expansions as x (x)}<ModeTag
														name={expansionName(h.game, x)}
													/>{/each}
											</span>
											<span class="block truncate text-sm text-ink-soft">
												{when(h.at)} · with {h.seats
													.filter((_, i) => i !== h.me)
													.map((s) => s.name)
													.join(', ')}
											</span>
										</span>
										<span class="hidden -space-x-1.5 sm:flex">
											{#each h.seats.filter((_, i) => i !== h.me).slice(0, 4) as s, i (i)}
												<Avatar code={s.avatar} name={s.name} size={24} />
											{/each}
										</span>
										<span class="tag {h.result === 'won' ? 'bg-accent-soft text-accent' : ''}">
											{h.result === 'placed' ? ordinal(me?.place ?? 0) : RESULT[h.result]}
										</span>
									</li>
								{/each}
							</ul>
						</section>
					{/if}

					<section class="panel p-5" aria-labelledby="data-title">
						<h2 id="data-title" class="font-semibold">Your data</h2>
						<p class="mt-1 text-sm text-ink-soft">
							All of this stays in this browser and is never sent to us. Export it to move it to
							another device.
						</p>
						<div class="mt-4 flex flex-wrap gap-2">
							<button class="btn-secondary btn-sm h-11" onclick={onExport}>
								<Icon name="download" size={18} /> Export
							</button>
							<button class="btn-secondary btn-sm h-11" onclick={() => file?.click()}>
								<Icon name="upload" size={18} /> Import
							</button>
							<input
								bind:this={file}
								type="file"
								accept="application/json,.json"
								class="hidden"
								onchange={(e) => {
									const f = e.currentTarget.files?.[0];
									if (f) onImport?.(f);
									e.currentTarget.value = '';
								}}
							/>
							{#if confirmClear}
								<button
									class="btn-danger btn-sm h-11"
									onclick={() => {
										confirmClear = false;
										onClear?.();
									}}
								>
									Clear history for good
								</button>
							{:else}
								<button
									class="btn-ghost btn-sm h-11 text-danger"
									onclick={() => (confirmClear = true)}
								>
									<Icon name="trash" size={18} /> Clear history
								</button>
							{/if}
						</div>
					</section>
				</div>

				<section class="min-w-0" aria-labelledby="ach-title">
					<div class="flex items-baseline justify-between gap-3">
						<h2 id="ach-title" class="text-lg font-semibold">Achievements</h2>
						<span class="text-sm text-ink-soft tabular-nums">
							{earned.length} of {ACHIEVEMENTS.length}
						</span>
					</div>
					<p class="mt-1 text-sm text-ink-soft">
						Earned in games with other people that are played to the end. Pin up to {MAX_PINS} with the
						star: the others see them on your player card.
					</p>
					<ul class="mt-3 grid gap-2">
						{#each ACHIEVEMENTS as a (a.id)}
							{@const has = earned.includes(a.id)}
							{@const pinned = profile.pins.includes(a.id)}
							<li class="ach" class:has>
								<span class="medal"><Icon name={a.icon} size={18} /></span>
								<span class="min-w-0 flex-1">
									<span class="flex flex-wrap items-center gap-1.5 font-medium">
										{a.name}
										{#if a.game && a.expansion}<ModeTag
												name={expansionName(a.game, a.expansion)}
											/>{/if}
									</span>
									<span class="block text-sm text-ink-soft">
										{a.game ? `${gameName(a.game)} · ` : ''}{a.how}
									</span>
								</span>
								{#if has}
									<button
										class="pin"
										aria-pressed={pinned}
										aria-label="{pinned ? 'Unpin' : 'Pin'} {a.name}"
										title={pinned ? 'Pinned' : 'Pin to your card'}
										onclick={() => togglePin(a.id)}
									>
										<Icon name="star" size={18} />
									</button>
								{:else}
									<Icon name="lock" size={16} class="mt-1 text-ink-faint" />
								{/if}
							</li>
						{/each}
					</ul>
				</section>
			</div>
		{/if}
	</div>
</main>

<footer class="mx-auto w-full max-w-6xl px-4 sm:px-8">
	<SiteFooter class="border-t border-line py-6" />
</footer>

<style>
	.option {
		display: grid;
		place-items: center;
		width: 100%;
		aspect-ratio: 1;
		border-radius: 0.875rem;
		transition: background-color 0.15s;
	}
	.option:hover {
		background: var(--surface-2);
	}
	.option[aria-pressed='true'] {
		background: var(--accent-soft);
		box-shadow: inset 0 0 0 2px var(--accent);
	}
	.ach {
		display: flex;
		align-items: flex-start;
		gap: 0.75rem;
		padding: 0.75rem;
		border-radius: 1rem;
		border: 1px dashed var(--line-strong);
		color: var(--ink-soft);
	}
	.ach.has {
		border: 1px solid var(--line);
		background: var(--surface);
		color: var(--ink);
	}
	.medal {
		display: grid;
		place-items: center;
		flex-shrink: 0;
		width: 2.25rem;
		height: 2.25rem;
		border-radius: 50%;
		background: var(--surface-2);
		color: var(--ink-faint);
	}
	.has .medal {
		background: var(--accent-soft);
		color: var(--accent);
	}
	.pin {
		display: grid;
		place-items: center;
		width: 2.75rem;
		height: 2.75rem;
		margin: -0.4rem -0.4rem 0 0;
		border-radius: 0.75rem;
		color: var(--ink-faint);
	}
	.pin:hover {
		background: var(--surface-2);
	}
	.pin[aria-pressed='true'] {
		color: var(--accent);
		background: var(--accent-soft);
	}
</style>
