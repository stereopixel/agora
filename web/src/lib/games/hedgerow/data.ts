/**
 * Hedgerow's birds, studies and surveys for the table, from `rules.json`, which the engine's own
 * test writes (crates/games/hedgerow/tests/sim.rs, `web_rules`). Pure.
 */
import type { Face, Family, Food, Habitat, Nest, Where } from '#lib/engine/hedgerow.js';
import { FOODS, HABITATS, type Spot } from '#lib/engine/hedgerow.js';
import rules from './rules.json' with { type: 'json' };

export type Give = { type: 'food'; food: Food } | { type: 'any' | 'tuck' | 'egg' };

export type Eff =
	| { type: 'nothing' | 'dealRound' | 'allDraw' | 'allDie' | 'copy' | 'copyHunt' | 'more' }
	| { type: 'study' | 'move' }
	| { type: 'food' | 'store'; of: [Food, number] }
	| { type: 'any' | 'die' | 'draw' | 'drawDrop' | 'hunt' | 'tuck'; of: number }
	| { type: 'dieOf' | 'allDice' | 'storeDie' | 'search' | 'allFood'; of: Food }
	| { type: 'egg'; of: [Where, number] }
	| { type: 'eggEach' | 'allEgg'; of: Nest }
	| { type: 'fewestDie' | 'fewestDraw'; of: Habitat }
	| { type: 'swap'; of: [Give, Eff] };

export type On =
	| { type: 'play'; of: Habitat }
	| { type: 'lay' | 'hunt' }
	| { type: 'takes'; of: Food };

export type Power =
	| { type: 'none' }
	| { type: 'arrives' | 'calls'; does: Eff }
	| { type: 'watches'; does: [On, Eff] };

export interface Bird {
	name: string;
	latin: string;
	family: Family;
	homes: Habitat[];
	/** Of each food, then of any. */
	cost: [number, number, number, number, number, number];
	/** One of the foods shown will do. */
	either: boolean;
	points: number;
	nest: Nest;
	room: number;
	span: number;
	power: Power;
}

export type Ask =
	| { type: 'birdsIn' | 'eggsIn'; of: Habitat }
	| { type: 'nest'; of: Nest }
	| { type: 'eats'; of: Food }
	| { type: 'families'; of: [Family, Family] }
	| { type: 'wide' | 'small' | 'plain' | 'clutch'; of: number }
	| { type: 'roamers' | 'arrivals' | 'kinds' | 'columns' | 'emptiest' | 'fullest' }
	| { type: 'stored' | 'tucked' };

export interface Study {
	name: string;
	ask: Ask;
	pays:
		| { type: 'each'; points: number }
		| { type: 'steps'; points: [count: number, points: number][] };
}

export const RULES = rules as unknown as {
	birds: Bird[];
	studies: Study[];
	surveys: Ask[];
	/** By habitat, then birds in it. */
	yields: number[][];
	eggCost: number[];
	turns: number[];
	places: number[][];
	dice: number;
};

export const bird = (id: number) => RULES.birds[id];
export const study = (id: number) => RULES.studies[id];
export const rowOf = (h: Habitat) => HABITATS.indexOf(h);
export const foodAt = (f: Food) => FOODS.indexOf(f);
export const spotKey = (s: Spot) => `${s.habitat}:${s.col}`;
/** What using a habitat gives with so many birds in it. */
export const yieldOf = (h: Habitat, birds: number) => RULES.yields[rowOf(h)][birds];
/** With an odd number of birds you may buy one more. */
export const oneMore = (birds: number) => birds % 2 === 1;
export const foodsOf = (f: Face): Food[] => (f === 'either' ? ['grub', 'seed'] : [f]);
export const total = (purse: readonly number[]) => purse.reduce((a, b) => a + b, 0);
export const slug = (name: string) =>
	name
		.toLowerCase()
		.replaceAll("'", '')
		.replace(/[^a-z]+/g, '-');
