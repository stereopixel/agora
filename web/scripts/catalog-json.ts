// Prints this build's skin catalog as JSON (for `server`'s `bun run store:sync`, which creates
// the merchant's products from it). Run from web/:
//   bun --preload ./scripts/bun-lib-resolve.ts scripts/catalog-json.ts
import { games } from '#lib/engine/index.js';
import { PACKS, SKINS, SLOTS, itemOf } from '#lib/skins/catalog.js';

const gameName = Object.fromEntries(games().map((g) => [g.id, g.name]));
console.log(
	JSON.stringify({
		// one line per item: a theme sold with its tiles is theirs, not a product
		skins: SKINS.filter((s) => itemOf(s) === s.id).map((s) => ({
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
