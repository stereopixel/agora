/** Which birds a study or a survey counts (`Ask` in cards.rs), so the count can light them. Pure. */
import { HABITATS, type Perch } from '#lib/engine/hedgerow.js';
import { bird, foodAt, rowOf, spotKey, total, type Ask, type Bird } from './data.js';

/** One bird that counts, and what it adds. */
export interface Earner {
	key: string;
	adds: number;
}

/** What a bird shows as it is counted: the points it gives, or how many that makes. */
export interface Mark {
	key: string;
	text: string;
}

export function marksOf(by: readonly Earner[], tally: boolean): Mark[] {
	let n = 0;
	return by.map(({ key, adds }) => {
		n += adds;
		return { key, text: !adds ? '' : tally ? `${n}` : `+${adds}` };
	});
}

interface Placed {
	key: string;
	row: number;
	col: number;
	perch: Perch;
	bird: Bird;
}

const placed = (rows: readonly Perch[][]): Placed[] =>
	rows.flatMap((birds, row) =>
		birds.map((perch, col) => ({
			key: spotKey({ habitat: HABITATS[row], col }),
			row,
			col,
			perch,
			bird: bird(perch.bird)
		}))
	);

/** The birds for which `worth` is something. */
export const earners = (rows: readonly Perch[][], worth: (p: Perch) => number): Earner[] =>
	placed(rows)
		.map((p) => ({ key: p.key, adds: worth(p.perch) }))
		.filter((e) => e.adds > 0);

/** What a bird adds to the count of `ask`, for all that go bird by bird. */
function adds(ask: Ask, { row, perch, bird: b }: Placed): number {
	switch (ask.type) {
		case 'birdsIn':
			return Number(row === rowOf(ask.of));
		case 'eggsIn':
			return row === rowOf(ask.of) ? perch.eggs : 0;
		case 'nest':
			return Number(b.nest === ask.of || b.nest === 'odd');
		case 'eats':
			return Number(b.cost[foodAt(ask.of)] > 0);
		case 'families':
			return Number(ask.of.includes(b.family));
		case 'wide':
			return Number(b.span >= ask.of);
		case 'small':
			return Number(b.span <= ask.of);
		case 'plain':
			return Number(b.points <= ask.of);
		case 'clutch':
			return Number(perch.eggs >= ask.of);
		case 'roamers':
			return Number(b.homes.length > 1);
		case 'arrivals':
			return Number(b.power.type === 'arrives');
		case 'stored':
			return total(perch.stored);
		case 'tucked':
			return perch.tucked;
		default:
			return 0;
	}
}

export function earned(ask: Ask, rows: readonly Perch[][]): Earner[] {
	const all = placed(rows);
	const ones = (list: Placed[]) => list.map((p) => ({ key: p.key, adds: 1 }));
	const lens = rows.map((r) => r.length);
	switch (ask.type) {
		case 'emptiest':
			return ones(all.filter((p) => p.row === lens.indexOf(Math.min(...lens))));
		case 'fullest':
			return ones(all.filter((p) => p.row === lens.indexOf(Math.max(...lens))));
		case 'kinds': {
			const first = new Map(all.toReversed().map((p) => [p.bird.family, p]));
			return ones(all.filter((p) => first.get(p.bird.family) === p));
		}
		case 'columns':
			// a column counts with its last bird
			return all
				.filter((p) => p.col < Math.min(...lens))
				.sort((a, b) => a.col - b.col || a.row - b.row)
				.map((p) => ({ key: p.key, adds: Number(p.row === rows.length - 1) }));
		default:
			return all.map((p) => ({ key: p.key, adds: adds(ask, p) })).filter((e) => e.adds > 0);
	}
}
