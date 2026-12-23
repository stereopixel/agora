/** What the cards say, in as few words as will do, with pictures for the things. Pure. */
import type { Family, Food, Habitat, Nest } from '#lib/engine/hedgerow.js';
import type { Ask, Bird, Eff, Give, On, Study } from './data.js';
import type { Sign } from './symbols.js';

/** Words, or the picture of a thing. */
export type Piece = string | { sign: Sign };
type Says = Piece[];

const s = (sign: Sign): Piece => ({ sign });
const nest = (n: Nest): Piece => s(`nest-${n}` as Sign);
const times = (n: number, sign: Sign): Says => (n === 1 ? ['1', s(sign)] : [`${n}`, s(sign)]);

export const HABITAT_NAME: Record<Habitat, string> = {
	copse: 'Copse',
	meadow: 'Meadow',
	mere: 'Mere'
};
export const FAMILY_NAME: Record<Family, string> = {
	wildfowl: 'Wildfowl',
	waterbird: 'Waterbird',
	wader: 'Wader',
	seabird: 'Seabird',
	prey: 'Bird of prey',
	gamebird: 'Game bird',
	woodlander: 'Woodland bird',
	warbler: 'Warbler',
	thrush: 'Thrush',
	finch: 'Finch'
};
const FAMILIES: Record<Family, string> = {
	wildfowl: 'wildfowl',
	waterbird: 'waterbirds',
	wader: 'waders',
	seabird: 'seabirds',
	prey: 'birds of prey',
	gamebird: 'game birds',
	woodlander: 'woodland birds',
	warbler: 'warblers',
	thrush: 'thrushes',
	finch: 'finches'
};
export const NEST_NAME: Record<Nest, string> = {
	ground: 'ground nest',
	tussock: 'tussock nest',
	branch: 'branch nest',
	hole: 'nest hole',
	odd: 'odd nest, counts as every kind',
	none: 'no nest'
};
export const FOOD_NAME: Record<Food, string> = {
	grub: 'grub',
	seed: 'seed',
	berry: 'berry',
	fish: 'fish',
	vole: 'vole'
};

function price(g: Give): Says {
	switch (g.type) {
		case 'food':
			return ['Pay', s(g.food)];
		case 'any':
			return ['Pay any food'];
		case 'tuck':
			return ['Tuck a', s('card'), 'from hand'];
		case 'egg':
			return ['Take', s('egg'), 'off another bird'];
	}
}

export function effect(e: Eff): Says {
	switch (e.type) {
		case 'nothing':
			return [];
		case 'food':
			return ['Gain', ...times(e.of[1], e.of[0])];
		case 'any':
			return [`Gain ${e.of} food of your choice`];
		case 'die':
			return ['Take', ...times(e.of, 'die')];
		case 'dieOf':
			return ['Take a', s(e.of), 'from the feeder'];
		case 'allDice':
			return ['Take every', s(e.of), 'in the feeder'];
		case 'storeDie':
			return ['Store a', s(e.of), 'from the feeder here'];
		case 'store':
			return ['Store', ...times(e.of[1], e.of[0]), 'here'];
		case 'egg': {
			const [where, n] = e.of;
			const on: Says =
				where.type === 'here'
					? ['here']
					: where.type === 'any'
						? ['on any bird']
						: [where.type === 'other' ? 'on another' : 'on a', nest(where.nest)];
			return ['Lay', ...times(n, 'egg'), ...on];
		}
		case 'eggEach':
			return ['Lay 1', s('egg'), 'on each', nest(e.of)];
		case 'allEgg':
			return ['Everyone lays 1', s('egg'), 'on a', nest(e.of), '; you may on a 2nd'];
		case 'draw':
			return ['Draw', ...times(e.of, 'card')];
		case 'drawDrop':
			return ['Draw', ...times(e.of, 'card'), `, drop ${e.of} at the end of your turn`];
		case 'dealRound':
			return ['Turn up a', s('card'), 'each and 1 more. All take 1; the last is yours'];
		case 'search':
			return ['Roll the dice beside the feeder: any', s(e.of), '? Store 1'];
		case 'hunt':
			return ['Turn up a', s('card'), `: under ${e.of} cm, tuck it`];
		case 'fewestDie':
			return ['Fewest birds in', s(e.of), ': take 1', s('die')];
		case 'fewestDraw':
			return ['Fewest birds in', s(e.of), ': draw 1', s('card')];
		case 'allFood':
			return ['Everyone gains 1', s(e.of)];
		case 'allDraw':
			return ['Everyone draws 1', s('card')];
		case 'allDie':
			return ['Everyone takes 1', s('die'), '; you say who starts'];
		case 'tuck':
			return ['Tuck', ...times(e.of, 'card'), 'from the deck'];
		case 'swap': {
			const gain = effect(e.of[1]);
			return gain.length ? [...price(e.of[0]), ':', ...lower(gain)] : price(e.of[0]);
		}
		case 'copy':
			return ['Use the call of another bird here'];
		case 'copyHunt':
			return ['Use the hunt of another bird here'];
		case 'more':
			return ['Play another bird here, at its full cost'];
		case 'study':
			return ['Draw 2', s('study'), ', keep 1'];
		case 'move':
			return ['If last in its row, it may move to another habitat'];
	}
}

const lower = (says: Says): Says =>
	typeof says[0] === 'string' ? [says[0].toLowerCase(), ...says.slice(1)] : says;

function when(on: On): Says {
	switch (on.type) {
		case 'play':
			return ['Another plays a bird in', s(on.of), ':'];
		case 'lay':
			return ['Another lays', s('egg'), ':'];
		case 'hunt':
			return ['Another’s hunt succeeds:'];
		case 'takes':
			return ['Another feeds and takes', s(on.of), ':'];
	}
}

/** A bird's power: when it works, and what it does. */
export function power(b: Bird): { when: string; says: Says } | null {
	const p = b.power;
	if (p.type === 'none') return null;
	if (p.type === 'watches')
		return { when: 'Watches', says: [...when(p.does[0]), ...lower(effect(p.does[1]))] };
	return { when: p.type === 'arrives' ? 'Arrives' : 'Calls', says: effect(p.does) };
}

/** What a study or a survey counts. */
export function asks(a: Ask): Says {
	switch (a.type) {
		case 'birdsIn':
			return ['Birds in', s(a.of)];
		case 'eggsIn':
			return [s('egg'), 'in', s(a.of)];
		case 'nest':
			return ['Birds with', nest(a.of)];
		case 'eats':
			return ['Birds that cost', s(a.of)];
		case 'families': {
			const [x, y] = a.of;
			const name = x === y ? FAMILIES[x] : `${FAMILIES[x]} and ${FAMILIES[y]}`;
			return [name[0].toUpperCase() + name.slice(1)];
		}
		case 'wide':
			return ['Birds of', s('span'), `${a.of} cm or more`];
		case 'small':
			return ['Birds of', s('span'), `${a.of} cm or less`];
		case 'plain':
			return ['Birds of', s('point'), `${a.of} or less`];
		case 'clutch':
			return [`Birds with ${a.of} or more`, s('egg')];
		case 'roamers':
			return ['Birds of 2 or 3 habitats'];
		case 'arrivals':
			return ['Birds that say Arrives'];
		case 'kinds':
			return ['Different families'];
		case 'columns':
			return ['Columns with 3 birds'];
		case 'emptiest':
			return ['Birds in your emptiest habitat'];
		case 'fullest':
			return ['Birds in your fullest habitat'];
		case 'stored':
			return ['Stored food'];
		case 'tucked':
			return ['Tucked', s('card')];
	}
}

/** "2 each", or "4: 3 · 6: 7". */
export const pays = (s: Study): string =>
	s.pays.type === 'each'
		? `${s.pays.points} points each`
		: s.pays.points.map(([n, p]) => `${n} for ${p}`).join(', ') + ' points';

/** Read aloud: the pictures by name. */
export const aloud = (says: Says, names: (sign: Sign) => string): string =>
	says
		.map((p) => (typeof p === 'string' ? p : names(p.sign)))
		.join(' ')
		.replace(/ ([:;,?])/g, '$1');
