import { audioContext, audioFormat, output } from './graph.js';
import type { Backend } from './sfx.js';

/** WebAudio: the shared context, one gain-and-pan chain per sound into the graph's output. */
export function webAudioBackend(): Backend {
	return {
		format: audioFormat,
		resume: async () => {
			const c = audioContext();
			if (c.state === 'suspended') await c.resume();
		},
		decode: (data) => audioContext().decodeAudioData(data),
		play: (buffer, sprite, o) => {
			const c = audioContext();
			if (c.state !== 'running') return;
			const src = c.createBufferSource();
			src.buffer = buffer as AudioBuffer;
			src.playbackRate.value = o.rate;
			const gain = c.createGain();
			gain.gain.value = o.gain;
			const pan = c.createStereoPanner();
			pan.pan.value = o.pan;
			src.connect(gain).connect(pan).connect(output());
			src.start(c.currentTime + o.delay, sprite.start, sprite.dur);
		}
	};
}
