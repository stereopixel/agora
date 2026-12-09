/**
 * The browser's one audio graph: every sound and loop ends in a gentle compressor before the
 * speakers, so a battle's stacked hits never clip. Made on first use; a browser starts it only
 * after a tap or key (`browser.svelte.ts` unlocks it).
 */
let ctx: AudioContext | null = null;
let out: AudioNode | null = null;

export function audioContext(): AudioContext {
	return (ctx ??= new AudioContext());
}

/** Where every sound connects: the compressor in front of the speakers. */
export function output(): AudioNode {
	if (out) return out;
	const c = audioContext();
	const comp = c.createDynamicsCompressor();
	comp.threshold.value = -10;
	comp.knee.value = 8;
	comp.ratio.value = 4;
	comp.attack.value = 0.003;
	comp.release.value = 0.2;
	comp.connect(c.destination);
	return (out = comp);
}

let format: 'ogg' | 'mp3' | null = null;

/** The file type this browser plays: Ogg Vorbis where it can, else MP3 (worked out once). */
export function audioFormat(): 'ogg' | 'mp3' {
	if (format) return format;
	if (typeof document === 'undefined') return 'mp3';
	const ogg = document.createElement('audio').canPlayType('audio/ogg; codecs="vorbis"');
	return (format = ogg ? 'ogg' : 'mp3');
}
