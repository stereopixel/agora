/**
 * The synthesised pack still waiting for its M16 refit (driftwake; `docs/audio.md`). How each sound is made. Every recipe returns mono samples. Keep them short and quiet in
 * character: these play dozens of times in a game.
 */
import { addNoise, addTone, finish, silent, type Samples } from './synth.js';

type Recipe = () => Samples;
const make = (sec: number, f: (s: Samples) => void, peak = 0.8): Samples => {
	const s = silent(sec);
	f(s);
	return finish(s, peak);
};

/** Driftwake: drives spooling up, a job's chime or its dull end, a module bolted in, a fanfare. */
export const DRIFTWAKE: Record<string, Recipe> = {
	// drives spooling up: a low hum rising under a widening hiss
	'driftwake.launch': () =>
		make(
			0.9,
			(s) => {
				addTone(s, {
					freq: (t) => 70 + 160 * t,
					dur: 0.85,
					attack: 0.25,
					curve: 3,
					wave: 'saw',
					gain: 0.22,
					partials: [1, 2]
				});
				addNoise(s, {
					dur: 0.85,
					lowpass: (t) => 400 + 5000 * t,
					highpass: 200,
					attack: 0.4,
					curve: 3,
					seed: 80,
					gain: 0.3
				});
			},
			0.5
		),
	// a job done: two bright strokes and a shimmer
	'driftwake.done': () =>
		make(
			0.9,
			(s) => {
				addTone(s, { freq: 784, dur: 0.5, curve: 5, partials: [1, 2.76, 5.4], gain: 0.4 });
				addTone(s, {
					freq: 1175,
					dur: 0.7,
					at: 0.11,
					curve: 5,
					partials: [1, 2.76, 5.4],
					gain: 0.4
				});
				addNoise(s, {
					dur: 0.4,
					at: 0.12,
					lowpass: 12000,
					highpass: 6000,
					curve: 5,
					seed: 81,
					gain: 0.08
				});
			},
			0.5
		),
	// a job failed: a dull falling pair
	'driftwake.failed': () =>
		make(
			0.75,
			(s) => {
				addTone(s, {
					freq: (t) => 262 - 60 * t,
					dur: 0.5,
					curve: 4,
					wave: 'tri',
					partials: [1, 2.01],
					gain: 0.4
				});
				addTone(s, {
					freq: (t) => 196 - 50 * t,
					dur: 0.55,
					at: 0.16,
					curve: 4,
					wave: 'tri',
					gain: 0.35
				});
			},
			0.45
		),
	// a module bolted in: a clunk, then a servo settling
	'driftwake.install': () =>
		make(
			0.5,
			(s) => {
				addTone(s, {
					freq: (t) => 150 - 200 * t,
					dur: 0.12,
					wave: 'tri',
					curve: 9,
					partials: [1, 2.3, 3.7]
				});
				addNoise(s, { dur: 0.04, lowpass: 6000, highpass: 900, curve: 7, seed: 82, gain: 0.5 });
				addTone(s, {
					freq: (t) => 900 - 500 * t,
					dur: 0.25,
					at: 0.16,
					wave: 'square',
					curve: 5,
					gain: 0.06
				});
			},
			0.55
		),
	// an ambition claimed: a rising fanfare
	'driftwake.claim': () =>
		make(
			1.1,
			(s) => {
				[523, 659, 784, 1047].forEach((f, i) =>
					addTone(s, {
						freq: f,
						dur: 0.55,
						at: i * 0.09,
						curve: 5,
						wave: 'tri',
						partials: [1, 2, 3],
						gain: 0.32
					})
				);
			},
			0.5
		)
};
