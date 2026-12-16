import type { RuntimeConfig } from '#lib/config.js';

declare global {
	namespace App {}
	/** Short git commit hash baked in at build time (see vite.config.ts). */
	const __COMMIT__: string;
	/** The content hash of each art set built locally, keyed `<game>/<set>` (`scripts/art-sets.ts`); absent in unit tests. */
	const __ART_VERSIONS__: Record<string, string>;
	interface Window {
		/** Written at container start by deploy/web/40-agora-config.sh. */
		__AGORA_CONFIG?: Partial<
			Omit<RuntimeConfig, 'store' | 'storeDemo'> & { store: boolean | 'demo' }
		>;
	}
}

export {};
