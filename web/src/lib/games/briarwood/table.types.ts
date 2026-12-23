import type { Column, Plot, Works } from '#lib/engine/briarwood.js';
import type { Slot } from './plan.js';

/** What the table is planning a move for (tap an action, then glades). */
export type Mode =
	| 'march'
	| 'battle'
	| 'overtime'
	| 'hawk'
	| 'tithe'
	| 'warBurrow'
	| 'bootmaker'
	| 'uprise'
	| 'stir'
	| 'rally'
	| 'drill'
	| 'raidMove'
	| 'raidRecruit'
	| 'organise'
	| 'dominance'
	| 'travel'
	| 'slink'
	| 'aid'
	| 'quest'
	| 'strike'
	| 'repair'
	| 'lift'
	| 'instigate'
	| 'placeCult'
	| 'crusade'
	| 'convert'
	| 'sanctify'
	| 'reveal'
	| 'ritualBuild'
	| 'ritualRecruit'
	| 'ritualScore'
	| 'ritualSacrifice'
	| 'placeCompany'
	| 'fundMove'
	| 'fundBattle'
	| 'fundRecruit'
	| 'fundPost'
	| 'fund'
	| 'fundDraw'
	| 'buy'
	| 'oddJobs'
	| 'lieLow'
	| 'coalition'
	| 'placeDuchy'
	| 'placeCorvid'
	| 'raise-citadel'
	| 'raise-market'
	| 'dig'
	| 'bank'
	| 'sway'
	| 'clear'
	| 'flip'
	| 'trick'
	| 'muster'
	| 'expose'
	| `min~${string}`
	| `scheme-${Plot}`
	| `expose-${Plot}`
	| `sway-${string}`
	| `build-${Works}`
	| `works-${Works}`
	| `col-${Column}`;

/** One way to share a cost out over glades: the mills, lodges, timber or crafting pieces. */
export interface Share {
	label: string;
	slots: Slot[];
	picks: number[];
	fits: (picks: number[]) => boolean;
	set: (picks: number[]) => void;
}
