/**
 * The browser's player: WebAudio, this browser's sound settings, unlocked by the first tap or key.
 */
import { prefs } from '../prefs.svelte.js';
import { Sfx } from './sfx.js';
import { webAudioBackend } from './webaudio.js';

let shared: Sfx | null = null;

/** Whether a tap or key has let this page play audio yet. */
export const audio = $state({ unlocked: false });

/** The format this browser plays: Ogg Vorbis where it can, MP3 otherwise (Safari). */

/** The browser's player (made on first use; the first tap or key unlocks it). */
export function sfx(): Sfx {
	if (shared) return shared;
	shared = new Sfx({
		backend:
			typeof window === 'undefined'
				? { format: () => 'ogg', resume: async () => {}, decode: async () => null, play: () => {} }
				: webAudioBackend(),
		source: {
			json: async (url) => (await fetch(url)).json(),
			bytes: async (url) => (await fetch(url)).arrayBuffer()
		},
		enabled: () => prefs.sound,
		volume: () => prefs.volume,
		mix: (bus) => prefs.mix[bus]
	});
	if (typeof window !== 'undefined') {
		const unlock = () => {
			void shared?.unlock().then(() => (audio.unlocked = true));
			window.removeEventListener('pointerdown', unlock);
			window.removeEventListener('keydown', unlock);
		};
		window.addEventListener('pointerdown', unlock);
		window.addEventListener('keydown', unlock);
	}
	return shared;
}
