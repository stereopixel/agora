/**
 * The table as far as its story has told it (`story.ts`, docs/motion.md): each key a step holds
 * back puts the old value into the view, so the map, the scores and the followers at home all show
 * the moment being told. The board keeps every tile (features count them by index); the map leaves
 * out the ones still held (`KEY.tile`). Pure.
 */
import { pieceKey, type Feature, type Follower, type PublicView } from '#lib/engine/marchwall.js';

/** Followers each player has (R1.2). */
export const FOLLOWERS = 7;

export const followerKey = (f: Pick<Follower, 'tile' | 'piece'>) =>
	`${f.tile}:${pieceKey(f.piece)}`;

export const KEY = {
	tile: (index: number) => `tile:${index}`,
	/** A follower on its way out to its tile. */
	out: (f: Pick<Follower, 'tile' | 'piece'>) => `out:${followerKey(f)}`,
	/** The followers a finished feature sends home, still on it: `Follower[]`. */
	home: (step: number) => `home:${step}`,
	/** Points a player is yet to be paid. */
	pay: (step: number, seat: number) => `pay:${step}:${seat}`,
	/** The next tile and whose turn it is: whose it was. */
	next: 'next',
	features: 'features'
};

type Held = ReadonlyMap<string, unknown>;

export function heldView(pub: PublicView, held: Held): PublicView {
	if (!held.size) return pub;
	const scores = [...pub.scores];
	const staying: Follower[] = [];
	for (const [k, v] of held) {
		if (k.startsWith('pay:')) scores[Number(k.split(':')[2])] -= v as number;
		if (k.startsWith('home:')) staying.push(...(v as Follower[]));
	}
	const followers = [...pub.followers, ...staying].filter((f) => !held.has(KEY.out(f)));
	return {
		...pub,
		scores,
		followers,
		supply: pub.supply.map((_, s) => FOLLOWERS - followers.filter((f) => f.seat === s).length),
		features: (held.get(KEY.features) as Feature[] | undefined) ?? pub.features,
		...(held.has(KEY.next) ? { drawn: null, turn: held.get(KEY.next) as number } : {})
	};
}

/** Everyone standing on the map or about to, for where they walk to and from (`Stands`). */
export const standing = (pub: PublicView, held: Held): Follower[] => [
	...pub.followers,
	...[...held].flatMap(([k, v]) => (k.startsWith('home:') ? (v as Follower[]) : []))
];
