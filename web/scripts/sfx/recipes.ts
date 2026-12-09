/**
 * The synthesised packs still waiting for their M16 refit (emberholm, quayside, driftwake; `docs/audio.md`). How each sound is made. Every recipe returns mono samples. Keep them short and quiet in
 * character: these play dozens of times in a game.
 */
import { addNoise, addTone, finish, silent, type Samples } from './synth.js';

type Recipe = () => Samples;
const make = (sec: number, f: (s: Samples) => void, peak = 0.8): Samples => {
	const s = silent(sec);
	f(s);
	return finish(s, peak);
};

/** Emberholm's own sounds: the robber, Ashfleet's fleet and guards, Tidewild's ships and sea. */
export const EMBERHOLM: Record<string, Recipe> = {
	// a heavy stone set down
	'emberholm.robber': () =>
		make(
			0.45,
			(s) => {
				addTone(s, {
					freq: (t) => 110 - 60 * t,
					dur: 0.4,
					curve: 6,
					wave: 'tri',
					partials: [1, 1.5]
				});
				addNoise(s, { dur: 0.08, lowpass: 900, curve: 6, gain: 0.5, seed: 31 });
			},
			0.85
		),
	// a low horn, twice, from far off
	'emberholm.fleet': () =>
		make(
			1.3,
			(s) => {
				[0, 0.55].forEach((at) =>
					addTone(s, {
						freq: 98,
						dur: 0.6,
						at,
						attack: 0.08,
						curve: 3,
						wave: 'square',
						gain: 0.25,
						partials: [1, 2]
					})
				);
				addNoise(s, { dur: 1.2, lowpass: 400, curve: 2, attack: 0.2, gain: 0.15, seed: 32 });
			},
			0.6
		),
	// stakes driven in
	'emberholm.palisade': () =>
		make(
			0.4,
			(s) =>
				[0, 0.1, 0.2].forEach((at, i) => {
					addTone(s, {
						freq: 240 - i * 20,
						dur: 0.1,
						at,
						wave: 'tri',
						curve: 9,
						partials: [1, 2.4]
					});
					addNoise(s, {
						dur: 0.03,
						at,
						lowpass: 3500,
						highpass: 600,
						curve: 6,
						seed: 33 + i,
						gain: 0.4
					});
				}),
			0.75
		),
	// a short metal tap
	'emberholm.guard': () =>
		make(
			0.35,
			(s) => {
				addTone(s, { freq: 880, dur: 0.3, curve: 8, partials: [1, 2.76, 5.4], gain: 0.4 });
				addNoise(s, { dur: 0.015, highpass: 3000, curve: 4, seed: 36, gain: 0.3 });
			},
			0.55
		),
	'emberholm.improve': () =>
		make(
			0.6,
			(s) =>
				[392, 494, 587].forEach((f, i) =>
					addTone(s, { freq: f, dur: 0.35, at: i * 0.09, curve: 5, wave: 'tri', partials: [1, 2] })
				),
			0.55
		),
	'emberholm.metropolis': () =>
		make(
			1.5,
			(s) => {
				[262, 330, 392, 523].forEach((f, i) =>
					addTone(s, { freq: f, dur: 1.0, at: i * 0.1, curve: 3.5, partials: [1, 2, 3.01] })
				);
				addTone(s, { freq: 131, dur: 1.2, curve: 3, wave: 'tri', gain: 0.4 });
			},
			0.7
		),
	// a card laid down
	'emberholm.card': () =>
		make(
			0.2,
			(s) => {
				addNoise(s, { dur: 0.1, lowpass: 5000, highpass: 1500, curve: 6, seed: 37 });
				addTone(s, { freq: 330, dur: 0.12, at: 0.05, wave: 'tri', curve: 8, gain: 0.3 });
			},
			0.5
		),
	// wood creaks, then water
	'emberholm.ship': () =>
		make(
			0.7,
			(s) => {
				addTone(s, {
					freq: (t) => 150 + 120 * t,
					dur: 0.25,
					wave: 'square',
					gain: 0.12,
					curve: 3,
					attack: 0.04
				});
				addNoise(s, {
					dur: 0.5,
					at: 0.18,
					lowpass: (t) => 3000 - 4000 * t,
					highpass: 300,
					curve: 3,
					attack: 0.05,
					seed: 38,
					gain: 0.5
				});
			},
			0.6
		),
	// mist lifting: a soft shimmer
	'emberholm.reveal': () =>
		make(
			0.9,
			(s) => {
				[1175, 1568, 1976].forEach((f, i) =>
					addTone(s, {
						freq: f,
						dur: 0.6,
						at: i * 0.07,
						attack: 0.05,
						curve: 4,
						partials: [1, 2.01],
						gain: 0.3
					})
				);
				addNoise(s, {
					dur: 0.7,
					highpass: 4000,
					lowpass: 9000,
					attack: 0.1,
					curve: 3,
					seed: 39,
					gain: 0.1
				});
			},
			0.5
		),
	// a bell over a wave
	'emberholm.landfall': () =>
		make(
			1.2,
			(s) => {
				addNoise(s, {
					dur: 0.8,
					lowpass: (t) => 1800 + 1500 * Math.sin(t * 4),
					curve: 2.5,
					attack: 0.2,
					seed: 40,
					gain: 0.3
				});
				addTone(s, { freq: 659, dur: 0.9, at: 0.25, curve: 4, partials: [1, 2.76, 5.4] });
			},
			0.65
		),
	'emberholm.corsair': () =>
		make(
			0.7,
			(s) =>
				[0, 0.22].forEach((at) => {
					addTone(s, {
						freq: (t) => 85 - 30 * t,
						dur: 0.3,
						at,
						curve: 6,
						wave: 'tri',
						partials: [1, 1.6]
					});
					addNoise(s, { dur: 0.05, at, lowpass: 700, curve: 5, seed: 41, gain: 0.4 });
				}),
			0.85
		),
	// soft cloth rustle
	'emberholm.cloth': () =>
		make(
			0.35,
			(s) =>
				addNoise(s, {
					dur: 0.33,
					lowpass: (t) => 1500 + 5000 * t,
					highpass: 500,
					attack: 0.08,
					curve: 3,
					seed: 42
				}),
			0.35
		),
	'emberholm.stage': () =>
		make(
			0.5,
			(s) => {
				addTone(s, { freq: 196, dur: 0.4, curve: 6, wave: 'tri', partials: [1, 2.4] });
				addNoise(s, { dur: 0.06, lowpass: 1500, curve: 6, seed: 43, gain: 0.5 });
				addTone(s, { freq: 392, dur: 0.35, at: 0.12, curve: 6, partials: [1, 2.76], gain: 0.3 });
			},
			0.75
		),
	'emberholm.raid': () =>
		make(
			0.6,
			(s) => {
				addTone(s, {
					freq: 520,
					dur: 0.5,
					curve: 7,
					wave: 'square',
					gain: 0.2,
					partials: [1, 1.5, 2.76]
				});
				addNoise(s, { dur: 0.1, highpass: 1500, curve: 5, seed: 44, gain: 0.5 });
			},
			0.6
		)
};

/** Quayside's own sounds: offers across the table, a handshake, builds opening, a new year. */
export const QUAYSIDE: Record<string, Recipe> = {
	// two soft taps on the table: someone is waiting on you
	'quayside.offer': () =>
		make(
			0.4,
			(s) =>
				[0, 0.14].forEach((at, i) => {
					addTone(s, {
						freq: 420 + i * 70,
						dur: 0.12,
						at,
						wave: 'tri',
						curve: 8,
						partials: [1, 2.4]
					});
					addNoise(s, {
						dur: 0.02,
						at,
						lowpass: 4500,
						highpass: 700,
						curve: 6,
						seed: 50 + i,
						gain: 0.3
					});
				}),
			0.6
		),
	// a deal struck: a low thud and a coin ring
	'quayside.deal': () =>
		make(
			0.7,
			(s) => {
				addTone(s, {
					freq: (t) => 140 - 50 * t,
					dur: 0.2,
					curve: 7,
					wave: 'tri',
					partials: [1, 1.5]
				});
				addTone(s, { freq: 1175, dur: 0.5, at: 0.1, curve: 6, partials: [1, 2.76] });
				addTone(s, { freq: 1568, dur: 0.4, at: 0.18, curve: 7, partials: [1, 2.76], gain: 0.35 });
			},
			0.6
		),
	// shutters lifting: a quick shimmer and a soft sweep
	'quayside.reveal': () =>
		make(
			0.8,
			(s) => {
				[784, 988, 1175, 1568].forEach((f, i) =>
					addTone(s, {
						freq: f,
						dur: 0.45,
						at: i * 0.06,
						attack: 0.02,
						curve: 5,
						partials: [1, 2.01],
						gain: 0.3
					})
				);
				addNoise(s, {
					dur: 0.5,
					lowpass: (t) => 2500 + 5000 * t,
					highpass: 800,
					attack: 0.08,
					curve: 3,
					seed: 54,
					gain: 0.15
				});
			},
			0.55
		),
	// a harbour bell, once, for the year turning over
	'quayside.year': () =>
		make(
			1.3,
			(s) => {
				addTone(s, { freq: 523, dur: 1.1, curve: 4, partials: [1, 2.76, 5.4] });
				addTone(s, { freq: 392, dur: 1.2, at: 0.02, curve: 4, wave: 'tri', gain: 0.3 });
			},
			0.5
		)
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
