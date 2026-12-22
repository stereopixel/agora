// Bun test preload: resolves `#lib/…/x.js` subpath imports to the `.ts` source, as Vite does, and
// stands in for the `$state` rune (below).
import { plugin } from 'bun';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

const LIB = resolve(import.meta.dir, '../src/lib');

plugin({
	name: 'lib-subpath',
	setup(build) {
		build.onResolve({ filter: /^#lib\// }, (args) => {
			const rel = args.path.slice('#lib/'.length);
			const ts = resolve(LIB, rel.replace(/\.js$/, '.ts'));
			return { path: existsSync(ts) ? ts : resolve(LIB, rel) };
		});
	}
});

// Runes aren't compiled under bun test: a module that starts a `$state` at its top (toasts) still
// loads, as plain values. Every test file runs on its own (`--parallel` isolates them), so this
// can't rest on another file having set it first.
{
	const g = globalThis as Record<string, unknown>;
	if (!g.$state) g.$state = Object.assign(<T>(v: T) => v, { raw: <T>(v: T) => v });
}
