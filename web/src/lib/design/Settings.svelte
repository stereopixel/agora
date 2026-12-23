<!--
	Preferences for this browser, all on one page: two columns where there is room, one on a phone.
	Every row says what it does in a few words; the parts are in `settings/`.
-->
<script lang="ts">
	import { relayAvailable, runtimeConfig } from '#lib/config.js';
	import {
		prefs,
		setConfirmMoves,
		setHideMottos,
		setKeepNews,
		setNotifyTurns,
		setRelayOnly,
		setSeatShapes,
		setSpeed,
		setTheme
	} from '#lib/prefs.svelte.js';
	import { profile } from '#lib/profile/profile.svelte.js';
	import { notifyBlocker, permission } from '#lib/notify/turn.svelte.js';
	import Avatar from './Avatar.svelte';
	import Icon from './Icon.svelte';
	import Sheet from './Sheet.svelte';
	import Switch from './Switch.svelte';
	import ViewPicker from './ViewPicker.svelte';
	import Choice from './settings/Choice.svelte';
	import Group from './settings/Group.svelte';
	import SoundSettings from './settings/SoundSettings.svelte';

	let { open = $bindable() }: { open: boolean } = $props();

	/** Read when Settings opens, so a permission changed in the browser shows. */
	const blocker = $derived(open ? notifyBlocker() : null);
	let refused = $state(false);
	const notifyHint = $derived(
		blocker ??
			(refused || (open && permission() === 'denied')
				? "Blocked for this site. Allow notifications in your browser's site settings first."
				: 'Online games only, when you are in another tab.')
	);

	const canRelay = relayAvailable();
	/** The deployment relays everyone anyway. */
	const forced = runtimeConfig().relayOnly;
</script>

<Sheet bind:open title="Settings" variant="center" class="settings-sheet">
	<div class="groups">
		<div class="col">
			<SoundSettings />
			<Group title="Display" icon="palette">
				<Choice
					label="Theme"
					options={[
						{ value: 'system', label: 'Auto' },
						{ value: 'light', label: 'Light' },
						{ value: 'dark', label: 'Dark' }
					]}
					value={prefs.theme}
					onchange={setTheme}
				/>
				<Switch
					checked={prefs.seatShapes}
					label="Shapes on player colours"
					hint="Tells players apart without colour."
					onchange={setSeatShapes}
				/>
				<ViewPicker />
			</Group>
		</div>
		<div class="col">
			<Group title="At the table" icon="cards">
				<Choice
					label="Animation speed"
					hint="Only for you."
					options={[
						{ value: 'slow', label: 'Slow' },
						{ value: 'normal', label: 'Normal' },
						{ value: 'fast', label: 'Fast' }
					]}
					value={prefs.speed}
					onchange={setSpeed}
				/>
				<Switch
					checked={prefs.confirmMoves}
					label="Confirm each move"
					hint="The first tap shows the move, the second makes it."
					onchange={setConfirmMoves}
				/>
				<Switch
					checked={prefs.keepNews}
					label="Keep updates on screen"
					hint="Who won and lost what stays until you press OK."
					onchange={setKeepNews}
				/>
				<Switch
					bind:checked={prefs.notifyTurns}
					label="Notify me when it's my move"
					hint={notifyHint}
					disabled={!!blocker}
					onchange={async (on) => {
						// the switch shows the answer: back off when the browser refuses
						const now = await setNotifyTurns(on);
						refused = on && !now;
					}}
				/>
			</Group>
			<Group title="Privacy" icon="shield">
				<Switch
					checked={forced || (canRelay && prefs.relayOnly)}
					disabled={!canRelay || forced}
					label="Hide my IP address"
					hint={forced
						? 'Always on here: this site relays every game.'
						: canRelay
							? "Relays your games, so players can't see it. From your next table on."
							: 'This site has no relay, so players can see it.'}
					onchange={setRelayOnly}
				/>
				<Switch
					checked={prefs.hideMottos}
					label="Hide other players’ mottos"
					onchange={setHideMottos}
				/>
				<a href="/privacy" onclick={() => (open = false)} class="more-link">
					What else is shared, and with whom <Icon name="arrow-right" size={16} />
				</a>
			</Group>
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
	.groups,
	.col {
		display: grid;
		align-content: start;
		gap: 0.875rem;
	}
	.more-link {
		display: flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.375rem;
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--accent);
	}
	.more-link:hover {
		text-decoration: underline;
	}
	@media (min-width: 800px) {
		:global(dialog.sheet.settings-sheet) {
			width: min(calc(100vw - 2rem), 56rem);
			max-height: 94dvh;
		}
		.groups {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
</style>
