/**
 * Renders the sound packs to `static/sfx/<pack>/`: every sound of a pack back to back in one file
 * (an audio sprite) as Ogg Vorbis and MP3, plus `manifest.json` with where each starts. The
 * files are committed; run `just sfx` (or `bun scripts/sfx/render.ts`) after changing a recipe.
 * Needs `ffmpeg`. Deterministic: the same recipes give the same samples.
 *
 *   bun scripts/sfx/render.ts [pack…]
 */
import { mkdirSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { UI_SOUNDS } from '../../src/lib/audio/ids.js';
import { BRIARWOOD_SOUNDS } from '../../src/lib/games/briarwood/sound-ids.js';
import { DRIFTWAKE_SOUNDS } from '../../src/lib/games/driftwake/sound-ids.js';
import type { Manifest } from '../../src/lib/audio/manifest.js';
import { EMBERHOLM_SOUNDS } from '../../src/lib/games/emberholm/sound-ids.js';
import { QUAYSIDE_SOUNDS } from '../../src/lib/games/quayside/sound-ids.js';
import { BRIARWOOD, DRIFTWAKE, EMBERHOLM, QUAYSIDE, UI } from './recipes.js';
import { RATE, type Samples } from './synth.js';

/** Silence between sounds in the sprite, so encoder padding never bleeds into a neighbour. */
const PAD = 0.12;

const PACKS: Record<string, Record<string, () => Samples>> = {
	ui: UI,
	emberholm: EMBERHOLM,
	quayside: QUAYSIDE,
	briarwood: BRIARWOOD,
	driftwake: DRIFTWAKE
};
/** The ids each pack must have, in file order (the TS lists the player and tests share). */
const IDS: Record<string, readonly string[]> = {
	ui: UI_SOUNDS,
	emberholm: EMBERHOLM_SOUNDS,
	quayside: QUAYSIDE_SOUNDS,
	briarwood: BRIARWOOD_SOUNDS,
	driftwake: DRIFTWAKE_SOUNDS
};

/** A 16-bit mono WAV. */
function wav(s: Samples): Buffer {
	const data = Buffer.alloc(s.length * 2);
	s.forEach((v, i) => data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), i * 2));
	const h = Buffer.alloc(44);
	h.write('RIFF', 0);
	h.writeUInt32LE(36 + data.length, 4);
	h.write('WAVEfmt ', 8);
	h.writeUInt32LE(16, 16);
	h.writeUInt16LE(1, 20);
	h.writeUInt16LE(1, 22);
	h.writeUInt32LE(RATE, 24);
	h.writeUInt32LE(RATE * 2, 28);
	h.writeUInt16LE(2, 32);
	h.writeUInt16LE(16, 34);
	h.write('data', 36);
	h.writeUInt32LE(data.length, 40);
	return Buffer.concat([h, data]);
}

function encode(wavFile: string, out: string, args: string[]) {
	const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wavFile, ...args, out], {
		stdio: 'inherit'
	});
	if (r.status !== 0) throw new Error(`ffmpeg failed for ${out}`);
}

function render(pack: string) {
	const recipes = PACKS[pack];
	if (!recipes) throw new Error(`unknown pack ${pack}`);
	const ids = IDS[pack];
	const sprites: Manifest['sprites'] = {};
	const parts: Samples[] = [];
	let at = PAD;
	parts.push(new Float32Array(Math.round(PAD * RATE)));
	for (const id of ids) {
		const make = recipes[id];
		if (!make) throw new Error(`pack ${pack} has no recipe for ${id}`);
		const s = make();
		sprites[id] = { start: +at.toFixed(4), dur: +(s.length / RATE).toFixed(4) };
		parts.push(s, new Float32Array(Math.round(PAD * RATE)));
		at += s.length / RATE + PAD;
	}
	const all = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
	let o = 0;
	for (const p of parts) {
		all.set(p, o);
		o += p.length;
	}
	const dir = join(import.meta.dir, '../../static/sfx', pack);
	mkdirSync(dir, { recursive: true });
	const tmp = mkdtempSync(join(tmpdir(), 'sfx-'));
	try {
		const src = join(tmp, `${pack}.wav`);
		writeFileSync(src, wav(all));
		encode(src, join(dir, `${pack}.ogg`), ['-c:a', 'libvorbis', '-q:a', '3']);
		encode(src, join(dir, `${pack}.mp3`), ['-c:a', 'libmp3lame', '-q:a', '4']);
	} finally {
		rmSync(tmp, { recursive: true, force: true });
	}
	const manifest: Manifest = { pack, files: { ogg: `${pack}.ogg`, mp3: `${pack}.mp3` }, sprites };
	writeFileSync(join(dir, 'manifest.json'), JSON.stringify(manifest, null, '\t') + '\n');
	console.log(`${pack}: ${ids.length} sounds, ${(all.length / RATE).toFixed(1)} s`);
}

for (const pack of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(PACKS))
	render(pack);
