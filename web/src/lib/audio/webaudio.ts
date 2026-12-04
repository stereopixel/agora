import type { Backend } from './sfx.js';

/** WebAudio: one context, one gain-and-pan chain per sound. */
export function webAudioBackend(): Backend {
	let ctx: AudioContext | null = null;
	const get = () => (ctx ??= new AudioContext());
	return {
		format: () =>
			document.createElement('audio').canPlayType('audio/ogg; codecs="vorbis"') ? 'ogg' : 'mp3',
		resume: async () => {
			const c = get();
			if (c.state === 'suspended') await c.resume();
		},
		decode: (data) => get().decodeAudioData(data),
		play: (buffer, sprite, o) => {
			const c = get();
			if (c.state !== 'running') return;
			const src = c.createBufferSource();
			src.buffer = buffer as AudioBuffer;
			src.playbackRate.value = o.rate;
			const gain = c.createGain();
			gain.gain.value = o.gain;
			const pan = c.createStereoPanner();
			pan.pan.value = o.pan;
			src.connect(gain).connect(pan).connect(c.destination);
			src.start(c.currentTime + o.delay, sprite.start, sprite.dur);
		}
	};
}
