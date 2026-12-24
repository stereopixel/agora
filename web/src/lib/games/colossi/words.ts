/** What a card, a stage and a choice say, in words. Pure. */
import type { Count, Effect, Offer, Pay, Power, Who } from '#lib/engine/colossi.js';
import type { Way } from './marks.js';
import { CS } from './symbols.js';
import { ALL_CRAFT, ALL_RAW, building, GOODS, goodsIn, type Building } from './data.js';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
export const coinsText = (n: number) => plural(n, 'coin', 'coins');
export const pointsText = (n: number) => plural(n, 'point', 'points');
/** "a, b or c" */
export const listed = (words: readonly string[], last: 'and' | 'or' = 'and') =>
	words.length < 2 ? (words[0] ?? '') : `${words.slice(0, -1).join(', ')} ${last} ${words.at(-1)}`;

export const POWERS: Record<Power, string> = {
	masterBuilders: 'Once each age, build a card for nothing.',
	toll: 'Take 1 coin each time a neighbour buys from you.',
	heritage: 'Take 3 coins each time another building makes one free.',
	truce: 'Losing a conflict costs you nothing.',
	shrewd: 'Selling a card brings 2 more coins.'
};
/** The same where there is hardly room; the city's own page has it whole. */
export const POWERS_BRIEF: Record<Power, string> = {
	masterBuilders: 'One card an age for nothing',
	toll: '1 coin when neighbours buy',
	heritage: '3 coins when one makes another free',
	truce: 'Lost conflicts cost nothing',
	shrewd: 'Sales bring 2 more'
};

const countNoun = (c: Count): string => {
	if (c.of === 'family') return CS.of[c.family].name[0];
	return {
		stages: 'monument stage',
		victories: 'conflict won',
		chained: 'building built by a chain'
	}[c.of];
};
/** Coins for trade buildings (only trade buildings give them) leave out the card itself. */
const others = (e: Extract<Effect, { type: 'per' }>) =>
	!!e.coins && e.count.of === 'family' && e.count.family === 'trade' && e.who !== 'neighbours';
const WHERE: Record<Who, string> = {
	you: 'you have',
	neighbours: 'your two neighbours have',
	three: 'you and both neighbours have'
};

function goodsText(units: number[]): string {
	const [first] = units;
	if (first === ALL_RAW) return 'Any 1 raw material a pick. Neighbours can’t buy it.';
	if (first === ALL_CRAFT) return 'Any 1 crafted good a pick. Neighbours can’t buy it.';
	const names = goodsIn(first);
	return `Makes ${units.length} ${listed(names, 'or')}${names.length > 1 ? ', either one a pick' : ''}.`;
}

export function effectText(e: Effect): string {
	switch (e.type) {
		case 'goods':
			return goodsText(e.units);
		case 'points':
			return `${pointsText(e.n)}.`;
		case 'coins':
			return `${coinsText(e.n)} now.`;
		case 'arms':
			return `${e.n} strength.`;
		case 'study':
			return `A ${CS.of[e.discipline].name[0]}.`;
		case 'studyAny':
			return 'Any one learning sign, chosen for you at the end to score most.';
		case 'per': {
			const got = [
				...(e.coins ? [`${coinsText(e.coins)} now`] : []),
				...(e.points ? [`${pointsText(e.points)} at the end`] : [])
			];
			return (
				`${listed(got)} for each ${countNoun(e.count)} ${WHERE[e.who]}.` +
				(others(e) ? ' No coin for this one.' : '')
			);
		}
		case 'discount': {
			const what =
				e.goods === ALL_RAW
					? 'Raw materials cost'
					: e.goods === ALL_CRAFT
						? 'Crafted goods cost'
						: 'Every good costs';
			const from = e.side === 'both' ? 'either neighbour' : `your ${e.side} neighbour`;
			return `${what} 1 coin from ${from}, not 2.`;
		}
		case 'power':
			return POWERS[e.power];
	}
}
/** How learning signs score, on each of their cards. */
const SIGNS = '2 alike score 4, 3 score 9. One of each: 7 more.';
/**
 * What stands beside an effect's marks on its card: what the marks already say isn't said again.
 * `noun` follows a plain one ("3 points"), `line` goes under one that needs a sentence.
 */
export function besideMarks(e: Effect): { noun?: string; line?: string } {
	switch (e.type) {
		case 'points':
			return { noun: e.n === 1 ? 'point' : 'points' };
		case 'coins':
			return { noun: e.n === 1 ? 'coin' : 'coins' };
		case 'arms':
			return { noun: 'strength', line: 'Fights both neighbours after each age.' };
		case 'study':
			return { noun: CS.of[e.discipline].name[0], line: SIGNS };
		case 'studyAny':
			return { noun: 'any one sign', line: 'Whichever scores you most at the end.' };
		case 'goods':
			if (e.units[0] === ALL_RAW) return { line: 'Any 1 raw material every turn, for you alone.' };
			if (e.units[0] === ALL_CRAFT)
				return { line: 'Any 1 crafted good every turn, for you alone.' };
			return { noun: `${listed(goodsIn(e.units[0]), 'or')} every turn` };
		case 'per':
			return {
				line:
					`For each ${others(e) && !e.points ? 'other ' : ''}${countNoun(e.count)} ${WHERE[e.who]}.` +
					(others(e) && e.points ? ' No coin for this one.' : '')
			};
		case 'discount': {
			const from = e.side === 'both' ? 'both sides' : `your ${e.side}`;
			const what =
				e.goods === ALL_RAW ? 'Raw materials' : e.goods === ALL_CRAFT ? 'Crafted goods' : 'Goods';
			return { line: `${what} from ${from} cost you 1 coin, not 2.` };
		}
		case 'power':
			return { line: POWERS[e.power] };
	}
}
export const effectsText = (effects: readonly Effect[]) => effects.map(effectText).join(' ');

/** "2 granite and 1 faience". */
export const costText = (cost: readonly number[]) =>
	listed(cost.flatMap((n, i) => (n ? [`${n} ${GOODS[i]}`] : [])));

/** Everything a card costs, for a reader: "Costs 2 granite and 1 faience, or free with Fountain Court". */
export function priceText(b: Building): string {
	const parts = [...(b.coins ? [coinsText(b.coins)] : []), costText(b.cost)].filter(Boolean);
	const price = parts.length ? `Costs ${listed(parts)}` : 'Costs nothing';
	return b.after ? `${price}, or free with ${b.after}` : price;
}

/** The goods you can't get, in words. */
export const missingText = (missing: readonly number[]) =>
	missing.some(Boolean) ? costText(missing) : '';

/** Why something can't be paid for, or null when it can. */
export function whyNot(o: Offer): string | null {
	if (o.twin) return 'You already have one';
	if (o.pays.length) return null;
	const lack = missingText(o.missing);
	return lack ? `Nobody near makes ${lack}` : `${coinsText(o.short)} short`;
}

export interface Names {
	left: string;
	right: string;
}
/** "2 coins to Ada and 4 to Basil". */
export function payText(p: Pay, n: Names): string {
	const to = [
		...(p.left ? [[p.left, n.left] as const] : []),
		...(p.right ? [[p.right, n.right] as const] : [])
	];
	if (!to.length) return 'From your own goods';
	return listed(to.map(([c, who], i) => `${i ? c : coinsText(c)} to ${who}`));
}

/** What building a card takes: "2 coins to the bank, 4 coins to Ada", or why it can't be. */
export function buildText(id: number, o: Offer | null, way: Way | null, n: Names): string {
	const b = building(id);
	const no = o && whyNot(o);
	if (no || !way) return no ?? '';
	if (way.means === 'gift') return 'Free: your master builders';
	if (way.means === 'chained') return `Free with ${b.after}`;
	const from = [
		...(b.coins ? [`${coinsText(b.coins)} to the bank`] : []),
		...(way.pay.left + way.pay.right ? [payText(way.pay, n)] : [])
	];
	return from.join(', ') || (b.cost.some(Boolean) ? 'From your own goods' : 'It costs nothing');
}

/** A card in full, for screen readers. */
export const cardLabel = (id: number) => {
	const b = building(id);
	return `${b.name}. ${effectsText(b.effects)} ${priceText(b)}.`;
};
