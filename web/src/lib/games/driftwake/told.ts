/**
 * The table as far as its story has told it (`story.ts`, docs/motion.md): each key a step holds back
 * puts the old value into the view, so every part of the table just draws the view it is given. Pure.
 */
import type { PublicView, RunView, SeatView, Shown } from '#lib/engine/driftwake.js';

/** The contract still on the board while its result is told. */
export interface HeldMission {
	run: RunView;
	board: PublicView['board'];
	plays: Shown[][];
}
export type HeldSeat = Partial<
	Pick<SeatView, 'prestige' | 'credits' | 'claimed' | 'shipParts' | 'crew'>
>;
export type HeldShop = Pick<PublicView, 'armory' | 'crewRow'>;

export const KEY = {
	mission: 'mission',
	/** The hazard dice, until they are thrown. */
	dice: 'dice',
	/** What the contract still needs. */
	left: 'left',
	shop: 'shop',
	/** A card on its way to its lane. */
	card: (card: number) => `card:${card}`,
	/** What a player has, field by field, so each lands with its own step. */
	pay: (seat: number) => `pay:${seat}`,
	/** Their Prestige until the hazard they did not block is told. */
	hit: (seat: number) => `hit:${seat}`,
	ship: (seat: number) => `ship:${seat}`,
	goal: (seat: number) => `goal:${seat}`
};

type Held = ReadonlyMap<string, unknown>;

export function heldView(pub: PublicView, held: Held): PublicView {
	if (!held.size) return pub;
	const get = <T>(k: string) => held.get(k) as T | undefined;
	const mission = get<HeldMission>(KEY.mission);
	const shop = get<HeldShop>(KEY.shop);
	let run = mission?.run ?? pub.run;
	if (run && !mission) {
		const left = get<RunView['left']>(KEY.left);
		if (left) run = { ...run, left };
		if (held.has(KEY.dice))
			run = { ...run, work: run.work.map((w) => ({ ...w, dice: [], hazard: 0 })) };
	}
	return {
		...pub,
		...(shop ?? {}),
		run,
		board: mission?.board ?? pub.board,
		players: pub.players.map((p, s) => ({
			...p,
			...get<HeldSeat>(KEY.hit(s)),
			...get<HeldSeat>(KEY.pay(s)),
			...get<HeldSeat>(KEY.ship(s)),
			...get<HeldSeat>(KEY.goal(s)),
			play: mission?.plays[s] ?? p.play.filter((c) => !held.has(KEY.card(c.card)))
		}))
	};
}
