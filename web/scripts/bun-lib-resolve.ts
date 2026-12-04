// Bun test preload: resolves `#lib/…/x.js` subpath imports to the `.ts` source, as Vite does.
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
