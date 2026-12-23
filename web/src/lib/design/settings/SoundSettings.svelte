<!-- Sound: on or off, how loud the game is, how loud the music is, and what is playing. -->
<script lang="ts">
	import { sfx } from '#lib/audio/browser.svelte.js';
	import { musicNow } from '#lib/audio/music.svelte.js';
	import { prefs, setEffects, setMusic, setRepeat, setSound } from '#lib/prefs.svelte.js';
	import Icon from '../Icon.svelte';
	import Switch from '../Switch.svelte';
	import Dial from './Dial.svelte';
	import Group from './Group.svelte';

	const track = $derived(prefs.sound && prefs.music > 0 ? musicNow.track : null);
	const repeating = $derived(!!musicNow.game && prefs.repeats[musicNow.game] === track?.id);

	/** Hear a game sound at the level just set. */
	const sample = () =>
		void sfx()
			.load('ui')
			.then(() => sfx().play({ id: 'ui.confirm', bus: 'fx' }));
</script>

<Group title="Sound" icon="volume">
	<Switch checked={prefs.sound} label="All sound" onchange={setSound} />
	<Dial
		label="Game sounds"
		hint="Pieces, dice, buttons"
		value={prefs.effects}
		disabled={!prefs.sound}
		oninput={setEffects}
		onset={sample}
	/>
	<div>
		<Dial
			label="Music"
			hint="Plays at the table"
			value={prefs.music}
			disabled={!prefs.sound}
			oninput={setMusic}
		/>
		{#if track && musicNow.game}
			{@const game = musicNow.game}
			<div class="mb-2.5 flex items-center gap-2 rounded-lg bg-sunken py-1 pr-1 pl-3">
				<span class="min-w-0 flex-1 leading-tight">
					<span class="block truncate text-sm font-semibold">{track.title}</span>
					<span class="block truncate text-xs text-ink-soft">{track.by}</span>
				</span>
				<button
					type="button"
					class="btn btn-sm {repeating ? 'btn-primary' : 'btn-ghost'}"
					aria-pressed={repeating}
					onclick={() => setRepeat(game, repeating ? null : track.id)}
				>
					<Icon name="repeat" size={16} />Repeat
				</button>
				<button
					type="button"
					class="btn btn-sm btn-ghost"
					onclick={() => {
						setRepeat(game, null);
						musicNow.skip();
					}}
				>
					<Icon name="skip" size={16} />Next
				</button>
			</div>
		{/if}
	</div>
</Group>
