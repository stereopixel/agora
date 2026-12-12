/**
 * Renders the long loops (ambience beds and music, `docs/audio.md`) from recordings in
 * `art/audio/src`: each layer is a stretch of a recording, mixed in stereo, made to loop by
 * crossfading its overhang into its start, brought to its loudness and encoded as Ogg Vorbis and
 * MP3 next to the packs. Needs `ffmpeg`.
 *
 *   bun scripts/sfx/loops.ts [name…]
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { SRC, decode } from './layers.js';
import { RATE } from './synth.js';

interface Stretch {
	src: string;
	/** Seconds into the recording. */
	from: number;
	gain?: number;
	hp?: number;
	lp?: number;
}

interface Loop {
	/** Served path without extension, under `static/`. */
	out: string;
	layers: Stretch[];
	/** Seconds of loop (the seam is crossfaded over `xfade` more). */
	length: number;
	xfade: number;
	/** Integrated loudness, LUFS. */
	lufs: number;
}

/** Ambience sits far under the game; music under it too, but carries more. */
export const LOOPS: Record<string, Loop> = {
	'briarwood-amb': {
		out: 'sfx/briarwood/amb',
		length: 60,
		xfade: 3,
		lufs: -30,
		layers: [
			{ src: 'thimras-park/birds-100-165s.ogg', from: 0, hp: 250 },
			{ src: 'thimras-park/wind-100-165s.ogg', from: 0, gain: -6, lp: 3000 }
		]
	},
	'briarwood-glade': {
		out: 'music/briarwood/glade',
		length: 0,
		xfade: 0,
		lufs: -23,
		layers: [{ src: 'nene-forest/beautiful-forest.ogg', from: 0 }]
	},
	'briarwood-bard': {
		out: 'music/briarwood/bard',
		length: 0,
		xfade: 0,
		lufs: -23,
		layers: [{ src: 'randommind-medieval/the-bards-tale-loop.ogg', from: 0 }]
	},
	'briarwood-fire': {
		out: 'music/briarwood/fire',
		length: 0,
		xfade: 0,
		lufs: -23,
		layers: [{ src: 'trex0n-fire/a-small-fire-will-do.ogg', from: 0 }]
	},
	'marchwall-amb': {
		out: 'sfx/marchwall/amb',
		length: 60,
		xfade: 3,
		lufs: -30,
		layers: [
			{ src: 'thimras-park/wind-100-165s.ogg', from: 20, lp: 2500 },
			{ src: 'thimras-park/birds-100-165s.ogg', from: 30, gain: -5, hp: 400 }
		]
	},
	'quayside-amb': {
		out: 'sfx/quayside/amb',
		length: 60,
		xfade: 3,
		lufs: -30,
		layers: [
			{ src: 'thimras-park/wind-100-165s.ogg', from: 10, lp: 2200 },
			{ src: 'thimras-park/birds-100-165s.ogg', from: 15, gain: -8, hp: 500 }
		]
	},
	'marchwall-minstrel': {
		out: 'music/marchwall/minstrel',
		length: 0,
		xfade: 0,
		lufs: -23,
		layers: [{ src: 'randommind-minstrel/minstrel-dance-loop.ogg', from: 0 }]
	},
	'marchwall-explore': {
		out: 'music/marchwall/explore',
		length: 0,
		xfade: 0,
		lufs: -23,
		layers: [{ src: 'randommind-exploration/exploration.mp3', from: 0 }]
	},
	'marchwall-chant': {
		out: 'music/marchwall/chant',
		length: 0,
		xfade: 0,
		lufs: -23,
		layers: [{ src: 'christislord-chant/chant-instrumental.mp3', from: 0 }]
	},
	'briarwood-north': {
		out: 'music/briarwood/north',
		length: 0,
		xfade: 0,
		lufs: -23,
		layers: [{ src: 'spring-northumberland/northumberland.mp3', from: 0 }]
	}
};

/** A stretch as interleaved stereo samples, filtered and at its gain. */
function stretch(s: Stretch, seconds: number): Float32Array {
	const filters = [
		s.hp ? `highpass=f=${s.hp}` : null,
		s.lp ? `lowpass=f=${s.lp}` : null,
		`volume=${s.gain ?? 0}dB`
	].filter(Boolean);
	const args = ['-ss', String(s.from)];
	if (seconds > 0) args.push('-t', String(seconds));
	args.push('-i', join(SRC, s.src), '-af', filters.join(','), '-ac', '2', '-ar', String(RATE));
	return decode(args, s.src);
}

/** The loop: layers summed, the overhang crossfaded into the start so the end meets the top. */
export function mixLoop(parts: Float32Array[], length: number, xfade: number): Float32Array {
	const n = length > 0 ? Math.round(length * RATE) * 2 : Math.max(...parts.map((p) => p.length));
	const x = Math.round(xfade * RATE) * 2;
	const sum = new Float32Array(n + x);
	for (const p of parts) for (let i = 0; i < Math.min(p.length, sum.length); i++) sum[i] += p[i];
	if (!x) return sum.slice(0, n);
	const out = sum.slice(0, n);
	// equal-power crossfade: the overhang fades out over the top as the top fades in
	for (let i = 0; i < x; i++) {
		const t = Math.floor(i / 2) / (x / 2);
		out[i] = sum[i] * Math.sin((t * Math.PI) / 2) + sum[n + i] * Math.cos((t * Math.PI) / 2);
	}
	return out;
}

function render(name: string) {
	const l = LOOPS[name];
	if (!l) throw new Error(`unknown loop ${name}`);
	const parts = l.layers.map((s) => stretch(s, l.length > 0 ? l.length + l.xfade : 0));
	const mix = mixLoop(parts, l.length, l.xfade);
	const tmp = mkdtempSync(join(tmpdir(), 'loop-'));
	try {
		const raw = join(tmp, 'mix.f32');
		writeFileSync(raw, Buffer.from(mix.buffer));
		const out = join(import.meta.dir, '../../static', l.out);
		mkdirSync(dirname(out), { recursive: true });
		const input = ['-f', 'f32le', '-ar', String(RATE), '-ac', '2', '-i', raw];
		const norm = ['-af', `loudnorm=I=${l.lufs}:TP=-2:LRA=11:linear=true`, '-ar', String(RATE)];
		for (const [ext, codec] of [
			['ogg', ['-c:a', 'libvorbis', '-q:a', '3']],
			['mp3', ['-c:a', 'libmp3lame', '-b:a', '128k']]
		] as const) {
			const r = spawnSync('ffmpeg', [
				'-y',
				'-v',
				'error',
				...input,
				// a fixed stream serial, so the same loop encodes to the same bytes
				'-fflags',
				'+bitexact',
				...norm,
				...codec,
				`${out}.${ext}`
			]);
			if (r.status !== 0) throw new Error(`ffmpeg failed for ${out}.${ext}: ${r.stderr}`);
		}
		console.log(`${name}: ${(mix.length / 2 / RATE).toFixed(1)} s → static/${l.out}.{ogg,mp3}`);
	} finally {
		rmSync(tmp, { recursive: true, force: true });
	}
}

if (import.meta.main)
	for (const name of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(LOOPS))
		render(name);
