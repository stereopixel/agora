/**
 * Painted art to and from the art bucket (docs/deploy.md, "Painted art").
 *
 *   bun scripts/art-publish.ts publish [<game>/<set>…]   upload sets (default: every one built here)
 *   bun scripts/art-publish.ts check                     every manifest set is readable from ART_ORIGIN,
 *                                                        and none built here differs from its pin
 *   bun scripts/art-publish.ts pull [<game>/<set>…]      download sets (default: the manifest's)
 *
 * A set goes to `<game>/<set>/<hash>/…`, its hash taken over its content (`art-sets.ts`), so a
 * published folder never changes: browsers keep it for good, and pages still open on an older
 * build keep loading theirs. `files.json` (the set's file list) is uploaded last, so a folder
 * with one is complete. Then the set's hash goes in `src/lib/skins/art-sets.json`: commit it,
 * and the next build points at that folder.
 *
 * publish needs ART_S3_ENDPOINT, ART_S3_KEY, ART_S3_SECRET, and optionally ART_S3_BUCKET
 * (agora-art) and ART_S3_REGION (us-east-1; R2 takes "auto"). check and pull need ART_ORIGIN,
 * where browsers read the bucket (http://localhost:4380/art-sets for `just up`).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { ART_DIR, MANIFEST, localSets, setFiles, setHash } from './art-sets.ts';

const IMMUTABLE = 'public, max-age=31536000, immutable';
const PARALLEL = 8;

const TYPES: Record<string, string> = {
	webp: 'image/webp',
	png: 'image/png',
	jpg: 'image/jpeg',
	jpeg: 'image/jpeg',
	svg: 'image/svg+xml',
	json: 'application/json'
};
const typeOf = (f: string) =>
	TYPES[f.split('.').pop()!.toLowerCase()] ?? 'application/octet-stream';

const fail = (msg: string): never => {
	console.error(`art: ${msg}`);
	process.exit(1);
};

const env = (name: string, fallback?: string) =>
	process.env[name] || fallback || fail(`set ${name} (see the header of scripts/art-publish.ts)`);

const readManifest = (): Record<string, string> =>
	existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, 'utf8')) : {};

function writeManifest(m: Record<string, string>) {
	const sorted = Object.fromEntries(Object.entries(m).sort(([a], [b]) => a.localeCompare(b)));
	writeFileSync(MANIFEST, JSON.stringify(sorted, null, '\t') + '\n');
}

/** Runs `job` over `items`, `PARALLEL` at a time. */
async function each<T>(items: T[], job: (item: T) => Promise<void>) {
	let next = 0;
	const worker = async () => {
		while (next < items.length) await job(items[next++]!);
	};
	await Promise.all(Array.from({ length: Math.min(PARALLEL, items.length) }, worker));
}

/** fetch, stopping with a plain message when nothing answers. */
async function send(url: string, init: RequestInit): Promise<Response> {
	try {
		return await fetch(url, init);
	} catch (e) {
		return fail(`no answer from ${new URL(url).origin}: ${(e as Error).message}`);
	}
}

/** A failed response, for the person running this: status, the S3 error code if it sent one,
 * and which server answered. */
async function why(r: Response): Promise<string> {
	const body = r.status === 200 || r.headers.get('content-length') === '0' ? '' : await r.text();
	const code = /<Code>([^<]+)<\/Code>/.exec(body)?.[1];
	const server = r.headers.get('server') ?? 'unknown server';
	const hint =
		r.status === 403
			? ' (check ART_S3_KEY and ART_S3_SECRET match the deployment)'
			: r.status >= 500 || r.status === 200
				? ' (is the endpoint routed to the rustfs service, port 9000?)'
				: '';
	return `HTTP ${r.status}${code ? ` ${code}` : body ? ` ${body.slice(0, 120).replace(/\s+/g, ' ')}` : ''} from ${server}${hint}`;
}

const isSet = (k: string) => /^[a-z0-9-]+\/[a-z0-9-]+$/.test(k) || fail(`not <game>/<set>: ${k}`);

async function publish(sets: string[]) {
	const s3 = new Bun.S3Client({
		endpoint: env('ART_S3_ENDPOINT'),
		bucket: env('ART_S3_BUCKET', 'agora-art'),
		accessKeyId: env('ART_S3_KEY'),
		secretAccessKey: env('ART_S3_SECRET'),
		region: env('ART_S3_REGION', 'us-east-1')
	});
	/** A signed PUT carrying the headers the bucket keeps and serves (Bun's own write can't set
	 * Cache-Control). */
	const put = async (key: string, body: Uint8Array | string, type: string) => {
		const url = s3.presign(key, { method: 'PUT', expiresIn: 600 });
		const r = await send(url, {
			method: 'PUT',
			body,
			headers: { 'Content-Type': type, 'Cache-Control': IMMUTABLE }
		});
		if (!r.ok) fail(`upload ${key}: ${await why(r)}`);
	};
	/** A signed HEAD: whether the bucket has the file. Anything but 200 or 404 stops with the
	 * server's own answer (Bun's `exists` hides it), e.g. a proxy's 502 or a wrong key's 403. */
	const exists = async (key: string) => {
		const r = await send(s3.presign(key, { method: 'HEAD', expiresIn: 600 }), { method: 'HEAD' });
		if (r.status === 200) return true;
		if (r.status === 404) return false;
		return fail(`checking ${key} at ${env('ART_S3_ENDPOINT')}: ${await why(r)}`);
	};

	// A bucket answers 404 for a file that can't exist; a website's catch-all page answers 200.
	if (await exists(`.probe-${crypto.randomUUID()}`))
		fail(
			`${env('ART_S3_ENDPOINT')} isn't the bucket's S3 server: it has a file that can't exist (is the endpoint routed to the rustfs service, port 9000?)`
		);

	const manifest = readManifest();
	for (const set of sets) {
		isSet(set);
		const dir = join(ART_DIR, set);
		if (!existsSync(dir))
			fail(`${set} isn't built here (static/art/${set}): run just art-<game> <set>`);
		const files = setFiles(dir);
		const hash = setHash(dir, files);
		const prefix = `${set}/${hash}`;
		if (await exists(`${prefix}/files.json`)) {
			console.log(`art: ${set} ${hash} already published`);
		} else {
			let sent = 0;
			await each(files, async (f) => {
				const key = `${prefix}/${f}`;
				if (await exists(key)) return;
				await put(key, readFileSync(join(dir, f)), typeOf(f));
				sent++;
			});
			await put(`${prefix}/files.json`, JSON.stringify(files), TYPES.json!);
			console.log(`art: ${set} ${hash} published (${sent} of ${files.length} files sent)`);
		}
		manifest[set] = hash;
	}
	writeManifest(manifest);
	console.log(`art: wrote ${MANIFEST}; commit it with the code that uses these sets`);
}

/** A published set's file list, read anonymously, as a browser would. */
async function listOf(origin: string, set: string, hash: string): Promise<string[]> {
	const r = await fetch(`${origin}/${set}/${hash}/files.json`);
	if (!r.ok) fail(`${set} ${hash} isn't published at ${origin} (files.json: HTTP ${r.status})`);
	return r.json() as Promise<string[]>;
}

async function check() {
	const origin = env('ART_ORIGIN').replace(/\/+$/, '');
	const manifest = readManifest();
	let bad = 0;
	for (const [set, hash] of Object.entries(manifest)) {
		const files = await listOf(origin, set, hash);
		await each(files, async (f) => {
			const r = await fetch(`${origin}/${set}/${hash}/${f}`, { method: 'HEAD' });
			const cache = r.headers.get('cache-control') ?? '';
			if (!r.ok || !cache.includes('immutable')) {
				bad++;
				console.error(`art: ${set}/${hash}/${f}: HTTP ${r.status}, cache-control "${cache}"`);
			}
		});
		console.log(`art: ${set} ${hash} ok (${files.length} files)`);
	}
	// a set rebuilt here but not published would show its old pictures once deployed
	for (const set of localSets())
		if (manifest[set] && setHash(join(ART_DIR, set)) !== manifest[set]) {
			bad++;
			console.error(`art: ${set} built here isn't the pinned set: run just art-publish ${set}`);
		}
	if (bad) fail(`${bad} files missing or not cached for good, or sets not published`);
}

async function pull(sets: string[]) {
	const origin = env('ART_ORIGIN').replace(/\/+$/, '');
	const manifest = readManifest();
	for (const set of sets) {
		const hash = manifest[set] ?? fail(`${set} isn't in ${MANIFEST}`);
		const dir = join(ART_DIR, set);
		if (existsSync(dir) && setHash(dir) === hash) {
			console.log(`art: ${set} ${hash} already here`);
			continue;
		}
		const files = await listOf(origin, set, hash);
		await each(files, async (f) => {
			const r = await fetch(`${origin}/${set}/${hash}/${f}`);
			if (!r.ok) fail(`${set}/${hash}/${f}: HTTP ${r.status}`);
			mkdirSync(dirname(join(dir, f)), { recursive: true });
			writeFileSync(join(dir, f), new Uint8Array(await r.arrayBuffer()));
		});
		if (setHash(dir) !== hash)
			fail(
				`${set}: static/art/${set} holds files that aren't in ${hash}; remove the folder and pull again`
			);
		console.log(`art: ${set} ${hash} pulled (${files.length} files)`);
	}
}

const [cmd, ...args] = process.argv.slice(2);
if (cmd === 'publish') await publish(args.length ? args : localSets());
else if (cmd === 'check') await check();
else if (cmd === 'pull') await pull(args.length ? args : Object.keys(readManifest()));
else fail('usage: art-publish.ts publish|check|pull [<game>/<set>…]');
