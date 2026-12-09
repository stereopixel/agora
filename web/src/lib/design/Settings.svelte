<!--
	Preferences for this browser: a way to your profile, the theme, the deck colours and whether other players
	may see your address.
-->
<script lang="ts">
	import Segmented from './Segmented.svelte';
	import Sheet from './Sheet.svelte';
	import Switch from './Switch.svelte';
	import Card from './Card.svelte';
	import { relayAvailable, runtimeConfig } from '#lib/config.js';
	import {
		prefs,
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
	import { ALL_TRACKS } from '#lib/audio/beds.js';
	import { bedNow } from '#lib/audio/beds.svelte.js';
	import Icon from './Icon.svelte';

	let { open = $bindable() }: { open: boolean } = $props();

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
	const canRelay = relayAvailable();
	/** The deployment relays everyone anyway. */
	const forced = runtimeConfig().relayOnly;
</script>

<Sheet bind:open title="Settings" variant="side">
	<div class="space-y-7">
		<a
			href="/profile"
			class="panel flex items-center gap-3 p-3 pr-4 transition hover:border-line-strong"
		>
			<Avatar code={profile.avatar} name={profile.name} size={48} />
			<span class="min-w-0 flex-1">
				<span class="block truncate font-medium">{profile.name || 'Set your name'}</span>
				<span class="block text-sm text-ink-soft">Your profile: name, avatar, looks</span>
			</span>
			<Icon name="arrow-right" size={18} class="text-ink-soft" />
		</a>

		<div>
			<span class="label mb-2 block" id="theme-label">Theme</span>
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

		<div>
			<span class="label mb-2 block">Card colours</span>
			<Segmented
				options={[
					{ value: 'two', label: 'Two colours' },
					{ value: 'four', label: 'Four colours' }
				]}
				value={prefs.fourColour ? 'four' : 'two'}
				label="Card colours"
				onchange={(v) => setFourColour(v === 'four')}
			/>
			<div class="mt-3 flex gap-2 rounded-xl bg-table p-3">
				<Card face={{ suit: 'clubs', rank: 9 }} class="w-12" />
				<Card face={{ suit: 'diamonds', rank: 12 }} class="w-12" />
				<Card face={{ suit: 'spades', rank: 14 }} class="w-12" />
				<Card face={{ suit: 'hearts', rank: 5 }} class="w-12" />
			</div>
			<p class="mt-2 text-xs leading-relaxed text-ink-soft">
				Four colours tell suits apart at a glance, even on a small screen.
			</p>
			<Switch
				class="mt-3"
				checked={prefs.seatShapes}
				label="Shapes on player colours"
				hint="Each player also gets a shape (circle, square, triangle…) on their pieces and badges, so you can tell them apart without relying on colour."
				onchange={setSeatShapes}
			/>
			<Switch
				class="mt-3"
				checked={prefs.hexNumbers}
				label="Hex numbers on Dustreach’s board"
				hint="Numbers every hex and rules the rows and columns, as the rule book names them."
				onchange={setHexNumbers}
			/>
		</div>

		<div>
			<span class="label mb-2 block">Moves</span>
			<Switch
				checked={prefs.confirmMoves}
				label="Confirm each move"
				hint="Tapping a card or a spot shows where it would go; tap again, or press the button, to make the move. Off: one tap plays it. Plans made in secret (like building in Quayside) always wait for Done."
				onchange={setConfirmMoves}
			/>
			<Switch
				class="mt-3"
				checked={prefs.keepNews}
				label="Keep updates until I dismiss them"
				hint="Who got and lost what also queues up on the table until you press OK. Nobody waits for you. Off: it shows for a moment and fades. In every game with things to gain and lose."
				onchange={setKeepNews}
			/>
		</div>

		<div>
			<span class="label mb-2 block">Sound</span>
			<Switch
				checked={prefs.sound}
				label="Sound"
				hint="Dice, cards, building and your turn, plus each game's ambience and music. Sound never carries information the screen doesn't also show."
				onchange={setSound}
			/>
			<div class="mt-3 grid gap-1" class:opacity-60={!prefs.sound}>
				{#each LEVELS as level (level.key)}
					{@const value = level.key === 'master' ? prefs.volume : prefs.mix[level.key]}
					<label class="flex min-h-11 items-center gap-3 text-sm text-ink-soft">
						<span class="w-24 shrink-0">{level.label}</span>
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
				{#if bedNow.game && bedNow.tracks.length > 1}
					{@const game = bedNow.game}
					<label class="flex min-h-11 items-center gap-3 text-sm text-ink-soft">
						<span class="w-24 shrink-0">Track</span>
						<select
							class="field min-w-0 flex-1"
							disabled={!prefs.sound}
							value={prefs.music[game] ?? ALL_TRACKS}
							onchange={(e) => setMusic(game, e.currentTarget.value)}
						>
							<option value={ALL_TRACKS}>All, in turn</option>
							{#each bedNow.tracks as t (t.id)}<option value={t.id}>{t.title}</option>{/each}
						</select>
					</label>
				{/if}
				<p class="text-xs text-ink-soft">
					Music starts off: turning it up downloads a few megabytes per game.
				</p>
			</div>
		</div>

		<div>
			<span class="label mb-2 block">Privacy</span>
			<Switch
				checked={forced || (canRelay && prefs.relayOnly)}
				disabled={!canRelay || forced}
				label="Hide my IP address from other players"
				hint={forced
					? "This site always routes games through its relay, so players never see each other's address."
					: canRelay
						? "Players connect straight to each other, so they can see each other's IP address. With this on, everything goes through this site's relay instead. It can be a little slower. Applies to tables you open or join from now on."
						: "This site has no relay to route through, so players connect straight to each other and can see each other's IP address."}
				onchange={setRelayOnly}
			/>
			<Switch
				class="mt-3"
				checked={prefs.hideMottos}
				label="Hide other players’ mottos"
				hint="Player cards show only names, avatars and titles."
				onchange={setHideMottos}
			/>
			<a
				href="/privacy"
				class="mt-1 inline-flex min-h-11 items-center text-sm font-medium text-accent hover:underline"
			>
				What else is shared, and with whom
			</a>
		</div>
	</div>
</Sheet>
