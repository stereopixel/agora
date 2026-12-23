/**
 * Builds the music (`src/lib/audio/tracks.ts`, `docs/audio.md`): fetches each original once into
 * `art/audio/music/` (not in git: they are large), checks it is the file we chose, plays a short
 * loop through a few times so it lasts, brings it to one loudness and writes
 * `static/music/<id>.mp3`. Needs `ffmpeg`.
 *
 *   bun scripts/sfx/music.ts [id…]
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { TRACKS, type Source, type TrackId } from '../../src/lib/audio/tracks.js';

const CACHE = join(import.meta.dir, '../../../art/audio/music');
const OUT = join(import.meta.dir, '../../static/music');
/** Integrated loudness: under the game's own sounds. */
const LUFS = -20;
/** Seconds the last pass of a looped track takes to fade away. */
const TAIL = 5;

function run(cmd: string, args: string[]): string {
	const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 1 << 26 });
	if (r.status !== 0) throw new Error(`${cmd} failed: ${r.stderr}`);
	return r.stdout + r.stderr;
}

async function original(id: string, t: Source): Promise<string> {
	const file = join(CACHE, id + extname(new URL(t.url).pathname));
	if (!existsSync(file)) {
		const res = await fetch(t.url);
		if (!res.ok) throw new Error(`${id}: ${res.status} from ${t.url}`);
		writeFileSync(file, Buffer.from(await res.arrayBuffer()));
	}
	const sha = createHash('sha256').update(readFileSync(file)).digest('hex').slice(0, 16);
	if (sha !== t.sha) throw new Error(`${id}: not the file we chose (${sha})`);
	return file;
}

async function build(id: TrackId) {
	const t: Source = TRACKS[id];
	const src = await original(id, t);
	const probe = ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', src];
	const secs = Number(run('ffprobe', probe)) * (t.times ?? 1);
	const heard = run('ffmpeg', [
		'-hide_banner',
		'-nostats',
		'-i',
		src,
		'-af',
		'ebur128',
		'-f',
		'null',
		'-'
	]);
	const loud = Number(/I:\s+(-?[\d.]+) LUFS/.exec(heard.split('Summary:')[1] ?? '')?.[1]);
	if (!Number.isFinite(loud)) throw new Error(`${id}: could not measure its loudness`);
	// one gain for the whole track, so its quiet parts stay quiet; the limiter catches the peaks
	const filters = [`volume=${(LUFS - loud).toFixed(2)}dB`, 'alimiter=limit=0.8:level=false'];
	if (t.times) filters.push(`afade=t=out:st=${(secs - TAIL).toFixed(2)}:d=${TAIL}`);
	run('ffmpeg', [
		...['-y', '-v', 'error', '-stream_loop', String((t.times ?? 1) - 1), '-i', src],
		...['-map', '0:a', '-map_metadata', '-1', '-af', filters.join(','), '-ac', '2', '-ar', '44100'],
		...['-c:a', 'libmp3lame', '-b:a', '96k', '-fflags', '+bitexact', join(OUT, `${id}.mp3`)]
	]);
	console.log(`${id}: ${(secs / 60).toFixed(1)} min`);
}

mkdirSync(CACHE, { recursive: true });
mkdirSync(OUT, { recursive: true });
const ids = (process.argv.length > 2 ? process.argv.slice(2) : Object.keys(TRACKS)) as TrackId[];
const lane = async () => {
	for (let id = ids.shift(); id; id = ids.shift()) await build(id);
};
await Promise.all([lane(), lane(), lane(), lane()]);
