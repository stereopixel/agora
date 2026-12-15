import tailwindcss from '@tailwindcss/vite';
import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig, type Plugin } from 'vite';
import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

/** Short commit hash shown in the footer so you can tell what is deployed. */
function commitHash() {
	if (process.env.COMMIT_SHA) return process.env.COMMIT_SHA.slice(0, 7);
	try {
		return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
			.toString()
			.trim();
	} catch {
		return 'dev';
	}
}

/**
 * A short content hash per art set (`static/art/<game>/<set>/`, keyed `<game>/<set>`), appended
 * to that set's URLs (`skins/art.ts` `artVersion`). nginx lets the browser keep versioned art for
 * a year, so a rebuilt set must change its URLs, and only that set's: a site deploy that leaves
 * the art alone keeps every player's cache.
 */
function artVersions(): Record<string, string> {
	const root = 'static/art';
	const files = (dir: string): string[] =>
		readdirSync(dir, { withFileTypes: true })
			.flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)]))
			.sort();
	const out: Record<string, string> = {};
	for (const game of readdirSync(root)) {
		if (!statSync(join(root, game)).isDirectory()) continue;
		for (const set of readdirSync(join(root, game))) {
			const dir = join(root, game, set);
			if (!statSync(dir).isDirectory()) continue;
			const h = createHash('sha1');
			for (const f of files(dir)) h.update(f).update(readFileSync(f));
			out[`${game}/${set}`] = h.digest('hex').slice(0, 10);
		}
	}
	return out;
}

/**
 * With `signaling: 'self'` the client reaches PeerJS at /peerjs on its own origin. Locally that
 * is a peer server on PEER_PORT (e.g. `bunx peerjs --port 9000`, or the e2e script's own).
 */
function peerProxy() {
	const port = process.env.PEER_PORT ?? '9000';
	const api = process.env.API_PORT ?? '4300';
	return {
		'/peerjs': { target: `http://127.0.0.1:${port}`, ws: true },
		'/api': { target: `http://127.0.0.1:${api}` }
	};
}

/**
 * Dev only: serves /config.js from the environment instead of static/config.js.
 * - `DEV_TURN=1` turns on relay credentials from /api/turn (`just api-dev`, which hands out the
 *   relay from `just turn`; set TURN_URLS to your LAN address to test from a phone).
 * - `SIGNALING`, `ICE_SERVERS`, `ENTITLEMENT_KEYS` and `STORE` work as in the Docker image.
 * Two browsers on one machine usually can't connect directly: they hide their addresses behind
 * mDNS `.local` names, which nothing resolves without avahi (and the firewall drops the replies).
 */
function devConfig(): Plugin {
	return {
		name: 'agora-dev-config',
		apply: 'serve',
		configureServer(server) {
			const { DEV_TURN, SIGNALING, ICE_SERVERS, ENTITLEMENT_KEYS, STORE } = process.env;
			if (!DEV_TURN && !SIGNALING && !ICE_SERVERS && !ENTITLEMENT_KEYS && !STORE) return;
			server.middlewares.use('/config.js', (_req, res) => {
				const cfg = {
					signaling: SIGNALING === 'self' ? 'self' : 'cloud',
					iceServers: ICE_SERVERS ? JSON.parse(ICE_SERVERS) : [],
					turn: DEV_TURN ? 'api' : 'none',
					entitlementKeys: ENTITLEMENT_KEYS ? JSON.parse(ENTITLEMENT_KEYS) : [],
					store: STORE === 'demo' ? 'demo' : STORE === 'true'
				};
				res.setHeader('content-type', 'application/javascript');
				res.setHeader('cache-control', 'no-store');
				res.end(`window.__AGORA_CONFIG = ${JSON.stringify(cfg)};`);
			});
		}
	};
}

export default defineConfig({
	define: {
		__COMMIT__: JSON.stringify(commitHash()),
		__ART_VERSIONS__: JSON.stringify(artVersions())
	},
	server: { port: 5180, fs: { allow: ['src/lib/engine/pkg'] }, proxy: peerProxy() },
	preview: { proxy: peerProxy() },
	build: {
		// fonts stay files: the CSP's `font-src 'self'` blocks a font inlined as a data: URL (the
		// small pixel font would be, and every pixel heading would fall back to Inter)
		assetsInlineLimit: (file) => (/\.(woff2?|ttf|otf)$/.test(file) ? false : undefined)
	},
	plugins: [
		devConfig(),
		tailwindcss(),
		sveltekit({
			compilerOptions: {
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			adapter: adapter({ fallback: '404.html' }),
			// Written into each page as a <meta> with hashes of SvelteKit's own inline script.
			// nginx adds what a <meta> can't (frame-ancestors). WebRTC isn't subject to CSP.
			csp: {
				mode: 'hash',
				directives: {
					'default-src': ['self'],
					'script-src': ['self', 'wasm-unsafe-eval'],
					// Svelte transitions and skins set inline styles.
					'style-src': ['self', 'unsafe-inline'],
					'img-src': ['self', 'data:', 'blob:'],
					'font-src': ['self'],
					// Our API and signaling, or the PeerJS public broker when SIGNALING=cloud.
					'connect-src': ['self', 'https://0.peerjs.com', 'wss://0.peerjs.com'],
					'worker-src': ['self', 'blob:'],
					'manifest-src': ['self'],
					'object-src': ['none'],
					'base-uri': ['self'],
					'form-action': ['self']
				}
			}
		})
	]
});
