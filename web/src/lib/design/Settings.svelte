<!--
	Preferences for this browser: a compact 4-tab overlay (Display, Play, Sound, Privacy) with a
	pinned Profile shortcut in the footer so every setting is reachable without scrolling.
-->
<script lang="ts">
	import Segmented from './Segmented.svelte';
	import Sheet from './Sheet.svelte';
	import Switch from './Switch.svelte';
	import Card from './Card.svelte';
	import { relayAvailable, runtimeConfig } from '#lib/config.js';
	import {
		prefs,
		setAmbience,
		setConfirmMoves,
		setFourColour,
		setHideMottos,
		setHexNumbers,
		setKeepNews,
		setRelayOnly,
		setSeatShapes,
		setSound,
		setMix,
		setMusic,
		setVolume,
		setTheme,
		type Theme
	} from '#lib/prefs.svelte.js';
	import { profile } from '#lib/profile/profile.svelte.js';
	import Avatar from './Avatar.svelte';
	import { sfx } from '#lib/audio/browser.svelte.js';
	import type { Bus } from '#lib/audio/cue.js';
	import { ALL_TRACKS, DEFAULT_AMBIENCE } from '#lib/audio/beds.js';
	import { bedNow } from '#lib/audio/beds.svelte.js';
	import Icon, { type IconName } from './Icon.svelte';
	import ViewPicker from './ViewPicker.svelte';

	let { open = $bindable() }: { open: boolean } = $props();

	type Tab = 'display' | 'play' | 'sound' | 'privacy';
	let tab = $state<Tab>('display');

	const TABS: { value: Tab; label: string; icon: IconName }[] = [
		{ value: 'display', label: 'Display', icon: 'palette' },
		{ value: 'play', label: 'Play', icon: 'cards' },
		{ value: 'sound', label: 'Sound', icon: 'volume' },
		{ value: 'privacy', label: 'Privacy', icon: 'shield' }
	];

	/** The master volume and each channel under it, with a sound to try it by when let go. */
	const LEVELS: { key: 'master' | Bus; label: string; test?: string }[] = [
		{ key: 'master', label: 'Volume', test: 'ui.confirm' },
		{ key: 'fx', label: 'Game', test: 'piece.place' },
		{ key: 'ui', label: 'Interface', test: 'ui.tap' },
		{ key: 'amb', label: 'Ambience' },
		{ key: 'music', label: 'Music' }
	];

	function setLevel(key: 'master' | Bus, value: number) {
		if (key === 'master') setVolume(value);
		else setMix(key, value);
	}

	function testSound(id: string) {
		void sfx()
			.load('ui')
			.then(() => sfx().play({ id }));
	}

	const defaultAmbTitle = $derived(
		bedNow.ambiences.find((a) => a.id === bedNow.defaultAmb)?.title ?? null
	);
	const canRelay = relayAvailable();
	/** The deployment relays everyone anyway. */
	const forced = runtimeConfig().relayOnly;
</script>

<Sheet bind:open title="Settings" variant="center" class="settings-sheet">
	<div class="settings-body">
		<Segmented options={TABS} bind:value={tab} kind="tabs" label="Settings sections" />

		<div class="tab-panel" role="tabpanel">
			{#if tab === 'display'}
				<div class="space-y-4">
					<div>
						<span class="label mb-1.5 block" id="theme-label">Theme</span>
						<Segmented
							options={[
								{ value: 'system', label: 'Auto' },
								{ value: 'light', label: 'Light' },
								{ value: 'dark', label: 'Dark' }
							]}
							value={prefs.theme}
							label="Theme"
							onchange={(v: Theme) => setTheme(v)}
						/>
					</div>

					<ViewPicker />

					<div>
						<span class="label mb-1.5 block">Card colours</span>
						<div class="flex flex-wrap items-center gap-3">
							<Segmented
								class="min-w-44 flex-1"
								options={[
									{ value: 'two', label: 'Two colours' },
									{ value: 'four', label: 'Four colours' }
								]}
								value={prefs.fourColour ? 'four' : 'two'}
								label="Card colours"
								onchange={(v) => setFourColour(v === 'four')}
							/>
							<div class="flex gap-1.5 rounded-xl bg-table p-2">
								<Card face={{ suit: 'clubs', rank: 9 }} class="w-9" />
								<Card face={{ suit: 'diamonds', rank: 12 }} class="w-9" />
								<Card face={{ suit: 'spades', rank: 14 }} class="w-9" />
								<Card face={{ suit: 'hearts', rank: 5 }} class="w-9" />
							</div>
						</div>
					</div>

					<div class="space-y-2.5 border-t border-line pt-3">
						<Switch
							checked={prefs.seatShapes}
							label="Shapes on player colours"
							hint="Adds a shape (circle, square, triangle…) to player pieces and badges."
							onchange={setSeatShapes}
						/>
						<Switch
							checked={prefs.hexNumbers}
							label="Hex numbers on Dustreach’s board"
							hint="Numbers every hex and rules the rows and columns, as in the rule book."
							onchange={setHexNumbers}
						/>
					</div>
				</div>
			{:else if tab === 'play'}
				<div class="space-y-4">
					<Switch
						checked={prefs.confirmMoves}
						label="Confirm each move"
						hint="Tapping a card or a spot shows where it would go; tap again, or press the button, to make the move. Off: one tap plays it. Secret plans (like building in Quayside) always wait for Done."
						onchange={setConfirmMoves}
					/>
					<Switch
						checked={prefs.keepNews}
						label="Keep updates until I dismiss them"
						hint="Who got and lost what queues up on the table until you press OK. Nobody waits for you. Off: it shows for a moment and fades."
						onchange={setKeepNews}
					/>
				</div>
			{:else if tab === 'sound'}
				<div class="space-y-3.5">
					<Switch
						checked={prefs.sound}
						label="Sound"
						hint="Table effects, ambience and music. Sound never carries information the screen doesn't also show."
						onchange={setSound}
					/>

					<div class="grid gap-0.5" class:opacity-60={!prefs.sound}>
						{#each LEVELS as level (level.key)}
							{@const value = level.key === 'master' ? prefs.volume : prefs.mix[level.key]}
							<label class="flex min-h-9 items-center gap-3 text-sm text-ink-soft">
								<span class="w-20 shrink-0">{level.label}</span>
								<input
									type="range"
									min="0"
									max="1"
									step="0.05"
									class="min-w-0 flex-1 accent-[var(--accent)]"
									disabled={!prefs.sound}
									{value}
									aria-valuetext={value === 0 ? 'Off' : `${Math.round(value * 100)}%`}
									oninput={(e) => setLevel(level.key, Number(e.currentTarget.value))}
									onchange={() => level.test && testSound(level.test)}
								/>
								<span class="w-10 shrink-0 text-right tabular-nums">
									{value === 0 ? 'Off' : `${Math.round(value * 100)}%`}
								</span>
							</label>
						{/each}
					</div>

					{#if bedNow.game && (bedNow.tracks.length > 1 || bedNow.ambiences.length > 1)}
						{@const game = bedNow.game}
						<div
							class="grid gap-2.5 border-t border-line pt-3 sm:grid-cols-2"
							class:opacity-60={!prefs.sound}
						>
							{#if bedNow.tracks.length > 1}
								<label class="grid gap-1 text-sm text-ink-soft">
									<span class="label">Music</span>
									<select
										class="field h-10 text-sm"
										disabled={!prefs.sound}
										value={prefs.music[game] ?? ALL_TRACKS}
										onchange={(e) => setMusic(game, e.currentTarget.value)}
									>
										<option value={ALL_TRACKS}>All, in turn</option>
										{#each bedNow.tracks as t (t.id)}<option value={t.id}>{t.title}</option>{/each}
									</select>
								</label>
							{/if}
							{#if bedNow.ambiences.length > 1}
								<label class="grid gap-1 text-sm text-ink-soft">
									<span class="label">Ambience</span>
									<select
										class="field h-10 text-sm"
										disabled={!prefs.sound}
										value={prefs.ambience[game] ?? DEFAULT_AMBIENCE}
										onchange={(e) => setAmbience(game, e.currentTarget.value)}
									>
										<option value={DEFAULT_AMBIENCE}>
											{defaultAmbTitle ? `Default (${defaultAmbTitle})` : 'Default'}
										</option>
										{#each bedNow.ambiences as a (a.id)}
											<option value={a.id}>{a.title}</option>
										{/each}
									</select>
								</label>
							{/if}
						</div>
					{/if}

					<p class="text-xs text-ink-soft">
						Music starts off: turning it up downloads a few megabytes per game.
					</p>
				</div>
			{:else}
				<div class="space-y-4">
					<Switch
						checked={forced || (canRelay && prefs.relayOnly)}
						disabled={!canRelay || forced}
						label="Hide my IP address from other players"
						hint={forced
							? "This site always routes games through its relay, so players never see each other's address."
							: canRelay
								? "Players connect straight to each other, so they can see each other's IP address. With this on, everything goes through this site's relay instead. Applies to tables you open or join from now on."
								: "This site has no relay to route through, so players connect straight to each other and can see each other's IP address."}
						onchange={setRelayOnly}
					/>
					<Switch
						checked={prefs.hideMottos}
						label="Hide other players’ mottos"
						hint="Player cards show only names, avatars and titles."
						onchange={setHideMottos}
					/>
					<a
						href="/privacy"
						onclick={() => (open = false)}
						class="inline-flex min-h-9 items-center text-sm font-medium text-accent hover:underline"
					>
						What else is shared, and with whom
					</a>
				</div>
			{/if}
		</div>
	</div>

	{#snippet footer()}
		<a
			href="/profile"
			onclick={() => (open = false)}
			class="-my-1 flex items-center gap-3 rounded-xl px-2 py-1.5 transition hover:bg-surface-2"
		>
			<Avatar code={profile.avatar} name={profile.name} size={36} />
			<span class="min-w-0 flex-1">
				<span class="block truncate text-sm font-medium">{profile.name || 'Set your name'}</span>
				<span class="block text-xs text-ink-soft">Profile: name, avatar, looks</span>
			</span>
			<Icon name="arrow-right" size={16} class="text-ink-soft" />
		</a>
	{/snippet}
</Sheet>

<style>
	.settings-body {
		display: grid;
		gap: 1rem;
	}
	@media (min-width: 640px) {
		:global(dialog.sheet.settings-sheet) {
			width: min(calc(100vw - 2rem), 34rem);
		}
		.tab-panel {
			min-height: 21rem;
		}
	}
</style>
