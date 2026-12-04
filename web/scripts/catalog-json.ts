// Prints this build's skin catalog as JSON (for `server`'s `bun run store:sync`, which creates
// the merchant's products from it). Run from web/:
//   bun --preload ./scripts/bun-lib-resolve.ts scripts/catalog-json.ts
import { games } from '#lib/engine/index.js';
import { PACKS, SKINS, SLOTS } from '#lib/skins/catalog.js';

const gameName = Object.fromEntries(games().map((g) => [g.id, g.name]));
console.log(
	JSON.stringify({
		skins: SKINS.map((s) => ({
			id: s.id,
			game: gameName[s.game],
			slot: SLOTS[s.game].find((sl) => sl.id === s.slot),
			name: s.name,
			free: s.free
		})),
		packs: PACKS.map((p) => ({
			id: p.id,
			game: gameName[p.game],
			name: p.name,
			blurb: p.blurb,
			skins: p.skins
		}))
	})
);
